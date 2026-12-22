"""Train the consumer-segmentation K-Means model end to end (final K=5 settings).

One command: ``python -m ps2.segmentation.train``
Paths come from config.py/.env (FEATURES_DIR, MODELS_DIR, REPORTS_DIR).
"""
from __future__ import annotations

import json
import time
import tracemalloc
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from scipy.optimize import linear_sum_assignment
from sklearn.cluster import KMeans
from sklearn.mixture import GaussianMixture
from sklearn.metrics import adjusted_rand_score, davies_bouldin_score, silhouette_score
from sklearn.preprocessing import StandardScaler

from common.safe import safe_print
from config import (
    CONSUMER_METER_COLUMN,
    CONSUMER_TARIFF_COLUMN,
    FEATURES_DIR,
    MODELS_DIR,
    PREPARED_DIR,
    REPORTS_DIR,
    SEG_FIXED_K,
    SEG_KMEANS_N_INIT,
    SEG_K_MAX,
    SEG_K_MIN,
    SEG_MIN_GROUP_PCT,
    SEG_STABILITY_MIN,
    SEG_SWEEP_MAX,
    SEG_SWEEP_MIN,
    SEG_TARIFF_DOMINANT_SHARE,
    TRAIN_END_EXCLUSIVE,
    TRAIN_START,
)
from ps2.segmentation import features as segfeat
from ps2.segmentation.analytics import group_stats, run_analytics
from ps2.segmentation.recommendations import build_recommendations

ALL_FEATURES = [
    "mean_kwh", "p95_kwh", "peak_to_avg", "evening_share",
    "morning_share", "night_day_ratio", "weekend_ratio", "zero_share",
]
LOG_FEATURES = ["mean_kwh", "p95_kwh", "peak_to_avg", "night_day_ratio", "weekend_ratio"]
NAMES_PATH = Path(__file__).resolve().parent / "segment_names.json"
CONSUMER_DETAILS = str(PREPARED_DIR / "consumer_details.parquet").replace("\\", "/")


def _matrix(df: pd.DataFrame) -> pd.DataFrame:
    return df[ALL_FEATURES].astype(float).copy()


def _log_transform(M: pd.DataFrame) -> pd.DataFrame:
    for c in LOG_FEATURES:
        M[c] = np.log1p(M[c].clip(lower=0))
    return M


def fit_scaler(train_df: pd.DataFrame) -> StandardScaler:
    return StandardScaler().fit(_log_transform(_matrix(train_df)))


def scale(df: pd.DataFrame, scaler: StandardScaler) -> np.ndarray:
    return scaler.transform(_log_transform(_matrix(df)))


def _month_names() -> list[str]:
    return [n for n, _, _ in segfeat.month_periods()]


def _pair_shares(model, monthly):
    keys = list(monthly)
    shares = []
    for a, b in zip(keys, keys[1:]):
        da, db = monthly[a], monthly[b]
        la = model.predict(da["X"])
        lb = model.predict(db["X"])
        m = pd.DataFrame({"m": da["ids"], "la": la}).merge(
            pd.DataFrame({"m": db["ids"], "lb": lb}), on="m")
        shares.append(float((m["la"] == m["lb"]).mean()))
    return shares


def _group_stability(model, monthly, profile) -> pd.DataFrame:
    per_group = {int(g): [] for g in profile["group"]}
    keys = list(monthly)
    for a, b in zip(keys, keys[1:]):
        da, db = monthly[a], monthly[b]
        la = model.predict(da["X"]); lb = model.predict(db["X"])
        m = pd.DataFrame({"m": da["ids"], "la": la}).merge(
            pd.DataFrame({"m": db["ids"], "lb": lb}), on="m")
        for g in per_group:
            mask = m["la"] == g
            if mask.sum() == 0:
                continue
            per_group[g].append(float((m.loc[mask, "lb"] == g).mean()))
    rows = []
    nmap = dict(zip(profile["group"], profile["n_members"]))
    for g, vals in per_group.items():
        rows.append({"group": g, "n_members": int(nmap.get(g, 0)),
                     "stability_avg": float(np.mean(vals)) if vals else float("nan"),
                     "stability_min": float(np.min(vals)) if vals else float("nan")})
    return pd.DataFrame(rows).sort_values("group")


def _profile(train_df: pd.DataFrame, labels: np.ndarray) -> pd.DataFrame:
    d = train_df.copy()
    d["group"] = labels
    counts = d.groupby("group").size().rename("n_members")
    means = d.groupby("group")[ALL_FEATURES].mean()
    pct = 100.0 * counts / counts.sum()
    out = means.join(counts).join(pct.rename("pct_members"))
    out["pct_members"] = out["pct_members"].round(2)
    return out.reset_index().sort_values("group")


def _group_medians(train_df: pd.DataFrame, labels: np.ndarray) -> pd.DataFrame:
    d = train_df.copy()
    d["group"] = labels
    return d.groupby("group")[ALL_FEATURES].median().sort_index()


# ---------------------------------------------------------------- names by profile
def load_name_profiles(path: Path = NAMES_PATH) -> list[dict] | None:
    """Load saved name profiles. Returns list of {name, signature, n_members}
    or None when the file is missing or uses the legacy flat format."""
    if not path.exists():
        return None
    data = json.loads(path.read_text(encoding="utf-8"))
    groups = data.get("groups") if isinstance(data, dict) else None
    if not groups:
        return None
    out = []
    for g in groups:
        sig = g.get("signature") or {}
        if not all(f in sig for f in ALL_FEATURES):
            return None
        out.append({"name": g["name"], "signature": {f: float(sig[f]) for f in ALL_FEATURES},
                    "n_members": int(g.get("n_members", 0))})
    return out


def _signature_matrix(medians: pd.DataFrame, scaler: StandardScaler) -> np.ndarray:
    """Median feature rows -> same log1p + scaling used for clustering."""
    M = _log_transform(medians[ALL_FEATURES].astype(float).copy())
    return scaler.transform(M.to_numpy())


def match_names_to_profiles(medians: pd.DataFrame, saved_profiles: list[dict],
                            scaler: StandardScaler) -> dict[int, str]:
    """Match each new group (row of ``medians``, indexed by group id) to the
    nearest saved profile by Euclidean distance in scaled feature space.

    1-to-1 assignment (linear_sum_assignment) when counts match; otherwise a
    greedy nearest-neighbour pass so every group still gets a name.
    """
    new_ids = [int(i) for i in medians.index]
    X_new = _signature_matrix(medians, scaler)
    saved_df = pd.DataFrame([p["signature"] for p in saved_profiles])[ALL_FEATURES]
    X_save = _signature_matrix(saved_df, scaler)
    D = np.sqrt(((X_new[:, None, :] - X_save[None, :, :]) ** 2).sum(axis=2))
    assign: dict[int, int] = {}
    if len(new_ids) == len(saved_profiles):
        rows, cols = linear_sum_assignment(D)
        assign = {new_ids[r]: int(c) for r, c in zip(rows, cols)}
    else:
        pairs = sorted(((D[i, j], i, j) for i in range(len(new_ids))
                        for j in range(len(saved_profiles))))
        used_i: set[int] = set()
        used_j: set[int] = set()
        for _, i, j in pairs:
            if i in used_i or j in used_j:
                continue
            assign[new_ids[i]] = int(j)
            used_i.add(i)
            used_j.add(j)
            if len(assign) == len(new_ids):
                break
    return {gid: saved_profiles[j]["name"] for gid, j in assign.items()}


def write_name_profiles(names_map: dict[int, str], medians: pd.DataFrame,
                        profile: pd.DataFrame, path: Path = NAMES_PATH) -> None:
    nmap = dict(zip(profile["group"].astype(int), profile["n_members"].astype(int)))
    groups = []
    for gid in sorted(int(g) for g in medians.index):
        sig = medians.loc[gid, ALL_FEATURES].astype(float)
        groups.append({
            "name": names_map[gid],
            "signature": {f: round(float(sig[f]), 6) for f in ALL_FEATURES},
            "n_members": int(nmap.get(gid, 0)),
        })
    payload = {
        "version": 1,
        "k": len(groups),
        "note": ("Names are matched to groups by profile signature (feature "
                 "medians in scaled space), not by cluster number."),
        "groups": groups,
    }
    path.write_text(json.dumps(payload, indent=2), encoding="utf-8")


def propose_names(profile: pd.DataFrame, train_df: pd.DataFrame) -> dict[int, str]:
    """Fallback naming when no saved profiles exist (first ever run)."""
    med = float(train_df["mean_kwh"].median())
    names = {}
    for _, r in profile.iterrows():
        g = int(r["group"])
        mk, pk, es, ns, zs = (float(r["mean_kwh"]), float(r["peak_to_avg"]),
                              float(r["evening_share"]), float(r["night_day_ratio"]),
                              float(r["zero_share"]))
        if zs > 0.5 and mk < 0.5 * med:
            name = "Possibly inactive or faulty meters"
        elif mk > 2 * med and pk < 1.6:
            name = "Heavy steady users"
        elif mk > 2 * med:
            name = "Heavy users"
        elif mk < 0.5 * med:
            name = "Light users"
        elif ns > 1.15:
            name = "Night-heavy users"
        elif es > 0.34:
            name = "Evening-peak users"
        elif float(r["morning_share"]) > 0.30:
            name = "Morning users"
        elif float(r["weekend_ratio"]) > 1.15:
            name = "Weekend users"
        else:
            name = "Steady daytime users"
        names[g] = name
    return names


# ---------------------------------------------------------------- K selection
def _tariff_map() -> pd.DataFrame:
    df = pd.read_parquet(CONSUMER_DETAILS,
                         columns=[CONSUMER_METER_COLUMN, CONSUMER_TARIFF_COLUMN])
    return (df.rename(columns={CONSUMER_METER_COLUMN: "METER_CODE",
                               CONSUMER_TARIFF_COLUMN: "tariff"})
              .dropna(subset=["METER_CODE", "tariff"])
              .drop_duplicates("METER_CODE"))


def _group_tariff_detail(labels: np.ndarray, ids: np.ndarray,
                         tmap: pd.DataFrame) -> list[dict]:
    """Per-group size share and dominant-tariff share (matched members)."""
    df = (pd.DataFrame({"m": ids, "g": labels})
          .merge(tmap, left_on="m", right_on="METER_CODE", how="left"))
    n_tot = len(df)
    rows = []
    for g, sub in df.groupby("g"):
        vc = sub["tariff"].value_counts()
        n_matched = int(sub["tariff"].notna().sum())
        dom_share = float(vc.iloc[0] / n_matched) if n_matched else 0.0
        rows.append({
            "group": int(g),
            "n_members": int(len(sub)),
            "pct_members": round(100.0 * len(sub) / n_tot, 2),
            "n_tariff_matched": n_matched,
            "dominant_tariff_share": round(dom_share, 4),
            "dominant_tariff": str(vc.index[0]) if n_matched else None,
        })
    return rows


def _group_passes(detail_row: dict) -> tuple[bool, str]:
    if detail_row["pct_members"] >= SEG_MIN_GROUP_PCT:
        return True, "size"
    if (detail_row["n_tariff_matched"] > 0
            and detail_row["dominant_tariff_share"] >= SEG_TARIFF_DOMINANT_SHARE):
        return True, "tariff"
    return False, "none"


def evaluate_sweep_row(K: int, model, Xtr, labels, monthly, ids_tr, ids_v,
                       Xv, tmap) -> dict:
    counts = np.bincount(labels, minlength=K)
    pair = _pair_shares(model, monthly)
    lv = model.predict(Xv)
    mm = pd.DataFrame({"m": ids_tr, "l": labels}).merge(
        pd.DataFrame({"m": ids_v, "l": lv}), on="m")
    tv = float((mm["l_x"] == mm["l_y"]).mean())
    gdetail = _group_tariff_detail(labels, ids_tr, tmap)
    passes = [_group_passes(r) for r in gdetail]
    all_pass = all(p for p, _ in passes)
    return {
        "K": K,
        "silhouette": float(silhouette_score(Xtr, labels)),
        "davies_bouldin": float(davies_bouldin_score(Xtr, labels)),
        "smallest_pct": float(100 * counts.min() / len(labels)),
        "stability": float(np.mean(pair)),
        "stability_low": float(np.min(pair)),
        "train_val": tv,
        "all_groups_pass": bool(all_pass),
        "groups": [{**r, "pass_via": via} for r, (p, via) in zip(gdetail, passes)],
    }


def select_k(sweep: list[dict], fixed_k: int = SEG_FIXED_K) -> dict:
    """Return {"k": int, "rule_pick": int|None, "fixed": bool, "relaxed": bool}.

    Rule: among K in [SEG_K_MIN, SEG_K_MAX] with stability >= SEG_STABILITY_MIN
    and every group either >= SEG_MIN_GROUP_PCT of meters or >=
    SEG_TARIFF_DOMINANT_SHARE one tariff, pick the best silhouette
    (ties -> smaller K). ``fixed_k`` > 0 overrides the choice but the rule's
    pick is still reported.
    """
    def _cand(rows):
        return [r for r in rows
                if SEG_K_MIN <= r["K"] <= SEG_K_MAX
                and r["stability"] >= SEG_STABILITY_MIN
                and r["all_groups_pass"]]

    cand = _cand(sweep)
    rule_pick = (min(cand, key=lambda r: (-r["silhouette"], r["K"]))["K"]
                 if cand else None)
    if not cand:
        relaxed = [r for r in sweep
                   if SEG_K_MIN <= r["K"] <= SEG_K_MAX
                   and r["stability"] >= SEG_STABILITY_MIN]
        rule_pick = (max(relaxed, key=lambda r: r["silhouette"])["K"]
                     if relaxed else None)
    if fixed_k:
        return {"k": int(fixed_k), "rule_pick": rule_pick, "fixed": True,
                "relaxed": rule_pick is None}
    return {"k": int(rule_pick) if rule_pick else int(SEG_K_MIN),
            "rule_pick": rule_pick, "fixed": False,
            "relaxed": rule_pick is None}


def ensure_features() -> None:
    needed = ["train", "val"] + _month_names()
    missing = [n for n in needed if not segfeat.feature_path(n).exists()]
    if missing:
        print(f"Building missing feature sets: {len(missing)}")
        segfeat.build_all()


def main() -> None:
    t0 = time.perf_counter()
    tracemalloc.start()
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    ensure_features()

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
    Xv = scale(val_df, scaler)
    ids_v = val_df["METER_CODE"].to_numpy()
    tmap = _tariff_map()

    p995 = float(train_df["mean_kwh"].quantile(0.995))
    n_out = int((train_df["mean_kwh"] > p995).sum())
    print(f"Extreme high-usage members (mean_kwh > p99.5): {n_out} "
          f"(kept; model may isolate them)")

    # K sweep 2..8 (metrics only; the chosen model is refit below).
    sweep = []
    models = {}
    for K in range(SEG_SWEEP_MIN, SEG_SWEEP_MAX + 1):
        km = KMeans(n_clusters=K, n_init=SEG_KMEANS_N_INIT,
                    random_state=42).fit(Xtr)
        models[K] = km
        sweep.append(evaluate_sweep_row(K, km, Xtr, km.labels_, monthly,
                                        ids_tr, ids_v, Xv, tmap))
        r = sweep[-1]
        print(f"K={K}: silhouette={r['silhouette']:.4f} "
              f"DB={r['davies_bouldin']:.4f} smallest={r['smallest_pct']:.1f}% "
              f"stability={r['stability']:.3f} train_val={r['train_val']:.3f} "
              f"all_groups_pass={r['all_groups_pass']}")

    sweep_df = pd.DataFrame([{k: v for k, v in r.items() if k != "groups"}
                             for r in sweep])
    safe_print(sweep_df.rename(columns={"K": "k"}))

    choice = select_k(sweep, fixed_k=SEG_FIXED_K)
    K = int(choice["k"])
    print(f"K selection: rule_pick={choice['rule_pick']} fixed_k={SEG_FIXED_K} "
          f"-> using K={K} (fixed={choice['fixed']}, relaxed={choice['relaxed']})")
    if choice["rule_pick"] is not None and choice["rule_pick"] != K:
        print(f"NOTE: the selection rule would pick K={choice['rule_pick']}; "
              f"SEG_FIXED_K={SEG_FIXED_K} overrides it for reproducibility.")

    model = models[K]
    labels = model.labels_.astype(int)

    gm = GaussianMixture(n_components=K, covariance_type="diag",
                         random_state=42, n_init=3).fit(Xtr)
    ari = float(adjusted_rand_score(labels, gm.predict(Xtr)))
    print(f"Alternative check (Gaussian Mixture, diag): adjusted Rand index vs K-Means = {ari:.3f}")

    profile = _profile(train_df, labels)
    medians = _group_medians(train_df, labels)

    # Names: match each new group to the nearest saved profile (by signature),
    # so a rerun that permutes cluster ids keeps the same names.
    saved = load_name_profiles()
    if saved:
        names_map = match_names_to_profiles(medians, saved, scaler)
        name_source = "matched_saved_profiles"
        fallback = propose_names(profile, train_df)
        for gid in range(int(labels.max()) + 1):
            names_map.setdefault(gid, fallback.get(gid, f"Group {gid}"))
    else:
        names_map = propose_names(profile, train_df)
        name_source = "proposed_fallback"
    for gid in sorted(names_map):
        row = profile[profile["group"] == gid].iloc[0]
        print(f"  group {gid} '{names_map[gid]}': n={int(row['n_members'])} "
              f"mean_kwh={row['mean_kwh']:.3f} evening_share={row['evening_share']:.2f} "
              f"zero_share={row['zero_share']:.2f} peak_to_avg={row['peak_to_avg']:.2f}")
    print(f"Name source: {name_source}")
    safe_print(profile)
    write_name_profiles(names_map, medians, profile)

    bundle = {
        "scaler": scaler, "model": model, "feature_list": ALL_FEATURES,
        "log_features": LOG_FEATURES, "k": K,
        "name_mapping": {int(k): v for k, v in names_map.items()},
        "trained_on": f"{TRAIN_START}..{TRAIN_END_EXCLUSIVE}",
    }
    joblib.dump(bundle, MODELS_DIR / "segmentation.joblib")
    seg_df = pd.DataFrame({
        "METER_CODE": ids_tr,
        "segment_id": labels,
        "segment_name": [names_map[int(x)] for x in labels],
    })
    seg_df.to_parquet(FEATURES_DIR / "segments_train.parquet", index=False)

    pair = _pair_shares(model, monthly)
    gstab = _group_stability(model, monthly, profile)
    chosen_row = next(r for r in sweep if r["K"] == K)
    tv_share = float(chosen_row["train_val"])
    print(f"Stability: train->validation same-group share = {tv_share:.3f}; "
          f"month-to-month avg = {np.mean(pair):.3f}, lowest = {np.min(pair):.3f}")
    print("Stability by group (aggregates only):")
    safe_print(gstab)

    analytics = run_analytics({int(k): v for k, v in names_map.items()})
    stats = group_stats()
    recs = build_recommendations(profile, {int(k): v for k, v in names_map.items()})

    elapsed = time.perf_counter() - t0
    _, peak = tracemalloc.get_traced_memory()
    tracemalloc.stop()

    results = {
        "n_members": int(len(train_df)),
        "chosen_k": K,
        "k_selection": {
            "rule": ("Among K in [SEG_K_MIN,SEG_K_MAX] with stability>="
                     "SEG_STABILITY_MIN and every group >=SEG_MIN_GROUP_PCT of "
                     "meters OR >=SEG_TARIFF_DOMINANT_SHARE one tariff, pick the "
                     "best silhouette (ties -> smaller K)."),
            "rule_pick": choice["rule_pick"],
            "fixed_k_used": SEG_FIXED_K,
            "fixed_override": bool(choice["fixed"]),
            "relaxed": bool(choice["relaxed"]),
        },
        "silhouette": float(chosen_row["silhouette"]),
        "davies_bouldin": float(chosen_row["davies_bouldin"]),
        "sweep": sweep,
        "group_sizes": profile[["group", "n_members", "pct_members"]].to_dict("records"),
        "group_names": {str(k): v for k, v in names_map.items()},
        "name_source": name_source,
        "profile": profile.to_dict("records"),
        "median_profile": stats,
        "stability": {
            "train_to_validation": tv_share,
            "month_to_month_avg": float(np.mean(pair)),
            "month_to_month_low": float(np.min(pair)),
            "by_group": gstab.to_dict("records"),
        },
        "alternative_ari": ari,
        "analytics": analytics,
        "recommendations": recs.to_dict("records"),
        "processing_time_sec": round(elapsed, 2),
        "peak_memory_mb_python_heap": round(peak / 1e6, 1),
    }
    (REPORTS_DIR / "segmentation_results.json").write_text(
        json.dumps(results, indent=2, default=str), encoding="utf-8")

    print(f"\nDONE in {elapsed:.1f}s (python-heap peak ~{peak/1e6:.0f} MB). "
          f"Results -> {REPORTS_DIR / 'segmentation_results.json'}")
    print(f"Main evening-peak driver: {analytics.get('main_peak_driver')}")


if __name__ == "__main__":
    main()
