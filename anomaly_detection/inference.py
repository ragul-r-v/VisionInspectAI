from backend.services.statistics import update_statistics
import io
import base64
from pathlib import Path
from PIL import Image
import numpy as np
import torch
import time
import torch.nn.functional as F
from torchvision import transforms

from anomaly_detection import config
from anomaly_detection.model import AnomalyAutoencoder, PaDiM
from anomaly_detection.classifier import DefectClassifier, CATEGORY_DEFECT_CLASSES
from anomaly_detection.preprocessor import validate_and_preprocess_image, get_category_transforms
from anomaly_detection.severity import calculate_severity_score
from anomaly_detection.yolo_helper import crop_product

# ── Global Model Caches ─────────────────────────────────────────────────────
_PADIM_CACHE       = {}   # category → PaDiM model
_AUTOENCODER_CACHE = {}   # category → model
_CLASSIFIER_CACHE  = {}   # category → (model, class_list)


# ── Model Loaders ───────────────────────────────────────────────────────────

def load_padim(category: str) -> PaDiM:
    """Loads and caches the PaDiM model for the given category."""
    category = category.lower()
    if category in _PADIM_CACHE:
        return _PADIM_CACHE[category]

    model = PaDiM(
        backbone=config.PADIM_BACKBONE,
        layer_names=config.PADIM_LAYERS,
        d_dim=config.PADIM_DIM,
        sigma=config.PADIM_SIGMA,
        epsilon=config.PADIM_EPSILON,
        device=config.DEVICE
    )

    weights_path = config.MODEL_DIR / f"padim_{category}.pth"
    if weights_path.exists():
        model.load(weights_path)
    else:
        print(f"[inference] Warning: No PaDiM weights found for '{category}' at {weights_path}")

    _PADIM_CACHE[category] = model
    return model

load_padim_model = load_padim

def load_autoencoder(category: str) -> AnomalyAutoencoder:

    """Loads and caches the AnomalyAutoencoder for the given category."""
    category = category.lower()
    if category in _AUTOENCODER_CACHE:
        return _AUTOENCODER_CACHE[category]

    device = torch.device(config.DEVICE)
    model = AnomalyAutoencoder().to(device)

    weights_path = config.MODEL_DIR / f"autoencoder_{category}.pth"
    if weights_path.exists():
        try:
            model.load_state_dict(torch.load(weights_path, map_location=device))
            print(f"[inference] Loaded autoencoder weights: {weights_path.name}")
        except Exception as e:
            print(f"[inference] Warning loading autoencoder for '{category}': {e}")
    else:
        print(f"[inference] No weights found for '{category}' — running with random init.")

    model.eval()
    _AUTOENCODER_CACHE[category] = model
    return model

load_autoencoder_model = load_autoencoder



def load_classifier_model(category: str):
    """Loads and caches the DefectClassifier for the given category."""
    category = category.lower()
    if category in _CLASSIFIER_CACHE:
        return _CLASSIFIER_CACHE[category]

    device = torch.device(config.DEVICE)
    class_list = CATEGORY_DEFECT_CLASSES.get(category, ["good", "defective"])

    model = DefectClassifier(num_classes=len(class_list)).to(device)
    weights_path = config.MODEL_DIR / f"classifier_{category}.pth"

    loaded = False
    if weights_path.exists():
        try:
            model.load_state_dict(torch.load(weights_path, map_location=device))
            loaded = True
            print(f"[inference] Loaded classifier weights: {weights_path.name}")
        except Exception as e:
            print(f"[inference] Warning loading classifier for '{category}': {e}")

    model.eval()
    _CLASSIFIER_CACHE[category] = (model if loaded else None, class_list)
    return _CLASSIFIER_CACHE[category]


# ── SSIM Computation ────────────────────────────────────────────────────────

def _gaussian_kernel(size: int = 11, sigma: float = 1.5) -> torch.Tensor:
    """Creates a 2D Gaussian kernel for SSIM computation."""
    coords = torch.arange(size, dtype=torch.float32) - size // 2
    g = torch.exp(-(coords ** 2) / (2 * sigma ** 2))
    kernel = g[:, None] * g[None, :]
    return kernel / kernel.sum()


def compute_ssim_map(img1: torch.Tensor, img2: torch.Tensor) -> torch.Tensor:
    """
    Computes the per-pixel SSIM map between two image tensors.
    Both tensors should be shape (B, C, H, W) in [0, 1].
    Returns an anomaly map of shape (B, H, W) where 1.0 = perfect match.
    """
    C1, C2 = 0.01 ** 2, 0.03 ** 2
    kernel = _gaussian_kernel(11, 1.5).to(img1.device)
    kernel = kernel.unsqueeze(0).unsqueeze(0)  # (1, 1, 11, 11)

    ssim_channels = []
    for c in range(img1.shape[1]):
        x = img1[:, c:c+1, :, :]
        y = img2[:, c:c+1, :, :]

        mu_x = F.conv2d(x, kernel, padding=5)
        mu_y = F.conv2d(y, kernel, padding=5)
        mu_x2 = mu_x * mu_x
        mu_y2 = mu_y * mu_y
        mu_xy = mu_x * mu_y

        sig_x2  = F.conv2d(x * x, kernel, padding=5) - mu_x2
        sig_y2  = F.conv2d(y * y, kernel, padding=5) - mu_y2
        sig_xy  = F.conv2d(x * y, kernel, padding=5) - mu_xy

        num = (2 * mu_xy + C1) * (2 * sig_xy + C2)
        den = (mu_x2 + mu_y2 + C1) * (sig_x2 + sig_y2 + C2)
        ssim_map = num / (den + 1e-8)
        ssim_channels.append(ssim_map)

    # Average across channels; anomaly = 1 - SSIM
    ssim = torch.stack(ssim_channels, dim=1).mean(dim=1)  # (B, H, W)
    return ssim


# ── Image Utilities ─────────────────────────────────────────────────────────

def pil_to_base64_uri(pil_img: Image.Image, fmt: str = "JPEG") -> str:
    buf = io.BytesIO()
    pil_img.save(buf, format=fmt)
    b64 = base64.b64encode(buf.getvalue()).decode("utf-8")
    return f"data:image/{fmt.lower()};base64,{b64}"


def tensor_to_pil(t: torch.Tensor) -> Image.Image:
    """Converts a (C, H, W) tensor in [0,1] to a PIL Image."""
    arr = t.squeeze(0).cpu().numpy().transpose(1, 2, 0)
    arr = np.clip(arr * 255.0, 0, 255).astype(np.uint8)
    return Image.fromarray(arr)


# ── Main Inference Pipeline ─────────────────────────────────────────────────

def predict_defect(image_input, category: str = "bottle", enable_yolo: bool = True) -> dict:
    """
    Full manufacturing quality inspection pipeline.

    Stages:
        1. Image preprocessing & quality check
        2. YOLO object crop (for applicable categories)
        3. Autoencoder reconstruction
        4. SSIM anomaly map computation
        5. PASS / REJECT decision via calibrated threshold
        6. Defect classification (naming)
        7. Severity scoring
        8. Heatmap & overlay generation

    Returns a dict with result, images (base64), scores, and metadata.
    """
    start_time = time.perf_counter()
    category = category.lower()

    # ── 1. Input Parsing & Auto Category Detection ───────────────────────────
    if isinstance(image_input, (str, Path)):
        pil_img = Image.open(image_input).convert("RGB")
    elif isinstance(image_input, bytes):
        pil_img = Image.open(io.BytesIO(image_input)).convert("RGB")
    elif isinstance(image_input, np.ndarray):
        pil_img = Image.fromarray(image_input).convert("RGB")
    elif isinstance(image_input, Image.Image):
        pil_img = image_input.convert("RGB")
    else:
        raise ValueError("Unsupported image_input type.")

    # Product category auto-detection if requested
    if category.lower() in ["auto", "autodetect", "detect", ""]:
        from anomaly_detection.classifier import detect_product_category
        category, auto_conf = detect_product_category(pil_img)
        print(f"[inference] Auto-detected product category: '{category}' ({auto_conf}% confidence)")
    else:
        category = category.lower()

    # ── 2. Quality Preprocessing (Non-destructive) ───────────────────────────
    enhanced_img, quality_report = validate_and_preprocess_image(pil_img, enhance=False)

    # ── 3. YOLO Object Crop ─────────────────────────────────────────────────
    yolo_skip = getattr(config, "YOLO_SKIP_CATEGORIES",
                        {"carpet", "grid", "leather", "tile", "wood"})
    use_yolo = enable_yolo and (category not in yolo_skip)

    if use_yolo:
        cropped_img, bbox, yolo_status = crop_product(pil_img, category=category, enable_yolo=True)
        # Fallback: if YOLO returned OOD signal, use full image and flag
        if yolo_status.startswith("INVALID"):
            cropped_img = pil_img.copy()
            bbox = [0, 0, pil_img.width, pil_img.height]
    else:
        from anomaly_detection.yolo_helper import _fallback_crop

        cropped_img, bbox = _fallback_crop(pil_img)

        yolo_status = (
            f"YOLO: Bypassed for category '{category}' "
            f"— using fallback crop"
        )

    # ── 4. PaDiM Feature Extraction & Anomaly Map Generation ────────────────
    device = torch.device(config.DEVICE)
    padim_model = load_padim(category)

    # Use centralized category-aware transforms matching training
    transform = get_category_transforms(
        category=category,
        split="test",
        image_size=config.IMAGE_SIZE
    )
    input_tensor = transform(pil_img).unsqueeze(0).to(device)

    with torch.inference_mode():
        anomaly_map_tensor = padim_model.predict_anomaly_map(input_tensor)  # (1, 1, H, W)

    anomaly_map_np = anomaly_map_tensor.squeeze().cpu().numpy()            # (H, W)

    # ── 5. Mahalanobis Anomaly Score (Top 1.0% Peak Pixel Mean) ────────────────
    top_k_val = max(1, int(anomaly_map_np.size * 0.010))
    flat_map = anomaly_map_np.ravel()
    anomaly_score = round(float(np.mean(np.partition(flat_map, -top_k_val)[-top_k_val:])), 5)
    threshold     = float(config.CATEGORY_THRESHOLDS.get(category, getattr(padim_model, "threshold", config.ANOMALY_THRESHOLD)))

    # ── 6. PASS / REJECT Decision ────────────────────────────────────────────
    is_anomaly = anomaly_score > threshold
    is_ood = anomaly_score > (threshold * 10.0)

    if is_ood:
        defect_result = "INVALID_IMAGE"
    elif is_anomaly:
        defect_result = "REJECT"
    else:
        defect_result = "PASS"

    # ── 7. Defect Classification ─────────────────────────────────────────────
    predicted_class   = "good"
    class_confidence  = 99.0
    class_probs       = {"good": 99.0}

    if is_ood:
        predicted_class  = "out_of_distribution"
        class_confidence = 99.9
    elif is_anomaly:
        classifier_model, class_list = load_classifier_model(category)
        if classifier_model is not None:
            # Exclude 'good' when an anomaly is detected so specific defect type is identified
            predicted_class, class_confidence, class_probs = classifier_model.predict_class(
                input_tensor, class_list, exclude_good=True
            )
            if predicted_class == "good" or predicted_class == "class_0":
                predicted_class  = "defect_detected"
                class_confidence = round(min(99.0, max(70.0, (anomaly_score / max(1e-6, threshold)) * 40.0)), 2)
        else:
            predicted_class  = "defect_detected"
            class_confidence = round(min(99.0, max(70.0, (anomaly_score / max(1e-6, threshold)) * 40.0)), 2)

    # ── 8. Severity Scoring ──────────────────────────────────────────────────
    severity_dict = calculate_severity_score(
        anomaly_map=anomaly_map_np,
        anomaly_score=anomaly_score,
        threshold=threshold,
        defect_type=predicted_class if predicted_class not in ("good", None) else None,
    )

    # Refine defect name from severity inference if classifier was vague
    if is_anomaly and predicted_class in ("defect_detected", "good"):
        inferred = severity_dict.get("inferred_defect_type", "defect_detected")
        predicted_class  = inferred
        class_confidence = round(min(99.0, max(75.0, (anomaly_score / max(1e-6, threshold)) * 50.0)), 2)
        class_probs[predicted_class] = class_confidence

    # ── 9. Heatmap & Overlay Generation ────────────────────────────────────
    import cv2

    norm_map   = (anomaly_map_np - anomaly_map_np.min()) / (anomaly_map_np.max() - anomaly_map_np.min() + 1e-8)
    heat_u8    = (norm_map * 255.0).astype(np.uint8)
    heat_color = cv2.applyColorMap(heat_u8, cv2.COLORMAP_JET)
    heat_color = cv2.cvtColor(heat_color, cv2.COLOR_BGR2RGB)
    heatmap_pil = Image.fromarray(heat_color).resize(cropped_img.size)

    crop_np   = np.array(cropped_img)
    overlay_np = cv2.addWeighted(crop_np, 0.55, np.array(heatmap_pil), 0.45, 0)
    overlay_pil = Image.fromarray(overlay_np)

    reconstructed_pil = cropped_img.copy()

    # ── 10. Update Statistics ───────────────────────────────────────────────
    if defect_result == "PASS":
        update_statistics("Good")
    elif defect_result == "REJECT":
        update_statistics("Defective")

    # ── 11. Return Result ───────────────────────────────────────────────────


    processing_time_ms = round(
       (time.perf_counter() - start_time) * 1000,
       2
    )
    
    orig_b64 = pil_to_base64_uri(pil_img)
    crop_b64 = pil_to_base64_uri(cropped_img)
    recon_b64 = pil_to_base64_uri(reconstructed_pil)
    heat_b64 = pil_to_base64_uri(heatmap_pil)
    over_b64 = pil_to_base64_uri(overlay_pil)

    return {
        "category": category,

        "is_anomaly": is_anomaly,
        "defect_result": defect_result,
        "defect_class": predicted_class,
        "confidence_score": class_confidence,

        "anomaly_score": round(anomaly_score, 6),
        "threshold": round(threshold, 6),

        "severity_score": round(
            severity_dict["severity_score"],
            2
        ),
        "severity_level": severity_dict["severity_level"],
        "recommended_action": severity_dict["recommended_action"],

        "yolo_status": yolo_status,
        "bbox": bbox,

        "class_probabilities": class_probs,

        "quality_report": quality_report,

        "severity_breakdown": severity_dict["breakdown"],

        "processing_time_ms": processing_time_ms,

        # -----------------------------------------
        # Top-level Base64 images
        # -----------------------------------------
        "original_image": orig_b64,
        "cropped_image": crop_b64,
        "reconstructed_image": recon_b64,
        "heatmap_image": heat_b64,
        "overlay_image": over_b64,
        "mask_image": over_b64,

        # -----------------------------------------
        # Nested image dict for frontend
        # -----------------------------------------
        "images": {
            "original": orig_b64,
            "cropped": crop_b64,
            "reconstructed": recon_b64,
            "heatmap": heat_b64,
            "overlay": over_b64,
            "defect_overlay": over_b64,
            "defect_crop": crop_b64,
            "mask": over_b64
        },
    }