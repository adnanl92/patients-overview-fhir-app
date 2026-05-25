# FHIR Patient Management App — PRD

## Original Problem Statement
Build a Patient Management App that connects to a FHIR R4 server.
- FHIR Server: https://fhir.medblocks.com/fhir/u37ENRuIERlfd8jlH4ZED3gjamc49HhE
- Bearer token auth via backend proxy
- All data read/written to FHIR R4 REST API (no mock data)

## Architecture
- **Frontend**: React + Tailwind CSS + shadcn/ui + Recharts + React Router v7
- **Backend**: FastAPI + httpx (FHIR proxy) + Motor (MongoDB for activity log)
- **FHIR Proxy**: `/api/fhir/*` — GET uses raw query string (no double-encoding), POST/PUT/DELETE with Bearer token
- **Activity Log**: MongoDB collection → POST `/api/activity/log`, GET `/api/activity`

## What's Been Implemented (Feb 2026)

### Session 1 — MVP
- FHIR proxy backend (GET/POST/PUT)
- Patients list, Search, Create, Edit pages
- Patient Detail: demographics, vitals charts/table toggle, conditions, medications

### Session 2 — P1 Features
- DELETE proxy + delete patient with AlertDialog confirmation
- Activity log page (MongoDB audit trail)
- Custom DatePicker (shadcn Calendar + Popover with year/month dropdowns)
- Blood pressure fix: supports code `85354-9` (US Core)
- O2 sat fix: checks ALL `code.coding[]` entries, not just `coding[0]`

### Session 3 — P1/P2 Features
- **Temperature unit toggle** (°C ↔ °F) — converts from FHIR "Cel" to display
- **Export CSV** — patient demographics + latest vitals + conditions + medications
- **Print/PDF** — `window.print()` with print CSS (hides sidebar, clean layout)
- **Conditions filter** — dynamic dropdown by clinical status (active/inactive/resolved/etc.)
- Removed "FHIR Synced" badge from patient detail page
- Removed "Supports partial match" badge from search page
- Fixed GET proxy to pass raw query string (avoids `%2C` double-encoding for comma-separated codes)

### Session 4 — Verification (Feb 2026)
- E2E testing agent verified all Session 3 features: backend 7/7 + frontend 11/11 PASS
- Pytest suite added: `/app/backend/tests/test_new_features.py`

### Session 5 — P1 Features (Feb 2026)
- **FhirErrorBanner** component — parses FHIR OperationOutcome (severity / code / diagnostics / location) with severity-styled chips
- **Medications filter by status** — mirrors Conditions filter
- **Clinical Notes** via DocumentReference — per-note "View note" button opens Dialog with decoded base64 text content (also fetches `Binary/{id}` if URL ref)
- **Tabbed clinical layout** — single tab bar under Vital signs with Conditions / Current Medications / Clinical Notes (with count badges)

### Session 6 — AI Clinical Summary (Feb 2026)
- New endpoint `POST /api/ai/patient-summary` using **Gemini 3 Pro** (`gemini-3.1-pro-preview`) via Emergent Universal LLM key
- Caches per-patient summaries in `db.ai_summary_cache`; `forceRefresh: true` regenerates
- Frontend `AISummaryCard` at top of patient detail page — on-demand "Generate summary" / "Regenerate" buttons
- Context includes: demographics, active + other conditions, medications, latest vitals + computed trends (increasing/decreasing/stable), and first 1-2 clinical note excerpts (1200 char each)
- Backend tests: `/app/backend/tests/test_ai_summary.py` (4/4 PASS)

### Session 7 — UX Polish + Drug Allergy + PDF (Feb 2026)
- **Vitals out-of-range alerts** — `VITAL_RANGES` + `checkVitalRange()`; VitalSummaryCard shows LOW/HIGH chips and red/amber styling for BP/HR/Temp/O2/RR/BMI
- **jsPDF Download PDF export** — replaces `window.print()` with structured multi-section PDF (Demographics → Vitals w/ flags → Conditions → Meds → Drug allergies)
- **AI Summary moved to a tab** — clicking "Generate AI Summary" tab auto-generates on first visit via `autoGenerate` prop
- **Drug Allergy tab** — pulls `AllergyIntolerance?patient=…` and filters by `category=medication`; table with criticality/reactions/status/recorded
- **Tab tooltips** — shadcn Tooltip on every clinical tab ("Click to see patient's X")
- **Patients list sorted newest-first** — `_sort=-_lastUpdated` injected into `listPatients` defaults
- **Sidebar cleanup** — removed Activity nav item; brand renamed "FHIR App Challenge" → "Patients Overview"
- Backend tests: `/app/backend/tests/test_iter7_features.py` (5/5 PASS). Total backend 19/19, frontend 24/24.

## Prioritized Backlog
### P1 (Next)
- [ ] Refactor `PatientDetailPage.js` (now 1112 lines) — extract VitalSummaryCard, VitalChart, VitalsTable, buildCSV, jsPDF builder into separate files under `/components/patient-detail/`

### P2 (Future)
- [ ] Advanced patient filtering (gender, DOB range)
- [ ] Bulk patient export
- [ ] Auto-load cached AI summary on patient page mount (without clicking tab)
- [ ] AbortController for in-flight AI requests on unmount
- [ ] "Explain this vital" — per-vital AI explainer button next to abnormal readings
