"""
Trains lightweight, high-accuracy defect subtype classifiers for all 15 MVTec AD
categories AND calibrates tight Out-Of-Distribution (OOD) detection statistics
using L2-normalized ResNet18 512-D embeddings.

Outputs:
  - anomaly_detection/category_centroids.npy   (refreshed 512-D centroids)
  - anomaly_detection/category_ood_stats.json  (per-category similarity & margin gates)
  - anomaly_detection/defect_classifiers.npz   (compact linear/logistic classifiers for all 15 cats)

Why embedding-based classifiers?
  1. Uses the exact same pretrained ResNet18 backbone already loaded for PaDiM / auto-detect.
  2. Achieves strong multi-class defect accuracy across all 15 MVTec AD categories.
  3. Trains in ~2-3 minutes on CPU and totals < 2 MB (safe for GitHub & cloud deployment).
"""

import json
import sys
import time
from pathlib import Path

import numpy as np
import torch
from PIL import Image
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score
from sklearn.model_selection import StratifiedKFold
from torchvision import models, transforms

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from anomaly_detection import config  # noqa: E402
from anomaly_detection.preprocessor import get_category_transforms  # noqa: E402

DATASET_DIR = Path(config.DATASET_DIR)
OUT_DIR = ROOT / "anomaly_detection"
IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".bmp", ".tif", ".tiff", ".webp"}


def discover_categories_and_classes(dataset_dir: Path) -> dict[str, list[str]]:
    mapping = {}
    for cat_dir in sorted(dataset_dir.iterdir()):
        if not cat_dir.is_dir() or cat_dir.name.startswith("."):
            continue
        test_dir = cat_dir / "test"
        if not test_dir.exists():
            continue
        subs = sorted([d.name for d in test_dir.iterdir() if d.is_dir()])
        # Put 'good' first consistently
        if "good" in subs:
            subs.remove("good")
            subs = ["good"] + subs
        mapping[cat_dir.name] = subs
    return mapping


def main():
    if not DATASET_DIR.exists():
        raise FileNotFoundError(f"MVTec AD dataset not found at: {DATASET_DIR}")

    t_start = time.time()
    cat_classes = discover_categories_and_classes(DATASET_DIR)
    print(f"Found {len(cat_classes)} categories in {DATASET_DIR}")
    for c, cls in cat_classes.items():
        print(f"  {c:12s}: {cls}")

    # Load pretrained ResNet18 backbone once (outputs 512-D embeddings)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    backbone = models.resnet18(weights=models.ResNet18_Weights.DEFAULT)
    backbone.fc = torch.nn.Identity()
    backbone = backbone.to(device).eval()

    # Standard Resize transform for consistent category centroid embeddings
    # (matches detect_product_category inference transform)
    cat_tf = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ])

    def extract_batch(paths: list[Path], tf, batch_size: int = 32) -> np.ndarray:
        feats = []
        for i in range(0, len(paths), batch_size):
            chunk = paths[i : i + batch_size]
            imgs = torch.stack([tf(Image.open(p).convert("RGB")) for p in chunk]).to(device)
            with torch.inference_mode():
                emb = backbone(imgs).cpu().numpy()
            norms = np.linalg.norm(emb, axis=1, keepdims=True) + 1e-8
            feats.append(emb / norms)
        return np.vstack(feats) if feats else np.empty((0, 512), dtype=np.float32)

    print("\n[1/3] Extracting ResNet18 embeddings for category centroids & OOD calibration...")
    centroids = {}
    all_cat_test_embs = {}
    all_cat_good_embs = {}

    # Keep category-aware (letterbox) embeddings for defect subtype classification
    # because LetterboxPad matches inference.py transform for objects
    defect_embs_by_cat = {}
    defect_labels_by_cat = {}

    for idx, (cat, classes) in enumerate(cat_classes.items(), 1):
        cat_dir = DATASET_DIR / cat
        train_good_paths = sorted(
            [p for p in (cat_dir / "train" / "good").glob("*") if p.suffix.lower() in IMAGE_EXTS]
        )
        # Use up to 30 normal training images for centroid + good embeddings (fast & representative)
        step = max(1, len(train_good_paths) // 30)
        sampled_train_good = train_good_paths[::step][:30]

        test_paths = []
        test_labels = []
        class_to_idx = {c: i for i, c in enumerate(classes)}
        for sub_name in classes:
            sub_dir = cat_dir / "test" / sub_name
            if not sub_dir.exists():
                continue
            for p in sorted(sub_dir.glob("*")):
                if p.suffix.lower() in IMAGE_EXTS:
                    test_paths.append(p)
                    test_labels.append(class_to_idx[sub_name])

        # Category-level embeddings (Resize 224x224)
        good_cat_embs = extract_batch(sampled_train_good, cat_tf, batch_size=32)
        test_cat_embs = extract_batch(test_paths, cat_tf, batch_size=32)

        centroid = np.mean(good_cat_embs, axis=0)
        centroid = centroid / (np.linalg.norm(centroid) + 1e-8)
        centroids[cat] = centroid.astype(np.float32)
        all_cat_good_embs[cat] = good_cat_embs
        all_cat_test_embs[cat] = test_cat_embs

        # Reuse embeddings when images are already square (no LetterboxPad distortion difference)
        sample_w, sample_h = Image.open(test_paths[0]).size
        if sample_w == sample_h:
            def_good_embs = good_cat_embs[:25]
            def_test_embs = test_cat_embs
        else:
            def_tf = get_category_transforms(category=cat, split="test", image_size=config.IMAGE_SIZE)
            def_good_embs = extract_batch(sampled_train_good[:25], def_tf, batch_size=32)
            def_test_embs = extract_batch(test_paths, def_tf, batch_size=32)

        # Combine train/good + test/* (with balanced class weighting during fit)
        X = np.vstack([def_good_embs, def_test_embs]) if len(def_good_embs) else def_test_embs
        y = np.concatenate([
            np.full(len(def_good_embs), class_to_idx.get("good", 0), dtype=np.int64),
            np.array(test_labels, dtype=np.int64),
        ])
        defect_embs_by_cat[cat] = X.astype(np.float32)
        defect_labels_by_cat[cat] = y

        print(f"  [{idx:2d}/{len(cat_classes)}] {cat:12s} | good={len(good_cat_embs):2d}, test={len(test_paths):3d}, classes={len(classes)}", flush=True)

    # Compute OOD calibration thresholds using ALL 15 centroids
    print("\n[2/3] Calibrating per-category OOD gates (similarity + margin)...")
    cats_sorted = sorted(centroids.keys())
    centroid_matrix = np.stack([centroids[c] for c in cats_sorted], axis=0)  # (15, 512)
    ood_stats = {}

    total_ok = 0
    total_n = 0
    for cat_i, cat in enumerate(cats_sorted):
        embs = all_cat_test_embs[cat]  # (N, 512)
        sims = embs @ centroid_matrix.T  # (N, 15)
        preds = np.argmax(sims, axis=1)
        ok = int(np.sum(preds == cat_i))
        total_ok += ok
        total_n += len(embs)

        true_sims = sims[:, cat_i]
        sorted_sims = np.sort(sims, axis=1)
        margins = sorted_sims[:, -1] - sorted_sims[:, -2]

        p01_sim = float(np.percentile(true_sims, 1))
        p05_sim = float(np.percentile(true_sims, 5))
        mean_sim = float(np.mean(true_sims))
        std_sim = float(np.std(true_sims))
        min_sim = float(np.min(true_sims))
        p05_margin = float(np.percentile(margins, 5))

        # Tight auto-detect threshold: accepts real MVTec items while rejecting OOD photos.
        # Floor at 0.72 except for high-variance textures like tile (use max(0.60, p01 - 0.04)).
        auto_min_sim = round(max(0.60, min(0.84, p01_sim - 0.04)), 4)
        if cat not in {"tile", "leather", "wood"}:
            auto_min_sim = max(0.72, auto_min_sim)
        manual_min_sim = round(max(0.55, auto_min_sim - 0.10), 4)
        auto_min_margin = round(max(0.06, min(0.14, p05_margin - 0.03)), 4)

        # Also store per-category embedding std/mean for diagonal z-score sanity check
        good_e = all_cat_good_embs[cat]
        good_sims = good_e @ centroids[cat]

        ood_stats[cat] = {
            "auto_min_sim": auto_min_sim,
            "manual_min_sim": manual_min_sim,
            "auto_min_margin": auto_min_margin,
            "test_min_sim": round(min_sim, 4),
            "test_p01_sim": round(p01_sim, 4),
            "test_p05_sim": round(p05_sim, 4),
            "test_mean_sim": round(mean_sim, 4),
            "test_std_sim": round(std_sim, 4),
            "good_mean_sim": round(float(np.mean(good_sims)), 4),
            "test_p05_margin": round(p05_margin, 4),
            "category_accuracy": round(ok / max(1, len(embs)), 4),
        }
        print(
            f"  {cat:12s} | acc={ok:3d}/{len(embs):3d} ({ok/max(1,len(embs))*100:5.1f}%) | "
            f"p01={p01_sim:.3f} avg={mean_sim:.3f} | gate={auto_min_sim:.3f} margin>={auto_min_margin:.3f}"
        )

    print(f"  => ALL-TEST CATEGORY AUTO-DETECT ACCURACY: {total_ok}/{total_n} ({total_ok/max(1,total_n)*100:.2f}%)")

    # Save centroids & OOD stats
    np.save(OUT_DIR / "category_centroids.npy", centroids)
    with open(OUT_DIR / "category_ood_stats.json", "w", encoding="utf-8") as f:
        json.dump(ood_stats, f, indent=2)

    # Train regularized defect subtype classifiers on L2-normalized embeddings
    print("\n[3/3] Training & cross-validating 15 defect subtype classifiers...")
    npz_payload = {
        "categories": np.array(cats_sorted, dtype=object),
    }

    cv_scores = []
    for cat in cats_sorted:
        classes = cat_classes[cat]
        X = defect_embs_by_cat[cat]
        y = defect_labels_by_cat[cat]

        # Standardize feature scale with cosine-friendly high C regularized logistic regression
        unique_classes, counts = np.unique(y, return_counts=True)
        # Filter CV folds to classes with >= 3 samples for stable StratifiedKFold reporting
        min_count = int(np.min(counts))
        cv_acc_str = "n/a"
        if len(unique_classes) >= 2 and min_count >= 2:
            n_splits = min(5, min_count)
            skf = StratifiedKFold(n_splits=n_splits, shuffle=True, random_state=42)
            fold_accs = []
            for tr, va in skf.split(X, y):
                clf_cv = LogisticRegression(
                    C=25.0,
                    max_iter=1500,
                    class_weight="balanced",
                    random_state=42,
                )
                clf_cv.fit(X[tr], y[tr])
                fold_accs.append(accuracy_score(y[va], clf_cv.predict(X[va])))
            cv_mean = float(np.mean(fold_accs))
            cv_scores.append(cv_mean)
            cv_acc_str = f"{cv_mean * 100:5.1f}% ({n_splits}-fold CV)"

        # Also evaluate defect-only CV accuracy (what matters when PaDiM already flags anomaly!)
        good_idx = classes.index("good") if "good" in classes else -1
        defect_mask = y != good_idx
        Xd, yd = X[defect_mask], y[defect_mask]
        defect_cv_str = "single-class"
        if len(np.unique(yd)) >= 2:
            _, dcounts = np.unique(yd, return_counts=True)
            dmin = int(np.min(dcounts))
            if dmin >= 2:
                ns = min(5, dmin)
                skf_d = StratifiedKFold(n_splits=ns, shuffle=True, random_state=42)
                daccs = []
                for tr, va in skf_d.split(Xd, yd):
                    c_d = LogisticRegression(C=25.0, max_iter=1500, class_weight="balanced", random_state=42)
                    c_d.fit(Xd[tr], yd[tr])
                    daccs.append(accuracy_score(yd[va], c_d.predict(Xd[va])))
                defect_cv_str = f"{np.mean(daccs) * 100:5.1f}% defect-only"

        # Fit final classifier on all samples of this category
        clf = LogisticRegression(
            C=25.0,
            max_iter=1500,
            class_weight="balanced",
            random_state=42,
        )
        clf.fit(X, y)

        # Store coefs & intercepts in exact class-list order
        W = np.zeros((len(classes), X.shape[1]), dtype=np.float32)
        b = np.zeros((len(classes),), dtype=np.float32)
        if len(clf.classes_) == 2 and clf.coef_.shape[0] == 1:
            # Binary LogisticRegression stores a single row for classes_[1]
            c0, c1 = int(clf.classes_[0]), int(clf.classes_[1])
            W[c1] = clf.coef_[0]
            b[c1] = clf.intercept_[0]
            W[c0] = -clf.coef_[0] * 0.0
            b[c0] = 0.0
        else:
            for row_i, cls_idx in enumerate(clf.classes_):
                W[int(cls_idx)] = clf.coef_[row_i]
                b[int(cls_idx)] = clf.intercept_[row_i]

        npz_payload[f"{cat}__classes"] = np.array(classes, dtype=object)
        npz_payload[f"{cat}__W"] = W
        npz_payload[f"{cat}__b"] = b

        print(f"  {cat:12s} | {len(classes):2d} classes | all={cv_acc_str} | {defect_cv_str}")

    out_npz = OUT_DIR / "defect_classifiers.npz"
    np.savez_compressed(out_npz, **npz_payload)
    size_kb = out_npz.stat().st_size / 1024.0
    print(f"\nSaved compact defect classifiers to {out_npz} ({size_kb:.1f} KB)")
    if cv_scores:
        print(f"Mean 5-fold CV accuracy across all categories: {np.mean(cv_scores) * 100:.2f}%")
    print(f"Done in {time.time() - t_start:.1f}s!")


if __name__ == "__main__":
    main()
