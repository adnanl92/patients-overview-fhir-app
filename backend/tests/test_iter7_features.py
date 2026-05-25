"""Iteration 7 tests: AllergyIntolerance proxy, Patient list _sort=-_lastUpdated, create+delete TEST_ patient."""
import os
import time
import requests
import pytest
from dotenv import load_dotenv

load_dotenv("/app/frontend/.env")
BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")

ETHYL = "a305a3c5-c2f8-e006-d7f5-8e772561fe56"
ELISEO = "2c167999-289d-95fa-5c27-7d8b8d35348c"


# ─── AllergyIntolerance proxy ─────────────────────────────────────────────────
def test_allergies_for_ethyl_returns_medication_aspirin():
    r = requests.get(f"{BASE_URL}/api/fhir/AllergyIntolerance",
                     params={"patient": ETHYL, "_count": 100})
    assert r.status_code == 200
    bundle = r.json()
    assert bundle.get("resourceType") == "Bundle"
    entries = [e.get("resource") for e in (bundle.get("entry") or [])]
    # filter medication category
    drug = [a for a in entries if "medication" in (a.get("category") or [])]
    assert len(drug) >= 1, f"Expected at least 1 drug allergy for Ethyl, got {len(drug)}"
    # Look for Aspirin
    names = []
    for a in drug:
        n = (a.get("code", {}).get("text")
             or (a.get("code", {}).get("coding") or [{}])[0].get("display") or "")
        names.append(n.lower())
    assert any("aspirin" in n for n in names), f"Expected Aspirin in {names}"


def test_allergies_for_eliseo_no_drug_allergy():
    r = requests.get(f"{BASE_URL}/api/fhir/AllergyIntolerance",
                     params={"patient": ELISEO, "_count": 100})
    assert r.status_code == 200
    bundle = r.json()
    entries = [e.get("resource") for e in (bundle.get("entry") or [])]
    drug = [a for a in entries if "medication" in (a.get("category") or [])]
    assert len(drug) == 0, f"Expected 0 drug allergies for Eliseo, got {len(drug)}"


# ─── Patient list sort: newest first ─────────────────────────────────────────
def test_patient_list_sorted_newest_first():
    """Create a TEST_ patient, then verify it's the first in the list."""
    payload = {
        "resourceType": "Patient",
        "name": [{"use": "official", "given": ["TEST_Newest"], "family": "Sortcheck"}],
        "gender": "unknown",
        "birthDate": "2000-01-01",
    }
    create = requests.post(
        f"{BASE_URL}/api/fhir/Patient",
        json=payload,
        headers={"Content-Type": "application/fhir+json"},
    )
    assert create.status_code in (200, 201), f"Create failed: {create.status_code} {create.text[:200]}"
    created = create.json()
    new_id = created.get("id")
    assert new_id

    try:
        # Tiny wait for FHIR server to index
        time.sleep(1)
        r = requests.get(f"{BASE_URL}/api/fhir/Patient",
                         params={"_sort": "-_lastUpdated", "_count": 10})
        assert r.status_code == 200
        bundle = r.json()
        entries = [e.get("resource") for e in (bundle.get("entry") or [])]
        assert entries, "Expected at least one patient entry"
        first_id = entries[0].get("id")
        assert first_id == new_id, f"Expected {new_id} at top, got {first_id}"
    finally:
        # Cleanup
        d = requests.delete(f"{BASE_URL}/api/fhir/Patient/{new_id}")
        assert d.status_code in (200, 204, 404), f"Cleanup delete returned {d.status_code}"


# ─── Regression: existing health and FHIR proxy still works ───────────────────
def test_health():
    r = requests.get(f"{BASE_URL}/api/health")
    assert r.status_code == 200


def test_ethyl_observations_present():
    r = requests.get(f"{BASE_URL}/api/fhir/Observation",
                     params={"subject": f"Patient/{ETHYL}",
                             "code": "8867-4,8310-5,9279-1,59408-5,2708-6,8302-2,29463-7,39156-5,55284-4,85354-9",
                             "_count": 500})
    assert r.status_code == 200
    bundle = r.json()
    entries = bundle.get("entry") or []
    assert len(entries) > 0, "Expected vitals for Ethyl"
