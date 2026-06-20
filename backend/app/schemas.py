"""Pydantic request/response schemas."""
from __future__ import annotations

from pydantic import BaseModel, Field


class InspectionCreate(BaseModel):
    customer_id: str
    assigned_to: str | None = "Unassigned"
    status: str | None = "scheduled"
    scheduled_for: str | None = None
    notes: str | None = ""
    gps_lat: float | None = None
    gps_lon: float | None = None
    photos: list[str] | None = None


class InspectionUpdate(BaseModel):
    status: str | None = Field(
        default=None,
        description="pending | assigned | scheduled | in_progress | inspected | completed",
    )
    notes: str | None = None
    outcome: str | None = Field(
        default=None,
        description="confirmed | cleared | confirmed_fraud | false_positive",
    )
    assigned_to: str | None = None
    scheduled_for: str | None = None
    photos: list[str] | None = None


class FeedbackIn(BaseModel):
    customer_id: str
    confirmed_theft: bool


class ReportCreate(BaseModel):
    reporter: str | None = "Anonymous citizen"
    type: str | None = "other"
    description: str | None = ""
    customer_id: str | None = None
    district: str | None = None
    lat: float | None = None
    lon: float | None = None
    media: list[str] | None = None


class ReportUpdate(BaseModel):
    status: str | None = None
    assigned_to: str | None = None


class AssistantIn(BaseModel):
    message: str
    customer_id: str | None = None
    lang: str | None = "en"


class SignupIn(BaseModel):
    name: str
    email: str
    password: str
    role: str = "citizen"


class LoginIn(BaseModel):
    email: str
    password: str
