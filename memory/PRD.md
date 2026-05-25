# FHIR Patient Management App — PRD

## Original Problem Statement
Build a Patient Management App that connects to a FHIR R4 server.
- FHIR Server: https://fhir.medblocks.com/fhir/u37ENRuIERlfd8jlH4ZED3gjamc49HhE
- Bearer token auth via backend proxy
- All data read/written to FHIR R4 REST API (no mock data)

## Architecture
- **Frontend**: React + Tailwind CSS + shadcn/ui + Recharts + React Router v7
- **Backend**: FastAPI + httpx (FHIR proxy) + Motor (MongoDB for activity log)
- **FHIR Proxy**: `/api/fhir/{path}` forwards GET/POST/PUT/DELETE to FHIR server with Authorization header
- **Activity Log**: MongoDB collection `activity_log` — POST `/api/activity/log`, GET `/api/activity`

## What's Been Implemented (Feb 2026)

### Session 1 — MVP
1. Backend FHIR Proxy — GET, POST, PUT `/api/fhir/*` with Bearer token
2. Patients List Page (`/`) — Table with avatars, name, gender, DOB, action menu, pagination, inline search
3. Search Page (`/search`) — Dedicated search with debounce, partial match badge
4. Create Patient Page (`/create`) — FHIR R4 POST with name/gender/DOB/phone
5. Edit Patient Page (`/patient/:id/edit`) — Pre-filled form, FHIR R4 PUT
6. Patient Detail Page (`/patient/:id`) — Demographics, vitals summary cards, Chart/Table toggle, conditions, medications

### Session 2 — Enhancements
7. DELETE proxy endpoint — Backend DELETE /api/fhir/{path}
8. Activity Logging — POST `/api/activity/log`, GET `/api/activity` (MongoDB)
9. Delete Patient — AlertDialog confirmation, activity logged
10. Activity Log Page (`/activity`) — Audit trail with action badges
11. Custom DatePicker — shadcn Calendar + Popover, month/year dropdown (1900–today)
12. Vitals Bug Fix — Parser checks ALL coding[] entries; BP code 85354-9 (US Core) supported; O2 sat alt code 2708-6 included

## User Personas
- Healthcare professionals (doctors, nurses, administrators)

## Core Requirements (Static)
- FHIR R4 compliant Patient resources
- No local state / mock data
- Secure: Bearer token only on backend

## Prioritized Backlog
### P1 (Next)
- [ ] Export patient data (PDF/CSV)
- [ ] Better FHIR OperationOutcome error messages UI
- [ ] Temperature unit toggle (Celsius ↔ Fahrenheit)
- [ ] Conditions filter by clinical status

### P2 (Future)
- [ ] Advanced filtering (gender, DOB range)
- [ ] Vitals trend analysis / clinical alerts
- [ ] Bulk patient operations
- [ ] Patient notes / AI summary
