"""Tests for new AI clinical summary feature."""
import os
import time
import uuid
import requests
import pytest
from pymongo import MongoClient
from dotenv import load_dotenv
from pathlib import Path

load_dotenv(Path(__file__).resolve().parents[1] / ".env")
load_dotenv(Path(__file__).resolve().parents[2] / "frontend" / ".env")

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
assert BASE_URL, "REACT_APP_BACKEND_URL must be set"
PATIENT_ID = "2c167999-289d-95fa-5c27-7d8b8d35348c"

SAMPLE_CTX = {
    "patient": {"name": "TEST Patient", "gender": "Male", "birthDate": "1970-01-01", "phone": ""},
    "activeConditions": [{"name": "Hypertension", "code": "59621000", "onset": "2015-01-02"}],
    "otherConditions": [],
    "medications": [{"name": "Lisinopril 10 MG", "status": "active", "authoredOn": "2020-05-12"}],
    "vitals": {
        "Heart Rate": {"latest": {"value": 78, "unit": "/min", "date": "2024-01-02"}, "trend": "stable", "points": 5},
        "Blood Pressure": {"latest": {"systolic": 132, "diastolic": 86, "unit": "mmHg", "date": "2024-01-02"}, "trend": "decreasing", "points": 5},
    },
    "recentNoteExcerpts": [{"title": "Progress Note", "date": "2024-01-02", "excerpt": "Patient reports feeling well, BP improving."}],
}


@pytest.fixture(scope="module")
def mongo_db():
    mongo_url = os.environ.get("MONGO_URL")
    db_name = os.environ.get("DB_NAME")
    if not mongo_url or not db_name:
        pytest.skip("MONGO_URL/DB_NAME not configured")
    client = MongoClient(mongo_url)
    yield client[db_name]
    client.close()


def _cleanup(db, pid):
    db.ai_summary_cache.delete_many({"patientId": pid})


def test_ai_summary_first_call_not_cached(mongo_db):
    """First call should return cached=false and a non-empty summary."""
    pid = f"TEST_{uuid.uuid4().hex[:8]}"
    _cleanup(mongo_db, pid)
    try:
        r = requests.post(
            f"{BASE_URL}/api/ai/patient-summary",
            json={"patientId": pid, "context": SAMPLE_CTX, "forceRefresh": False},
            timeout=90,
        )
        assert r.status_code == 200, f"status={r.status_code} body={r.text[:300]}"
        data = r.json()
        assert "summary" in data and isinstance(data["summary"], str)
        assert len(data["summary"]) > 50, f"Summary too short: {data['summary']!r}"
        assert data["cached"] is False
        assert "generatedAt" in data and data["generatedAt"]
        # verify persisted
        doc = mongo_db.ai_summary_cache.find_one({"patientId": pid})
        assert doc is not None
        assert doc["summary"] == data["summary"]
    finally:
        _cleanup(mongo_db, pid)


def test_ai_summary_second_call_returns_cached(mongo_db):
    """Second call with no forceRefresh should return cached=true (same generatedAt)."""
    pid = f"TEST_{uuid.uuid4().hex[:8]}"
    _cleanup(mongo_db, pid)
    try:
        r1 = requests.post(
            f"{BASE_URL}/api/ai/patient-summary",
            json={"patientId": pid, "context": SAMPLE_CTX, "forceRefresh": False},
            timeout=90,
        )
        assert r1.status_code == 200
        first = r1.json()

        r2 = requests.post(
            f"{BASE_URL}/api/ai/patient-summary",
            json={"patientId": pid, "context": SAMPLE_CTX, "forceRefresh": False},
            timeout=30,
        )
        assert r2.status_code == 200
        second = r2.json()
        assert second["cached"] is True
        assert second["summary"] == first["summary"]
        assert second["generatedAt"] == first["generatedAt"]
    finally:
        _cleanup(mongo_db, pid)


def test_ai_summary_force_refresh(mongo_db):
    """forceRefresh=true must bypass cache and produce a new generatedAt."""
    pid = f"TEST_{uuid.uuid4().hex[:8]}"
    _cleanup(mongo_db, pid)
    try:
        r1 = requests.post(
            f"{BASE_URL}/api/ai/patient-summary",
            json={"patientId": pid, "context": SAMPLE_CTX, "forceRefresh": False},
            timeout=90,
        )
        assert r1.status_code == 200
        first = r1.json()
        time.sleep(1.1)
        r2 = requests.post(
            f"{BASE_URL}/api/ai/patient-summary",
            json={"patientId": pid, "context": SAMPLE_CTX, "forceRefresh": True},
            timeout=90,
        )
        assert r2.status_code == 200
        second = r2.json()
        assert second["cached"] is False
        assert second["generatedAt"] != first["generatedAt"]
    finally:
        _cleanup(mongo_db, pid)


def test_ai_summary_validation_422():
    """Missing patientId must yield 422."""
    r = requests.post(f"{BASE_URL}/api/ai/patient-summary", json={"context": {}})
    assert r.status_code == 422
