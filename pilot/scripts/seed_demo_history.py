"""Seed local pilot history with synthetic demo records (no real data).

Usage (backend must be running):
  py -3 pilot/scripts/seed_demo_history.py

The records are written only to the local pilot database through the public API.
No audio, personal data, or government credentials are used. Re-running is
idempotent because fixed synthetic draft IDs are used.
"""
from __future__ import annotations

import json
import os
import urllib.request

BASE = os.getenv("PILOT_API_BASE", "http://127.0.0.1:8010/api").rstrip("/")


def post(path: str, payload: dict) -> dict:
    req = urllib.request.Request(
        BASE + path,
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=10) as res:
        return json.load(res)


def get(path: str) -> dict:
    with urllib.request.urlopen(BASE + path, timeout=10) as res:
        return json.load(res)


def make_report(date: str, children: int, activities: list[str], confirmed: bool) -> dict:
    return {
        "schema_version": "pilot-0.1",
        "report_kind": "sample_report",
        "status_label": "EXPERIMENTAL SAMPLE REPORT - PILOT_UNVERIFIED, NOT_OFFICIAL, NOT SUBMITTED",
        "experimental": True,
        "not_official": True,
        "not_submitted": True,
        "pilot_unverified": True,
        "worker": {"worker_code": "SYN-PILOT-W001", "centre_code": "SYN-PILOT-C001"},
        "report_date": date,
        "fields": {"children_present": children, "activity_type": activities},
        "transcript_ref": None,
        "confirmation": {
            "confirmed_by": "SYN-PILOT-W001",
            "confirmed_at": date + "T09:00:00Z",
            "explicit_confirmation": confirmed,
        },
        "status": "confirmed_sample" if confirmed else "draft",
    }


RECORDS = [
    ("demo-syn-20261128", "2026-11-28", 22, ["health_check"], True, None),
    ("demo-syn-20261129", "2026-11-29", 18, ["nutrition", "pre_school"], True, None),
    ("demo-syn-20261130-a", "2026-11-30", 20, ["health_check", "nutrition"], True, None),
    ("demo-syn-20261130-b", "2026-11-30", 15, ["weighing"], False, None),
    ("demo-syn-20261130-c", "2026-11-30", 24, ["pre_school"], False, "corrected"),
]


def main() -> None:
    for draft_id, date, children, activities, confirmed, hint in RECORDS:
        meta = {
            "sample": True,
            "report_date": date,
            "worker_code": "SYN-PILOT-W001",
            "centre_code": "SYN-PILOT-C001",
            "saved_from": "demo_seed",
        }
        if hint:
            meta["status"] = hint
        payload = {
            "draft_id": draft_id,
            "transcript": f"ఈ రోజు {children} మంది పిల్లలు వచ్చారు. synthetic demo record.",
            "original_transcript": "synthetic demo record",
            "answers": {"report_date": date, "children_present": children, "activity_type": activities},
            "corrections": {},
            "report": make_report(date, children, activities, confirmed),
            "meta": meta,
        }
        saved = post("/drafts", payload)
        print(f"CREATED {saved.get('draft_id')} status={saved.get('status')}")

    history = get("/drafts/history")
    print("COUNTS", json.dumps(history.get("counts"), ensure_ascii=False))
    for group in history.get("daily", []):
        print(
            "DAY", group.get("date"),
            "total=", group.get("total"),
            "completed=", group.get("completed"),
            "drafts=", group.get("drafts"),
            "corrected=", group.get("corrected"),
        )


if __name__ == "__main__":
    main()
