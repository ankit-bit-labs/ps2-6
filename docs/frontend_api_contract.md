# Frontend API contract (demo)

Base URL: `http://127.0.0.1:8000` — start with
`C:\Hackathon\venv\Scripts\python.exe -m uvicorn api:app --port 8000`
(or `python api.py`). Models load lazily on first request.

## GET /health
`{"status": "ok"}`

## POST /complaints  (complaint-create route)

Request JSON:

```json
{
  "complaint_date": "2026-03-15",
  "complaint_time": "10:30",
  "source": "Call Centre",
  "circle_name": "C1",
  "division_name": "D1",
  "sub_division_name": "SD1",
  "section_name": "SEC3",
  "segment_rural_urban": "URBAN",
  "category": "DOM_OTH",
  "consumer_ref": "CITYGENHOS",
  "complaint_words": "hospital ICU patients",
  "fallen_live_wire": false
}
```

- The 9 intake fields map to the trained models. `consumer_ref`,
  `complaint_words` and `fallen_live_wire` are RULE-based inputs only —
  they are never fed to the ML models.
- `consumer_ref` is looked up in the demo consumer registry
  (`backend/ps6/critical_rules.py::DEMO_CONSUMERS`).

Response JSON (all fields always present):

| field | meaning |
|---|---|
| `pred_complaint_type` | ML type (7 classes) |
| `pred_office` | RULE: type→office map |
| `pred_resolution_hours` | ML estimate (hours) |
| `predicted_impact` | ML: same-section complaints next 120 min |
| `p_emergency`, `p_supply_issues` | ML class probabilities |
| `model_priority_score` | ML formula score (70/20/10) |
| `priority_score` | final score after critical rule (100 if critical) |
| `tier` | `"Critical"` or `"Standard"` |
| `is_critical_facility` | true when registry/keyword rule fired |
| `critical_reason` | e.g. `"critical consumer (hospital)"` or `"keyword 'icu'"`; null otherwise |
| `target_hours` | critical target from config (ASSUMED, default 2 h); otherwise the model hour estimate |
| `emergency_flag` | true for critical / live-wire / P(Emergency)≥0.5 |
| `safety_lane` | true for critical facilities |
| `notify` | officer notification text when critical, else null |
| `escalated_to_person` | true for critical or fallen-live-wire |
| `escalation_reason` | why it escalated, else null |
| `model_estimate` | `{priority_score, resolution_hours, used_for_target}` — the raw ML numbers, kept separate from the critical target |

Demo consumer registry (demo data only): `CITYGENHOS` hospital,
`DISTWATER` water pumping, `FIRESTN01` fire station (critical);
`SHOPMART7` shop (not critical).
