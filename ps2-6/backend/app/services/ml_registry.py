"""ML model registry — loads ps6 models once at app startup.

Models live in MODEL_DIR (default ml-service/models_ps6_final). If the
directory or required artifacts are missing, endpoints return 503 with a
clear message — never silent fake predictions.
"""
from __future__ import annotations

import os
from pathlib import Path


class ModelUnavailable(RuntimeError):
    pass


class MLRegistry:
    def __init__(self, model_dir: str | Path):
        self.model_dir = Path(model_dir)
        self._loaded = False
        self.arts = None
        self.hist = None

    @property
    def available(self) -> bool:
        return self.model_dir.is_dir() and any(self.model_dir.iterdir())

    _REQUIRED = ("ps6_type_model.joblib", "ps6_resolution_time.joblib",
                 "ps6_impact.joblib")

    def load(self) -> None:
        if self._loaded:
            return
        missing = [a for a in self._REQUIRED
                   if not (self.model_dir / a).exists()]
        if missing:
            raise ModelUnavailable(
                f"ML models not found in {self.model_dir} "
                f"(missing: {', '.join(missing)}). "
                "Set MODEL_DIR to the directory containing the trained "
                "ps6_*.joblib artifacts, or run tools/smoke_test_local.py "
                "on a machine that has them."
            )
        # Lazy heavy imports so unit tests don't need lightgbm/sklearn.
        from ps6.predict import load_all
        from ps6_demo import build_synthetic_history

        self.arts = load_all(self.model_dir)
        self.hist = build_synthetic_history()
        self._loaded = True

    def predict_complaint(self, vals: dict) -> dict:
        """Run ps6 type/office/priority/hours prediction. Runs in threadpool.

        vals keys (ps6_demo.features_for_row): complaint_date, complaint_time,
        source, circle_name, division_name, sub_division_name, section_name,
        segment_rural_urban, category.
        """
        self.load()
        import pandas as pd
        from ps6.critical_rules import triage
        from ps6.predict import predict_all
        from ps6_demo import features_for_row

        feat = features_for_row(vals, self.hist)
        out = predict_all(feat, self.arts)
        def first(x):
            try:
                return x.iloc[0] if hasattr(x, "iloc") else x[0]
            except Exception:
                return x

        ctype = first(out.get("pred_type"))
        office = first(out.get("pred_office"))
        hours = first(out.get("pred_hours"))
        conf = first(out.get("type_confidence"))
        raw_score = float(first(out.get("priority_score")) or 0.0)
        triaged = triage(
            raw_score,
            consumer_ref=str(vals.get("consumer_ref") or ""),
            complaint_words=str(vals.get("complaint_words") or ""),
        )
        override = triaged.get("critical")
        is_critical = override is not None or bool(vals.get("fallen_live_wire", False))
        return {
            "predicted_type": str(ctype) if ctype is not None else None,
            "predicted_office": str(office) if office is not None else None,
            "confidence": float(conf) if conf is not None else None,
            "predicted_hours": float(hours) if hours is not None else None,
            "priority_score": float(triaged["priority_score"]),
            "critical_facility": is_critical,
            "priority_hint": "red" if is_critical else None,
            "model_version": os.environ.get("MODEL_VERSION", "ps6-default"),
        }
