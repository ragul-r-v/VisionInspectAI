import base64
import io
import time
from pathlib import Path

import cv2
import numpy as np
import torch
import torch.nn.functional as F
from PIL import Image

from anomaly_detection import config
from anomaly_detection.classifier import (
    CATEGORY_DEFECT_CLASSES,
    SUPPORTED_CATEGORIES,
    DefectClassifier,
    detect_product_category,
    predict_defect_from_tensor,
    validate_image_for_category,
)
from anomaly_detection.model import AnomalyAutoencoder, PaDiM
from anomaly_detection.preprocessor import get_category_transforms, validate_and_preprocess_image
from anomaly_detection.severity import calculate_severity_score
from anomaly_detection.yolo_helper import crop_product
from backend.services.statistics import update_statistics

# ── Global Model Caches ─────────────────────────────────────────────────────
_PADIM_CACHE = {}
_AUTOENCODER_CACHE = {}
_CLASSIFIER_CACHE = {}


def load_padim(category: str) -> PaDiM:
    category = category.lower()
    if category in _PADIM_CACHE:
        return _PADIM_CACHE[category]

    model = PaDiM(
        backbone=config.PADIM_BACKBONE,
        layer_names=config.PADIM_LAYERS,
        d_dim=config.PADIM_DIM,
        sigma=config.PADIM_SIGMA,
        epsilon=config.PADIM_EPSILON,
        device=config.DEVICE,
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
    category = category.lower()
    if category in _AUTOENCODER_CACHE:
        return _AUTOENCODER_CACHE[category]

    device = torch.device(config.DEVICE)
    model = AnomalyAutoencoder().to(device)
    weights_path = config.MODEL_DIR / f"autoencoder_{category}.pth"
    if weights_path.exists():
        try:
            model.load_state_dict(torch.load(weights_path, map_location=device))
        except Exception as e:
            print(f"[inference] Warning loading autoencoder for '{category}': {e}")
    model.eval()
    _AUTOENCODER_CACHE[category] = model
    return model


load_autoencoder_model = load_autoencoder


def load_classifier_model(category: str):
    """Loads legacy CNN DefectClassifier weights if present (primary path uses defect_classifiers.npz)."""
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
        except Exception as e:
            print(f"[inference] Warning loading legacy classifier for '{category}': {e}")
    model.eval()
    _CLASSIFIER_CACHE[category] = (model if loaded else None, class_list)
    return _CLASSIFIER_CACHE[category]


def _gaussian_kernel(size: int = 11, sigma: float = 1.5) -> torch.Tensor:
    coords = torch.arange(size, dtype=torch.float32) - size // 2
    g = torch.exp(-(coords ** 2) / (2 * sigma ** 2))
    kernel = g[:, None] * g[None, :]
    return kernel / kernel.sum()


def compute_ssim_map(img1: torch.Tensor, img2: torch.Tensor) -> torch.Tensor:
    C1, C2 = 0.01 ** 2, 0.03 ** 2
    kernel = _gaussian_kernel(11, 1.5).to(img1.device).unsqueeze(0).unsqueeze(0)
    ssim_channels = []
    for c in range(img1.shape[1]):
        x = img1[:, c : c + 1, :, :]
        y = img2[:, c : c + 1, :, :]
        mu_x = F.conv2d(x, kernel, padding=5)
        mu_y = F.conv2d(y, kernel, padding=5)
        mu_x2, mu_y2, mu_xy = mu_x * mu_x, mu_y * mu_y, mu_x * mu_y
        sig_x2 = F.conv2d(x * x, kernel, padding=5) - mu_x2
        sig_y2 = F.conv2d(y * y, kernel, padding=5) - mu_y2
        sig_xy = F.conv2d(x * y, kernel, padding=5) - mu_xy
        ssim_map = ((2 * mu_xy + C1) * (2 * sig_xy + C2)) / (
            (mu_x2 + mu_y2 + C1) * (sig_x2 + sig_y2 + C2) + 1e-8
        )
        ssim_channels.append(ssim_map)
    return torch.stack(ssim_channels, dim=1).mean(dim=1)


def pil_to_base64_uri(pil_img: Image.Image, fmt: str = "JPEG") -> str:
    buf = io.BytesIO()
    pil_img.save(buf, format=fmt)
    b64 = base64.b64encode(buf.getvalue()).decode("utf-8")
    return f"data:image/{fmt.lower()};base64,{b64}"


def tensor_to_pil(t: torch.Tensor) -> Image.Image:
    arr = t.squeeze(0).cpu().numpy().transpose(1, 2, 0)
    arr = np.clip(arr * 255.0, 0, 255).astype(np.uint8)
    return Image.fromarray(arr)


def _build_unsupported_response(
    pil_img: Image.Image,
    quality_report: dict,
    reason: str,
    start_time: float,
    auto_conf: float = 0.0,
    diagnostics: dict | None = None,
) -> dict:
    """Clean response when an uploaded image does not belong to any of the 15 MVTec AD categories."""
    orig_b64 = pil_to_base64_uri(pil_img)
    processing_time_ms = round((time.perf_counter() - start_time) * 1000, 2)
    supported_str = ", ".join(SUPPORTED_CATEGORIES)
    message = (
        f"{reason} Supported categories: {supported_str}."
    )
    return {
        "category": "unsupported",
        "is_anomaly": False,
        "is_ood": True,
        "defect_result": "UNSUPPORTED_IMAGE",
        "defect_class": "not_a_supported_product",
        "confidence_score": round(auto_conf, 2),
        "anomaly_score": 0.0,
        "threshold": 0.0,
        "severity_score": 0.0,
        "severity_level": "Low",
        "recommended_action": message,
        "yolo_status": "Skipped — image is outside the 15 supported industrial categories.",
        "bbox": None,
        "class_probabilities": {},
        "quality_report": quality_report,
        "severity_breakdown": {},
        "ood_diagnostics": diagnostics or {},
        "processing_time_ms": processing_time_ms,
        "original_image": orig_b64,
        "cropped_image": None,
        "reconstructed_image": None,
        "heatmap_image": None,
        "overlay_image": None,
        "mask_image": None,
        "images": {
            "original": orig_b64,
            "cropped": None,
            "reconstructed": None,
            "heatmap": None,
            "overlay": None,
            "defect_overlay": None,
            "defect_crop": None,
            "mask": None,
        },
    }


def _crop_heatmap_to_bbox(heatmap_full: np.ndarray, orig_size: tuple[int, int], bbox: list[int] | None):
    """Maps a full-frame anomaly map onto the exact YOLO crop coordinates so overlay aligns pixel-for-pixel."""
    orig_w, orig_h = orig_size
    heat_full_pil = Image.fromarray(heatmap_full).resize((orig_w, orig_h), Image.BILINEAR)
    if bbox and len(bbox) == 4:
        x1, y1, x2, y2 = bbox
        x1, y1 = max(0, x1), max(0, y1)
        x2, y2 = min(orig_w, x2), min(orig_h, y2)
        if x2 > x1 and y2 > y1:
            return heat_full_pil.crop((x1, y1, x2, y2))
    return heat_full_pil


def predict_defect(image_input, category: str = "auto", enable_yolo: bool = True) -> dict:
    """
    Full manufacturing quality inspection pipeline with strict OOD rejection
    and trained 15-category defect subtype classification.
    """
    start_time = time.perf_counter()

    # ── 1. Input Parsing ─────────────────────────────────────────────────────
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

    # ── 2. Image Quality Check ───────────────────────────────────────────────
    _, quality_report = validate_and_preprocess_image(pil_img, enhance=False)

    # ── 3. Product Category Detection & OOD Gate ─────────────────────────────
    requested_cat = (category or "auto").strip().lower()
    if requested_cat == "metalnut":
        requested_cat = "metal_nut"

    if requested_cat in {"auto", "autodetect", "detect", ""}:
        detected_cat, auto_conf, ood_diag = detect_product_category(pil_img, return_diagnostics=True)
        print(
            f"[inference] Auto-detect -> '{detected_cat}' ({auto_conf}% sim) "
            f"| reason: {ood_diag.get('reason')}"
        )
        if detected_cat == "unsupported":
            return _build_unsupported_response(
                pil_img=pil_img,
                quality_report=quality_report,
                reason=ood_diag.get("reason", "Unrecognized product image."),
                start_time=start_time,
                auto_conf=auto_conf,
                diagnostics=ood_diag,
            )
        category = detected_cat
    else:
        category = requested_cat
        if category not in CATEGORY_DEFECT_CLASSES:
            return _build_unsupported_response(
                pil_img=pil_img,
                quality_report=quality_report,
                reason=f"Category '{category}' is not supported.",
                start_time=start_time,
            )
        is_valid, reason, ood_diag = validate_image_for_category(pil_img, category)
        if not is_valid:
            print(f"[inference] Manual category '{category}' OOD rejected: {reason}")
            return _build_unsupported_response(
                pil_img=pil_img,
                quality_report=quality_report,
                reason=reason,
                start_time=start_time,
                auto_conf=round(float(ood_diag.get("similarity", 0.0)) * 100.0, 2),
                diagnostics=ood_diag,
            )

    # ── 4. YOLO Object Crop (for display & aligned overlay) ──────────────────
    yolo_skip = getattr(config, "YOLO_SKIP_CATEGORIES", {"carpet", "grid", "leather", "tile", "wood"})
    use_yolo = enable_yolo and (category not in yolo_skip)

    if use_yolo:
        cropped_img, bbox, yolo_status = crop_product(pil_img, category=category, enable_yolo=True)
        if yolo_status.startswith("INVALID"):
            cropped_img = pil_img.copy()
            bbox = [0, 0, pil_img.width, pil_img.height]
    else:
        cropped_img = pil_img.copy()
        bbox = [0, 0, pil_img.width, pil_img.height]
        yolo_status = f"YOLO: Full-frame view for category '{category}'"

    # ── 5. PaDiM Anomaly Detection (full frame to match training & thresholds) ─
    device = torch.device(config.DEVICE)
    padim_model = load_padim(category)

    transform = get_category_transforms(category=category, split="test", image_size=config.IMAGE_SIZE)
    input_tensor = transform(pil_img).unsqueeze(0).to(device)

    with torch.inference_mode():
        anomaly_map_tensor = padim_model.predict_anomaly_map(input_tensor)

    anomaly_map_np = anomaly_map_tensor.squeeze().cpu().numpy()

    top_k_val = max(1, int(anomaly_map_np.size * 0.010))
    flat_map = anomaly_map_np.ravel()
    anomaly_score = round(float(np.mean(np.partition(flat_map, -top_k_val)[-top_k_val:])), 5)
    threshold = float(
        config.CATEGORY_THRESHOLDS.get(
            category,
            getattr(padim_model, "threshold", config.ANOMALY_THRESHOLD),
        )
    )

    # ── 6. PASS / REJECT / OOD Decision ──────────────────────────────────────
    is_anomaly = anomaly_score > threshold
    is_extreme_ood = anomaly_score > (threshold * 4.5)

    if is_extreme_ood:
        return _build_unsupported_response(
            pil_img=pil_img,
            quality_report=quality_report,
            reason=(
                f"Anomaly score ({anomaly_score:.2f}) far exceeds the normal range for "
                f"'{category.replace('_', ' ')}' (threshold {threshold:.2f}). "
                "This image appears unrelated to the supported industrial products."
            ),
            start_time=start_time,
            auto_conf=0.0,
            diagnostics={"anomaly_score": anomaly_score, "threshold": threshold},
        )

    defect_result = "REJECT" if is_anomaly else "PASS"

    # ── 7. Trained Defect Subtype Classification ─────────────────────────────
    predicted_class = "good"
    class_confidence = round(min(99.9, max(65.0, (1.0 - (anomaly_score / max(1e-6, threshold))) * 100.0 + 35.0)), 2)
    class_probs = {"good": class_confidence}

    if is_anomaly:
        # Primary: trained embedding classifier (defect_classifiers.npz)
        emb_pred = predict_defect_from_tensor(input_tensor, category, exclude_good=True)
        if emb_pred is not None:
            predicted_class, class_confidence, class_probs = emb_pred
        else:
            # Secondary: legacy CNN weights if available
            classifier_model, class_list = load_classifier_model(category)
            if classifier_model is not None:
                predicted_class, class_confidence, class_probs = classifier_model.predict_class(
                    input_tensor, class_list, exclude_good=True
                )
            else:
                predicted_class = "defect_detected"
                class_confidence = round(min(99.0, max(70.0, (anomaly_score / max(1e-6, threshold)) * 45.0)), 2)
                class_probs = {predicted_class: class_confidence}
    else:
        # Still run classifier on passing items so probabilities reflect reality (keeping PASS verdict)
        emb_pred = predict_defect_from_tensor(input_tensor, category, exclude_good=False)
        if emb_pred is not None:
            _, _, full_probs = emb_pred
            if "good" in full_probs:
                class_probs = full_probs
                class_confidence = max(full_probs["good"], class_confidence)

    # ── 8. Severity Scoring ──────────────────────────────────────────────────
    severity_dict = calculate_severity_score(
        anomaly_map=anomaly_map_np,
        anomaly_score=anomaly_score,
        threshold=threshold,
        defect_type=predicted_class if predicted_class not in ("good", None) else None,
    )

    if is_anomaly and predicted_class in ("defect_detected", "good"):
        inferred = severity_dict.get("inferred_defect_type", "defect_detected")
        predicted_class = inferred
        class_confidence = round(min(99.0, max(75.0, (anomaly_score / max(1e-6, threshold)) * 50.0)), 2)
        class_probs[predicted_class] = class_confidence

    # ── 9. Aligned Heatmap & Overlay Generation ──────────────────────────────
    norm_map = (anomaly_map_np - anomaly_map_np.min()) / (
        anomaly_map_np.max() - anomaly_map_np.min() + 1e-8
    )
    heat_u8 = (norm_map * 255.0).astype(np.uint8)
    heat_rgb_full = cv2.cvtColor(cv2.applyColorMap(heat_u8, cv2.COLORMAP_JET), cv2.COLOR_BGR2RGB)

    # Crop heatmap to the exact same bbox as cropped_img so overlay aligns pixel-for-pixel!
    heatmap_pil = _crop_heatmap_to_bbox(heat_rgb_full, pil_img.size, bbox).resize(
        cropped_img.size, Image.BILINEAR
    )
    crop_np = np.array(cropped_img)
    overlay_np = cv2.addWeighted(crop_np, 0.55, np.array(heatmap_pil), 0.45, 0)
    overlay_pil = Image.fromarray(overlay_np)
    reconstructed_pil = cropped_img.copy()

    # ── 10. Update Stats & Return ────────────────────────────────────────────
    if defect_result == "PASS":
        update_statistics("Good")
    elif defect_result == "REJECT":
        update_statistics("Defective")

    processing_time_ms = round((time.perf_counter() - start_time) * 1000, 2)

    orig_b64 = pil_to_base64_uri(pil_img)
    crop_b64 = pil_to_base64_uri(cropped_img)
    recon_b64 = pil_to_base64_uri(reconstructed_pil)
    heat_b64 = pil_to_base64_uri(heatmap_pil)
    over_b64 = pil_to_base64_uri(overlay_pil)

    return {
        "category": category,
        "is_anomaly": is_anomaly,
        "is_ood": False,
        "defect_result": defect_result,
        "defect_class": predicted_class,
        "confidence_score": class_confidence,
        "anomaly_score": round(anomaly_score, 6),
        "threshold": round(threshold, 6),
        "severity_score": round(severity_dict["severity_score"], 2),
        "severity_level": severity_dict["severity_level"],
        "recommended_action": severity_dict["recommended_action"],
        "yolo_status": yolo_status,
        "bbox": bbox,
        "class_probabilities": class_probs,
        "quality_report": quality_report,
        "severity_breakdown": severity_dict["breakdown"],
        "processing_time_ms": processing_time_ms,
        "original_image": orig_b64,
        "cropped_image": crop_b64,
        "reconstructed_image": recon_b64,
        "heatmap_image": heat_b64,
        "overlay_image": over_b64,
        "mask_image": over_b64,
        "images": {
            "original": orig_b64,
            "cropped": crop_b64,
            "reconstructed": recon_b64,
            "heatmap": heat_b64,
            "overlay": over_b64,
            "defect_overlay": over_b64,
            "defect_crop": crop_b64,
            "mask": over_b64,
        },
    }
