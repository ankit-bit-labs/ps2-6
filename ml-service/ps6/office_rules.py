"""Office routing: an exact function of complaint type, not a model.
Billing Matters and Meter Reading -> Billing Group; Meter Management ->
Meter Management Group; all others -> Section Office."""
from __future__ import annotations

import numpy as np
import pandas as pd

from config import C_OFFICE, C_TYPE
from ps6.labels import COMPLAINT_TYPES

TYPE_TO_OFFICE = {
    "Billing Matters": "Billing Group",
    "Meter Reading": "Billing Group",
    "Meter Management": "Meter Management Group",
}
OFFICES = ["Section Office", "Meter Management Group", "Billing Group"]


def office_for_type(types) -> pd.Series:
    """Map complaint type(s) to the resolving office. Accepts a Series or
    array-like of type strings; returns a Series of office names."""
    s = pd.Series(types)
    return s.map(lambda t: TYPE_TO_OFFICE.get(t, "Section Office"))


def office_for_subtype(subtypes, subtype_to_type: dict) -> pd.Series:
    """Map sub-types to office via the sub-type -> type -> office chain."""
    types = pd.Series(subtypes).map(lambda s: subtype_to_type.get(s))
    return office_for_type(types)


def verify_office_mapping(df: pd.DataFrame, types=None) -> dict:
    """Check that office is an exact function of type on labelled rows.
    Returns aggregate stats only (counts/shares, no rows)."""
    if types is None:
        types = df[C_TYPE]
    pred_office = office_for_type(types)
    actual = df[C_OFFICE].astype(str)
    ok = (pred_office.to_numpy() == actual.to_numpy())
    # also report any type->office pairs that violate the rule
    pairs = (pd.DataFrame({"t": types.astype(str), "o": actual})
             .drop_duplicates())
    violations = pairs[~pairs.apply(
        lambda r: TYPE_TO_OFFICE.get(r["t"], "Section Office") == r["o"], axis=1)]
    return {
        "n": int(len(df)),
        "share_exact": float(np.mean(ok)),
        "n_mismatch": int((~ok).sum()),
        "n_violating_pairs": int(len(violations)),
    }


def office_macro_f1(y_true_office, pred_office) -> float:
    """Macro-F1 over the 3 offices (sklearn, no extra deps beyond sklearn)."""
    from sklearn.metrics import f1_score
    return float(f1_score(np.asarray(y_true_office), np.asarray(pred_office),
                          labels=OFFICES, average="macro", zero_division=0))
