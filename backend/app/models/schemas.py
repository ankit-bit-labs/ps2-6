"""Pydantic request/response models."""
from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


class ErrorBody(BaseModel):
    code: str
    message: str


class MeOut(BaseModel):
    id: str
    email: str = ""
    role: str
    full_name: str = ""
    employee_id: str | None = None
    consumer_alias: str | None = None
    division_id: str | None = None
    language: str = "en"
    active: bool = True
    phone: str | None = None
    meter_approved: bool = True
    registration_status: str = "approved"


class UsagePoint(BaseModel):
    interval_end: str | None = None
    bucket: str | None = None
    kwh: float


class ConsumerSummary(BaseModel):
    consumer_alias: str
    latest_reading_at: str | None = None
    units_today: float = 0.0
    units_cycle: float = 0.0
    estimated_bill: dict[str, Any] = {}


class TicketIn(BaseModel):
    description: str = Field(min_length=3, max_length=4000)
    complaint_type: str | None = Field(default=None, max_length=80)
    category: str | None = Field(default=None, max_length=80)
    channel: str = Field(default="web", max_length=40)
    subject: str | None = Field(default=None, max_length=300)
    meter_alias: str | None = Field(default=None, max_length=40)
    # optional complaint-context fields used by the ML models
    complaint_date: str | None = None
    complaint_time: str | None = None
    source: str | None = None
    circle_name: str | None = None
    division_name: str | None = None
    sub_division_name: str | None = None
    section_name: str | None = None
    segment_rural_urban: str | None = None
    fallen_live_wire: bool = False
    complaint_words: str | None = Field(default=None, max_length=2000)


class TicketOut(BaseModel):
    id: str
    ticket_no: str
    consumer_id: str | None = None
    meter_alias: str | None = None
    channel: str
    subject: str = ""
    description: str
    complaint_type: str | None = None
    predicted_type: str | None = None
    confidence: float | None = None
    priority: str
    office: str | None = None
    predicted_hours: float | None = None
    critical_facility: bool = False
    status: str
    assigned_worker_id: str | None = None
    # display-friendly enrichments (resolved from profiles)
    consumer_alias: str | None = None
    assigned_worker: str | None = None
    consumer_confirmed: bool = False
    worker_confirmed: bool = False
    model_version: str | None = None
    officer_override: bool = False
    sla_due_at: str | None = None
    created_at: str | None = None
    assigned_at: str | None = None
    solved_at: str | None = None


class TicketActionIn(BaseModel):
    worker_id: str | None = None
    note: str | None = Field(default=None, max_length=2000)
    # officer override payload
    predicted_type: str | None = Field(default=None, max_length=80)
    office: str | None = Field(default=None, max_length=120)
    priority: Literal["red", "yellow", "green"] | None = None


class NotificationOut(BaseModel):
    id: str
    user_id: str
    title: str
    body: str = ""
    ticket_id: str | None = None
    read: bool = False
    created_at: str | None = None


class DashboardAuthority(BaseModel):
    total: int
    by_status: dict[str, int]
    by_priority: dict[str, int]
    resolved_both_confirmed: int
    avg_resolution_hours: float | None = None
    sla_breaches: int = 0


class QueueItem(BaseModel):
    ticket_no: str
    priority: str
    predicted_hours: float | None = None
    office: str | None = None
    status: str
    rank_score: float | None = None


class SegmentOut(BaseModel):
    meter_alias: str
    segment_id: str | None = None
    segment_name: str | None = None
    recommendation: str | None = None


class AnomalyOut(BaseModel):
    meter_alias: str
    day: str | None = None
    score: float
    flag: bool = False
    reasons: list[str] = []


class MeterRegisterIn(BaseModel):
    meter_alias: str = Field(min_length=2, max_length=32)
    division_id: str = Field(default="DIV-BBSR-N", max_length=40)
    tariff: str = Field(default="domestic", max_length=40)
    category: str = Field(default="DOM_OTH", max_length=40)
    contract_load_kw: float = Field(default=5.0, gt=0, le=5000)


class MeterDecisionIn(BaseModel):
    note: str | None = Field(default=None, max_length=500)


class SupportRequestIn(BaseModel):
    category: str = Field(default="general", max_length=60)
    subject: str = Field(min_length=3, max_length=200)
    message: str = Field(min_length=3, max_length=4000)


class SupportRequestOut(BaseModel):
    id: str
    user_id: str
    category: str
    subject: str
    message: str
    status: str = "open"
    response: str | None = None
    created_at: str | None = None


class DepartmentReportIn(BaseModel):
    ticket_id: str | None = None
    report_type: str = Field(default="field_update", max_length=60)
    title: str = Field(min_length=3, max_length=200)
    body: str = Field(min_length=3, max_length=4000)


class DepartmentReportOut(BaseModel):
    id: str
    worker_id: str
    ticket_id: str | None = None
    report_type: str
    title: str
    body: str
    division_id: str | None = None
    status: str = "submitted"
    created_at: str | None = None


class AdminUserCreateIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=200)
    role: Literal["consumer", "grievance", "fieldworker", "authority", "analyst"]
    division_id: str | None = Field(default=None, max_length=40)
    phone: str | None = Field(default=None, max_length=30)
    meter_approved: bool = True
    generate_readings: bool = True


class AdminUserUpdateIn(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    role: Literal["consumer", "grievance", "fieldworker", "authority", "analyst"] | None = None
    division_id: str | None = Field(default=None, max_length=40)
    phone: str | None = Field(default=None, max_length=30)
    active: bool | None = None


class AdminUserOut(BaseModel):
    id: str
    email: str = ""
    role: str
    full_name: str = ""
    employee_id: str | None = None
    consumer_alias: str | None = None
    division_id: str | None = None
    phone: str | None = None
    active: bool = True
    created_at: str | None = None
    temp_password: str | None = None
