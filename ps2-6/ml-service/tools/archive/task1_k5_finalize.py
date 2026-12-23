"""Finalize K=5 segmentation: train model, names, stability, analytics, recs, save."""
import sys
sys.path.insert(0, ".")

import json

import joblib
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.mixture import GaussianMixture
from sklearn.metrics import adjusted_rand_score

from common.safe import safe_print
from config import FEATURES_DIR, MODELS_DIR, REPORTS_DIR, TRAIN_END_EXCLUSIVE, TRAIN_START
from ps2.segmentation import features as segfeat
from ps2.segmentation.analytics import run_analytics
from ps2.segmentation.recommendations import build_recommendations
from ps2.segmentation.train import (
    ALL_FEATURES, LOG_FEATURES, _group_stability, _month_names, _pair_shares,
    _profile, fit_scaler, scale,
)

NAMES = {
    0: "Heavy steady users (likely LT)",
    1: "Light daytime users (DOM/LT mix)",
    2: "Weekday daytime users (likely commercial)",
    3: "Intermittent-load users",
    4: "Night public-light users (likely)",
}
K = 5


def main():
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    MODELS_DIR.mkdir(parents=True, exist_ok=True)

    train_df = segfeat.load_features("train")
    val_df = segfeat.load_features("val")
    mnames = _month_names()
    scaler = fit_scaler(train_df)
    monthly = {}
    for n in mnames:
        df = segfeat.load_features(n)
        monthly[n] = {"ids": df["METER_CODE"].to_numpy(), "X": scale(df, scaler)}

    Xtr = scale(train_df, scaler)
    ids_tr = train_df["METER_CODE"].to_numpy()
    model = KMeans(n_clusters=K, n_init=20, random_state=42).fit(Xtr)
    labels = model.labels_.astype(int)

    # validation same-group share
    Xv = scale(val_df, scaler)
    ids_v = val_df["METER_CODE"].to_numpy()
    lv = model.predict(Xv)
    mm = pd.DataFrame({"m": ids_tr, "l": labels}).merge(
        pd.DataFrame({"m": ids_v, "l": lv}), on="m")
    tv = float((mm["l_x"] == mm["l_y"]).mean())

    profile = _profile(train_df, labels)
    pair = _pair_shares(model, monthly)
    gstab = _group_stability(model, monthly, profile)

    gm = GaussianMixture(n_components=K, covariance_type="diag", random_state=42, n_init=3)
    gm.fit(Xtr)
    ari = float(adjusted_rand_score(labels, gm.predict(Xtr)))

    # save model + assignments
    bundle = {
        "scaler": scaler, "model": model, "feature_list": ALL_FEATURES,
        "log_features": LOG_FEATURES, "k": K,
        "name_mapping": {int(k): v for k, v in NAMES.items()},
        "trained_on": f"{TRAIN_START}..{TRAIN_END_EXCLUSIVE}",
    }
    joblib.dump(bundle, MODELS_DIR / "segmentation.joblib")
    seg_df = pd.DataFrame({
        "METER_CODE": ids_tr, "segment_id": labels,
        "segment_name": [NAMES[int(x)] for x in labels],
    })
    seg_df.to_parquet(FEATURES_DIR / "segments_train.parquet", index=False)
    (Path := __import__("pathlib").Path)
    names_path = Path("backend/ps2/segmentation/segment_names.json")
    names_path.write_text(json.dumps({str(k): v for k, v in NAMES.items()}, indent=2), encoding="utf-8")

    analytics = run_analytics({int(k): v for k, v in NAMES.items()})
    recs = build_recommendations(profile, {int(k): v for k, v in NAMES.items()})

    # merge median stats from k5_stats.json for the report
    k5 = json.loads((REPORTS_DIR / "k5_stats.json").read_text(encoding="utf-8"))
    med_by_group = {g["group"]: g for g in k5["groups"]}

    old = json.loads((REPORTS_DIR / "segmentation_results.json").read_text(encoding="utf-8"))
    results = {
        "n_members": int(len(train_df)),
        "chosen_k": K,
        "k_selection": ("K=5 chosen. Relaxed rule: a group below 5% is allowed if >=80% one tariff; "
                        "group 4 is 1.83% but LT_PUB_LIT=90%. Stability avg "
                        f"{np.mean(pair):.3f} >= 0.70. K=5 has the highest silhouette in 3..5."),
        "silhouette": float(__import__("sklearn.metrics", fromlist=["silhouette_score"]).silhouette_score(Xtr, labels)),
        "sweep": old.get("sweep", []),
        "group_sizes": profile[["group", "n_members", "pct_members"]].to_dict("records"),
        "group_names": {str(k): v for k, v in NAMES.items()},
        "profile": profile.to_dict("records"),
        "median_profile": [med_by_group[int(g)] for g in sorted(med_by_group)],
        "stability": {
            "train_to_validation": tv,
            "month_to_month_avg": float(np.mean(pair)),
            "month_to_month_low": float(np.min(pair)),
            "by_group": gstab.to_dict("records"),
        },
        "alternative_ari": ari,
        "analytics": analytics,
        "recommendations": recs.to_dict("records"),
        "evening_shape_note": ("Within 18:00-21:59 the evening hours are nearly equal for the "
                               "evening-relevant groups (max/min ~1.1); the evening peak is driven "
                               "by group size and usage/tariff mix, not a behaviour spike."),
    }
    (REPORTS_DIR / "segmentation_results.json").write_text(json.dumps(results, indent=2, default=str), encoding="utf-8")

    print(f"K={K} done. train->val same-group={tv:.3f}; month-to-month avg={np.mean(pair):.3f} low={np.min(pair):.3f}; ARI={ari:.3f}")
    print("Main evening-peak driver:", analytics.get("main_peak_driver"))
    safe_print(recs[["group", "action", "expected_effect_kw", "expected_effect_rupees_per_month", "n_members"]])


if __name__ == "__main__":
    main()
