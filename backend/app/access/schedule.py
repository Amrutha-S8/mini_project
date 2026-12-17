"""Allowed days and hours (members and guests). Pure function; local time of this computer."""

from __future__ import annotations

from datetime import datetime


def within_schedule(schedule: dict | None, when: datetime) -> bool:
    """schedule: {"days": [0..6, Monday=0], "start": "HH:MM", "end": "HH:MM"}; None means always."""
    if not schedule:
        return True
    days = schedule.get("days")
    start, end = schedule.get("start"), schedule.get("end")
    if not start or not end:
        return days is None or when.weekday() in days
    minutes = when.hour * 60 + when.minute
    s = int(start[:2]) * 60 + int(start[3:5])
    e = int(end[:2]) * 60 + int(end[3:5])
    if s <= e:
        return s <= minutes < e and (days is None or when.weekday() in days)
    # overnight window (e.g. Friday 22:00-02:00): the early-morning part belongs to the day the window started
    if minutes >= s:
        return days is None or when.weekday() in days
    return minutes < e and (days is None or (when.weekday() - 1) % 7 in days)
