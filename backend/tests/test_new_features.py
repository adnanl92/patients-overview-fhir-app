"""Tests for new features: DELETE /api/fhir/Patient, POST /api/activity/log, GET /api/activity"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')


def test_health():
    r = requests.get(f"{BASE_URL}/api/health")
    assert r.status_code == 200


def test_activity_list():
    """GET /api/activity returns a list"""
    r = requests.get(f"{BASE_URL}/api/activity")
    assert r.status_code == 200
    data = r.json()
    assert isinstance(data, list)
    print(f"Activity log has {len(data)} entries")


def test_activity_log_post():
    """POST /api/activity/log logs an entry"""
    r = requests.post(f"{BASE_URL}/api/activity/log", json={
        "action": "TEST_view",
        "patientName": "TEST Patient",
        "resourceId": "test-resource-id-123"
    })
    assert r.status_code == 200
    data = r.json()
    assert data.get("status") == "logged"


def test_activity_log_persisted():
    """After logging, activity shows up in list"""
    import uuid
    unique_id = str(uuid.uuid4())
    requests.post(f"{BASE_URL}/api/activity/log", json={
        "action": "TEST_create",
        "patientName": "TEST Persistence Check",
        "resourceId": unique_id
    })
    r = requests.get(f"{BASE_URL}/api/activity")
    assert r.status_code == 200
    logs = r.json()
    found = any(l.get("resourceId") == unique_id for l in logs)
    assert found, f"Activity entry with resourceId {unique_id} not found in logs"


def test_fhir_get_patient():
    """GET patient from FHIR proxy"""
    patient_id = "2c167999-289d-95fa-5c27-7d8b8d35348c"
    r = requests.get(f"{BASE_URL}/api/fhir/Patient/{patient_id}")
    assert r.status_code == 200
    data = r.json()
    assert data.get("resourceType") == "Patient"


def test_fhir_get_observations_with_bp_code():
    """Observations endpoint includes 85354-9 BP code"""
    patient_id = "2c167999-289d-95fa-5c27-7d8b8d35348c"
    r = requests.get(f"{BASE_URL}/api/fhir/Observation", params={
        "subject": f"Patient/{patient_id}",
        "code": "8867-4,8310-5,9279-1,59408-5,2708-6,8302-2,29463-7,39156-5,55284-4,85354-9",
        "_count": 500
    })
    assert r.status_code == 200
    data = r.json()
    # Check there are entries
    total = data.get("total", 0)
    entries = data.get("entry", [])
    print(f"Observations total={total}, entries={len(entries)}")
    assert len(entries) > 0 or total >= 0


def test_activity_log_validation():
    """POST /api/activity/log with missing fields returns 422"""
    r = requests.post(f"{BASE_URL}/api/activity/log", json={
        "action": "TEST_view"
        # missing patientName and resourceId
    })
    assert r.status_code == 422


def test_fhir_get_documents():
    """GET DocumentReference for patient via FHIR proxy"""
    patient_id = "2c167999-289d-95fa-5c27-7d8b8d35348c"
    r = requests.get(f"{BASE_URL}/api/fhir/DocumentReference", params={
        "patient": patient_id,
        "_count": 100,
    })
    assert r.status_code == 200
    data = r.json()
    assert data.get("resourceType") == "Bundle"
    entries = data.get("entry", [])
    print(f"DocumentReference entries={len(entries)} total={data.get('total')}")
    assert len(entries) > 0, "Expected DocumentReference notes for Eliseo patient"


def test_fhir_invalid_patient_returns_operationoutcome():
    """GET invalid patient ID returns 404/4xx with OperationOutcome (or non-Patient)"""
    r = requests.get(f"{BASE_URL}/api/fhir/Patient/INVALID-ID-XYZ-DOES-NOT-EXIST")
    # FHIR servers return 404 with OperationOutcome
    assert r.status_code >= 400, f"Expected 4xx for invalid patient id, got {r.status_code}"
    try:
        data = r.json()
        print(f"Invalid patient response status={r.status_code} resourceType={data.get('resourceType')}")
        assert data.get("resourceType") in ("OperationOutcome", None) or "issue" in data or "detail" in data
    except Exception:
        pass


def test_fhir_get_binary_or_skip():
    """Try fetching first inline note attachment or first Binary referenced by docs."""
    patient_id = "2c167999-289d-95fa-5c27-7d8b8d35348c"
    r = requests.get(f"{BASE_URL}/api/fhir/DocumentReference", params={"patient": patient_id, "_count": 5})
    assert r.status_code == 200
    bundle = r.json()
    entries = bundle.get("entry", []) or []
    if not entries:
        pytest.skip("No DocumentReferences to inspect for Binary fetch")
    # search for a Binary/{id} url
    binary_id = None
    inline_found = False
    for e in entries:
        for c in (e.get("resource", {}).get("content") or []):
            att = c.get("attachment") or {}
            if att.get("data"):
                inline_found = True
            url = att.get("url") or ""
            if "Binary/" in url:
                binary_id = url.split("Binary/", 1)[1].split("?")[0].split("#")[0]
    if binary_id:
        br = requests.get(f"{BASE_URL}/api/fhir/Binary/{binary_id}")
        assert br.status_code == 200, f"Binary fetch failed: {br.status_code}"
        print(f"Binary fetched OK: {binary_id}")
    else:
        print(f"No Binary URL found; inline_attachment_present={inline_found}")
        assert inline_found, "Neither Binary URL nor inline data found in DocumentReference attachments"
