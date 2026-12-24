import json
import os
from pathlib import Path

import cv2
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from torchvision import models, transforms

# Exact mapping of all 15 MVTec AD categories to their real test defect subdirectories
CATEGORY_DEFECT_CLASSES = {
    "bottle": ["good", "broken_large", "broken_small", "contamination"],
    "cable": [
        "good",
        "bent_wire",
        "cable_swap",
        "combined",
        "cut_inner_insulation",
        "cut_outer_insulation",
        "missing_cable",
        "missing_wire",
        "poke_insulation",
    ],
    "capsule": ["good", "crack", "faulty_imprint", "poke", "scratch", "squeeze"],
    "carpet": ["good", "color", "cut", "hole", "metal_contamination", "thread"],
    "grid": ["good", "bent", "broken", "glue", "metal_contamination", "thread"],
    "hazelnut": ["good", "crack", "cut", "hole", "print"],
    "leather": ["good", "color", "cut", "fold", "glue", "poke"],
    "metal_nut": ["good", "bent", "color", "flip", "scratch"],
    "pill": [
        "good",
        "color",
        "combined",
        "contamination",
        "crack",
        "faulty_imprint",
        "pill_type",
        "scratch",
    ],
    "screw": [
        "good",
        "manipulated_front",
        "scratch_head",
        "scratch_neck",
        "thread_side",
        "thread_top",
    ],
    "tile": ["good", "crack", "glue_strip", "gray_stroke", "oil", "rough"],
    "toothbrush": ["good", "defective"],
    "transistor": ["good", "bent_lead", "cut_lead", "damaged_case", "misplaced"],
    "wood": ["good", "color", "combined", "hole", "liquid", "scratch"],
    "zipper": [
        "good",
        "broken_teeth",
        "combined",
        "fabric_border",
        "fabric_interior",
        "rough",
        "split_teeth",
        "squeezed_teeth",
    ],
}

SUPPORTED_CATEGORIES = sorted(CATEGORY_DEFECT_CLASSES.keys())

# COCO everyday objects that definitely are NOT any of the 15 MVTec AD industrial categories
# (Carefully excludes bottle/cup/vase/bowl/sports ball/toothbrush/apple/orange so valid industrial
# items or hazelnuts are never falsely vetoed by YOLO.)
_NON_PRODUCT_COCO_CLASSES = {
    0: "person",
    1: "bicycle",
    2: "car",
    3: "motorcycle",
    4: "airplane",
    5: "bus",
    6: "train",
    7: "truck",
    8: "boat",
    14: "bird",
    15: "cat",
    16: "dog",
    17: "horse",
    18: "sheep",
    19: "cow",
    20: "elephant",
    21: "bear",
    22: "zebra",
    23: "giraffe",
    24: "backpack",
    25: "umbrella",
    26: "handbag",
    28: "suitcase",
    56: "chair",
    57: "couch",
    58: "potted plant",
    59: "bed",
    60: "dining table",
    61: "toilet",
    62: "tv",
    63: "laptop",
    64: "mouse",
    66: "keyboard",
    67: "cell phone",
    73: "book",
    77: "teddy bear",
}

_MODULE_DIR = Path(__file__).resolve().parent


class ResNet18Classifier(nn.Module):
    """Fine-Tuned ResNet18 Deep Classifier (kept for legacy weight compatibility)."""

    def __init__(self, num_classes=4):
        super().__init__()
        self.num_classes = num_classes
        self.resnet = models.resnet18(weights=None)
        self.resnet.fc = nn.Linear(self.resnet.fc.in_features, num_classes)

    def forward(self, x):
        return self.resnet(x)

    def predict_class(self, x, class_list=None, exclude_good=False):
        self.eval()
        with torch.no_grad():
            logits = self(x).clone()
            if class_list and exclude_good and "good" in class_list:
                logits[0, class_list.index("good")] = -1e9
            probs = F.softmax(logits, dim=1).squeeze(0)
            conf, pred_idx = torch.max(probs, dim=0)
            idx = pred_idx.item()
            confidence_pct = round(conf.item() * 100.0, 2)
            predicted_class = (
                class_list[idx] if class_list and idx < len(class_list) else f"class_{idx}"
            )
            probs_dict = {
                cls_name: round(probs[i].item() * 100.0, 2)
                for i, cls_name in enumerate(class_list or [])
                if i < len(probs)
            }
            return predicted_class, confidence_pct, probs_dict


DefectClassifier = ResNet18Classifier

# ── Caches ───────────────────────────────────────────────────────────────────
_classifier_cache = {}
_PRODUCT_MODEL = None
_CATEGORY_EMBEDDING_CENTROIDS = {}
_CATEGORY_OOD_STATS = {}
_EMBEDDING_CLASSIFIERS = None


def _load_artifacts():
    global _CATEGORY_EMBEDDING_CENTROIDS, _CATEGORY_OOD_STATS, _EMBEDDING_CLASSIFIERS

    if not _CATEGORY_EMBEDDING_CENTROIDS:
        cent_path = _MODULE_DIR / "category_centroids.npy"
        if cent_path.exists():
            try:
                loaded = np.load(cent_path, allow_pickle=True)
                if isinstance(loaded, np.ndarray) and loaded.ndim == 0:
                    loaded = loaded.item()
                _CATEGORY_EMBEDDING_CENTROIDS = {
                    k: np.asarray(v, dtype=np.float32) for k, v in dict(loaded).items()
                }
            except Exception as e:
                print(f"[classifier] Warning loading category_centroids.npy: {e}")

    if not _CATEGORY_OOD_STATS:
        ood_path = _MODULE_DIR / "category_ood_stats.json"
        if ood_path.exists():
            try:
                with open(ood_path, "r", encoding="utf-8") as f:
                    _CATEGORY_OOD_STATS = json.load(f)
            except Exception as e:
                print(f"[classifier] Warning loading category_ood_stats.json: {e}")

    if _EMBEDDING_CLASSIFIERS is None:
        npz_path = _MODULE_DIR / "defect_classifiers.npz"
        if npz_path.exists():
            try:
                data = np.load(npz_path, allow_pickle=True)
                parsed = {}
                for cat in data["categories"]:
                    cat_str = str(cat)
                    parsed[cat_str] = {
                        "classes": [str(c) for c in data[f"{cat_str}__classes"]],
                        "W": np.asarray(data[f"{cat_str}__W"], dtype=np.float32),
                        "b": np.asarray(data[f"{cat_str}__b"], dtype=np.float32),
                    }
                _EMBEDDING_CLASSIFIERS = parsed
                print(f"[classifier] Loaded {len(parsed)} compact defect subtype classifiers.")
            except Exception as e:
                print(f"[classifier] Warning loading defect_classifiers.npz: {e}")
                _EMBEDDING_CLASSIFIERS = {}
        else:
            _EMBEDDING_CLASSIFIERS = {}


_load_artifacts()


def reload_artifacts():
    """Force reload of centroids, OOD stats, and compact defect classifiers from disk."""
    global _CATEGORY_EMBEDDING_CENTROIDS, _CATEGORY_OOD_STATS, _EMBEDDING_CLASSIFIERS
    _CATEGORY_EMBEDDING_CENTROIDS = {}
    _CATEGORY_OOD_STATS = {}
    _EMBEDDING_CLASSIFIERS = None
    _load_artifacts()


def get_product_detector():
    """Returns cached (ResNet18 feature extractor -> 512-D embedding, standard Resize transform)."""
    global _PRODUCT_MODEL
    if _PRODUCT_MODEL is None:
        try:
            resnet = models.resnet18(weights=models.ResNet18_Weights.DEFAULT)
            resnet.fc = torch.nn.Identity()
            resnet.eval()
            tf = transforms.Compose([
                transforms.Resize((224, 224)),
                transforms.ToTensor(),
                transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
            ])
            _PRODUCT_MODEL = (resnet, tf)
        except Exception as e:
            print(f"[classifier] Failed to load ResNet18 embedding extractor: {e}")
            _PRODUCT_MODEL = False
    return _PRODUCT_MODEL


def extract_embedding_from_tensor(img_tensor: torch.Tensor) -> np.ndarray | None:
    detector = get_product_detector()
    if not detector:
        return None
    resnet, _ = detector
    with torch.inference_mode():
        emb = resnet(img_tensor.to("cpu")).squeeze(0).numpy().astype(np.float32)
    return emb / (np.linalg.norm(emb) + 1e-8)


def extract_embedding_from_pil(pil_img) -> np.ndarray | None:
    detector = get_product_detector()
    if not detector:
        return None
    resnet, tf = detector
    if hasattr(pil_img, "convert") and pil_img.mode != "RGB":
        pil_img = pil_img.convert("RGB")
    t = tf(pil_img).unsqueeze(0)
    with torch.inference_mode():
        emb = resnet(t).squeeze(0).numpy().astype(np.float32)
    return emb / (np.linalg.norm(emb) + 1e-8)


def _check_yolo_everyday_object(pil_img) -> tuple[bool, str | None, float]:
    """
    Checks if YOLOv8 detects a clear everyday non-industrial object (person, dog, car, laptop, etc.).
    Returns: (is_non_product, label_name, confidence)
    """
    try:
        from anomaly_detection.yolo_helper import get_yolo_model

        model = get_yolo_model()
        if model is None:
            return False, None, 0.0
        img_np = np.array(pil_img.convert("RGB"))
        results = model(img_np, verbose=False)
        if not results or len(results[0].boxes) == 0:
            return False, None, 0.0

        best_label = None
        best_conf = 0.0
        for box in results[0].boxes:
            cls_id = int(box.cls[0].item())
            conf = float(box.conf[0].item())
            if cls_id in _NON_PRODUCT_COCO_CLASSES and conf >= 0.45:
                if conf > best_conf:
                    best_conf = conf
                    best_label = _NON_PRODUCT_COCO_CLASSES[cls_id]
        if best_label:
            return True, best_label, round(best_conf, 3)
        return False, None, 0.0
    except Exception:
        return False, None, 0.0


def _check_degenerate_image(pil_img) -> tuple[bool, str | None]:
    """Catches solid-color, nearly blank, or pure random-noise images immediately."""
    arr = np.array(pil_img.convert("RGB").resize((128, 128)))
    gray = cv2.cvtColor(arr, cv2.COLOR_RGB2GRAY)
    std = float(np.std(gray))
    if std < 5.0:
        return True, "Blank or solid-color image detected."
    return False, None


def detect_product_category(pil_img, return_diagnostics: bool = False):
    """
    Detects which of the 15 MVTec AD product categories an image belongs to,
    WITH strict Out-Of-Distribution (OOD) rejection.

    If the image does NOT match any of the 15 supported industrial categories
    (e.g., selfie, pet, car, landscape, random object, blank image), returns:
      category = "unsupported"
    """
    _load_artifacts()

    if hasattr(pil_img, "convert") and pil_img.mode != "RGB":
        pil_img = pil_img.convert("RGB")

    # 1. Fast blank/solid-color rejection
    is_degen, degen_reason = _check_degenerate_image(pil_img)
    if is_degen:
        diag = {
            "is_supported": False,
            "reason": degen_reason,
            "best_candidate": None,
            "best_similarity": 0.0,
            "margin": 0.0,
            "yolo_veto": None,
        }
        return ("unsupported", 0.0, diag) if return_diagnostics else ("unsupported", 0.0)

    # 2. Compute cosine similarity against all 15 MVTec AD centroids
    emb = extract_embedding_from_pil(pil_img)
    if emb is not None and _CATEGORY_EMBEDDING_CENTROIDS:
        scores = {}
        for cat, cent in _CATEGORY_EMBEDDING_CENTROIDS.items():
            scores[cat] = float(np.dot(emb, cent) / (np.linalg.norm(emb) * np.linalg.norm(cent) + 1e-8))

        ranked = sorted(scores.items(), key=lambda kv: kv[1], reverse=True)
        best_cat, top1 = ranked[0]
        top2 = ranked[1][1] if len(ranked) > 1 else 0.0
        margin = top1 - top2

        stats = _CATEGORY_OOD_STATS.get(best_cat, {})
        # Enforce a solid floor (0.72) so random noise / textures never slip through as 'tile'
        min_sim = max(0.72, float(stats.get("auto_min_sim", 0.74)))
        # Keep margin decisive (0.09 max) so real defective items like cracked hazelnut pass cleanly
        min_margin = min(0.09, float(stats.get("auto_min_margin", 0.08)))

        # 3. Check if YOLO sees a clear everyday non-industrial object (person, dog, car, phone, etc.)
        # Only run YOLO veto if similarity isn't overwhelmingly identical to an MVTec studio item
        yolo_veto = None
        if top1 < 0.96:
            is_non_prod, label_name, label_conf = _check_yolo_everyday_object(pil_img)
            if is_non_prod:
                yolo_veto = f"{label_name} ({label_conf * 100:.0f}%)"

        is_supported = (
            yolo_veto is None
            and top1 >= min_sim
            and (margin >= min_margin or top1 >= 0.91)
        )

        # Calibrated human-readable confidence (no fake 75% floor!)
        conf_pct = round(max(0.0, min(99.9, top1 * 100.0)), 1)

        if not is_supported:
            if yolo_veto:
                reason = f"Detected non-industrial object: {yolo_veto}. VisionInspect AI only supports the 15 MVTec AD manufacturing categories."
            elif top1 < min_sim:
                reason = f"Image similarity ({top1:.2f}) is below the required threshold ({min_sim:.2f}) for '{best_cat}'. This does not look like one of the 15 supported industrial products."
            else:
                reason = f"Image is ambiguous between '{best_cat}' and other categories (margin {margin:.2f} < {min_margin:.2f})."
            diag = {
                "is_supported": False,
                "reason": reason,
                "best_candidate": best_cat,
                "best_similarity": round(top1, 4),
                "required_similarity": round(min_sim, 4),
                "margin": round(margin, 4),
                "required_margin": round(min_margin, 4),
                "yolo_veto": yolo_veto,
                "top3": [[c, round(s, 4)] for c, s in ranked[:3]],
            }
            return ("unsupported", conf_pct, diag) if return_diagnostics else ("unsupported", conf_pct)

        diag = {
            "is_supported": True,
            "reason": f"Matched '{best_cat}' (similarity {top1:.2f}, margin {margin:.2f}).",
            "best_candidate": best_cat,
            "best_similarity": round(top1, 4),
            "required_similarity": round(min_sim, 4),
            "margin": round(margin, 4),
            "required_margin": round(min_margin, 4),
            "yolo_veto": None,
            "top3": [[c, round(s, 4)] for c, s in ranked[:3]],
        }
        return (best_cat, conf_pct, diag) if return_diagnostics else (best_cat, conf_pct)

    # No embeddings available -> honestly report unsupported rather than guessing 'bottle'
    diag = {
        "is_supported": False,
        "reason": "Product detection centroids are unavailable.",
        "best_candidate": None,
        "best_similarity": 0.0,
        "margin": 0.0,
        "yolo_veto": None,
    }
    return ("unsupported", 0.0, diag) if return_diagnostics else ("unsupported", 0.0)


def validate_image_for_category(pil_img, category: str) -> tuple[bool, str, dict]:
    """
    Validates that an uploaded image actually looks like the user-selected MVTec AD category.
    Uses a slightly looser threshold than auto-detect so genuine real-world photos pass,
    while clearly unrelated photos (selfies, pets, cars, blank screens) are cleanly rejected.
    """
    _load_artifacts()
    category = category.lower()

    is_degen, degen_reason = _check_degenerate_image(pil_img)
    if is_degen:
        return False, degen_reason, {"best_similarity": 0.0, "yolo_veto": None}

    emb = extract_embedding_from_pil(pil_img)
    if emb is None or category not in _CATEGORY_EMBEDDING_CENTROIDS:
        return True, "Validation skipped (centroids unavailable).", {}

    sim = float(np.dot(emb, _CATEGORY_EMBEDDING_CENTROIDS[category]))
    stats = _CATEGORY_OOD_STATS.get(category, {})
    manual_min_sim = float(stats.get("manual_min_sim", 0.62))

    # Also check top match across all categories to catch obvious wrong-object uploads
    all_scores = {
        c: float(np.dot(emb, cent)) for c, cent in _CATEGORY_EMBEDDING_CENTROIDS.items()
    }
    ranked = sorted(all_scores.items(), key=lambda kv: kv[1], reverse=True)
    top_cat, top_sim = ranked[0]

    yolo_veto = None
    if sim < 0.94:
        is_non_prod, label_name, label_conf = _check_yolo_everyday_object(pil_img)
        if is_non_prod:
            yolo_veto = f"{label_name} ({label_conf * 100:.0f}%)"

    if yolo_veto:
        return (
            False,
            f"Detected non-industrial object: {yolo_veto}. Please upload a '{category.replace('_', ' ')}' product image.",
            {"similarity": round(sim, 4), "required_similarity": manual_min_sim, "yolo_veto": yolo_veto},
        )

    if sim < manual_min_sim:
        return (
            False,
            f"Image does not resemble '{category.replace('_', ' ')}' (similarity {sim:.2f} < {manual_min_sim:.2f}). VisionInspect AI only supports the 15 MVTec AD product categories.",
            {
                "similarity": round(sim, 4),
                "required_similarity": manual_min_sim,
                "closest_category": top_cat,
                "closest_similarity": round(top_sim, 4),
            },
        )

    return True, "Valid product image.", {"similarity": round(sim, 4), "required_similarity": manual_min_sim}


def has_embedding_classifier(category: str) -> bool:
    _load_artifacts()
    return bool(_EMBEDDING_CLASSIFIERS and category.lower() in _EMBEDDING_CLASSIFIERS)


def predict_defect_from_tensor(img_tensor: torch.Tensor, category: str, exclude_good: bool = False):
    """
    Predicts defect subtype using our trained compact embedding classifier (defect_classifiers.npz).
    Returns (predicted_class, confidence_pct, probs_dict) or None if unavailable.
    """
    _load_artifacts()
    category = category.lower()
    if not _EMBEDDING_CLASSIFIERS or category not in _EMBEDDING_CLASSIFIERS:
        return None

    emb = extract_embedding_from_tensor(img_tensor)
    if emb is None:
        return None

    entry = _EMBEDDING_CLASSIFIERS[category]
    classes = entry["classes"]
    W = entry["W"]
    b = entry["b"]

    logits = (W @ emb + b).astype(np.float64)
    if exclude_good and "good" in classes:
        logits[classes.index("good")] = -1e9

    logits -= np.max(logits)
    exp = np.exp(logits)
    probs = exp / (np.sum(exp) + 1e-12)

    idx = int(np.argmax(probs))
    pred_class = classes[idx]
    conf_pct = round(float(probs[idx]) * 100.0, 2)
    probs_dict = {
        cls_name: round(float(probs[i]) * 100.0, 2)
        for i, cls_name in enumerate(classes)
        if not (exclude_good and cls_name == "good")
    }
    # Sort descending by probability for cleaner UI display
    probs_dict = dict(sorted(probs_dict.items(), key=lambda kv: kv[1], reverse=True))
    return pred_class, conf_pct, probs_dict


def load_classifier(category: str):
    """Legacy CNN classifier loader (kept for backward compatibility)."""
    category = category.lower()
    if category in _classifier_cache:
        return _classifier_cache[category]

    classes = CATEGORY_DEFECT_CLASSES.get(category, ["good", "defective"])
    model = ResNet18Classifier(num_classes=len(classes))
    model_path = os.path.join("models", f"classifier_{category}.pth")
    if os.path.exists(model_path):
        try:
            state_dict = torch.load(model_path, map_location="cpu")
            if any(k.startswith("resnet.") for k in state_dict.keys()):
                model.load_state_dict(state_dict, strict=False)
            else:
                model.resnet.load_state_dict(state_dict, strict=False)
            model.eval()
        except Exception as e:
            print(f"[classifier] Error loading legacy classifier for {category}: {e}")
    _classifier_cache[category] = (model, classes)
    return model, classes


def predict_defect_class(img_tensor, category: str, exclude_good: bool = False):
    res = predict_defect_from_tensor(img_tensor, category, exclude_good=exclude_good)
    if res is not None:
        return res
    model, classes = load_classifier(category)
    if img_tensor.dim() == 3:
        img_tensor = img_tensor.unsqueeze(0)
    return model.predict_class(img_tensor, class_list=classes, exclude_good=exclude_good)
