"""Request bodies (work with Pydantic v1 and v2)."""

from __future__ import annotations

from typing import List, Literal, Optional

from pydantic import BaseModel, Field, StrictInt


class Schedule(BaseModel):
    days: Optional[List[int]] = Field(None, description="Allowed weekdays, Monday=0 ... Sunday=6")
    start: Optional[str] = Field(None, description="HH:MM local time")
    end: Optional[str] = Field(None, description="HH:MM local time")


class MemberCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    relation: str = Field("family", max_length=40)
    schedule: Optional[Schedule] = None


class MemberUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=80)
    relation: Optional[str] = Field(None, max_length=40)
    active: Optional[bool] = None
    schedule: Optional[Schedule] = None


class HoldResolve(BaseModel):
    action: Literal["ALLOW", "DENY"]
    note: Optional[str] = Field(None, max_length=200)


class ApprovalAction(BaseModel):
    action: Literal["approve", "reject"]


class LockRequest(BaseModel):
    reason: Optional[str] = Field(None, max_length=200)


class AccessSettingsUpdate(BaseModel):
    face_access_enabled: Optional[bool] = None
    manual_override_enabled: Optional[bool] = None
    auto_relock_enabled: Optional[bool] = None
    relock_seconds: Optional[float] = Field(None, ge=3, le=300)


class AlertPrefsUpdate(BaseModel):
    alerts_enabled: Optional[bool] = None
    method: Optional[Literal["sms", "none", "email", "both"]] = None  # SMS backup on ("sms") or off ("none"); "email" / "both" are old values
    whatsapp: Optional[bool] = None
    notify_repeated_failures: Optional[bool] = None
    notify_unknown_person: Optional[bool] = None
    notify_hold: Optional[bool] = None
    notify_manual_override: Optional[bool] = None
    notify_guests: Optional[bool] = None
    notify_access_granted: Optional[bool] = None
    notify_access_denied: Optional[bool] = None
    notify_tampering: Optional[bool] = None
    notify_system: Optional[bool] = None
    security_alert_level: Optional[Literal["off", "high", "medium"]] = None
    cooldown_seconds: Optional[float] = Field(None, ge=30, le=3600)


class CameraPrefsUpdate(BaseModel):
    frame_rate: Optional[StrictInt] = None  # range 1..10 checked by the store


class ManualUnlock(BaseModel):
    note: str = Field(..., min_length=3, max_length=200, description="Why the homeowner is unlocking (stored in the audit log)")


class TestNotification(BaseModel):
    message: Optional[str] = Field(None, max_length=300)
