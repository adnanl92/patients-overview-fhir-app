# FHIR Patient Management App — PRD

## Original Problem Statement
Build a Patient Management App that connects to a FHIR R4 server.
- FHIR Server: https://fhir.medblocks.com/fhir/u37ENRuIERlfd8jlH4ZED3gjamc49HhE
- Bearer token auth via backend proxy
- All data read/written to FHIR R4 REST API (no mock data)

## Architecture
- **Frontend**: React + Tailwind CSS + shadcn/ui + Recharts + React Router v7
- **Backend**: FastAPI + httpx (FHIR proxy)
- **FHIR Proxy**: `/api/fhir/{path}` forwards all requests to FHIR server with Authorization header
- **No MongoDB** used for FHIR data (all from FHIR server)

## What's Been Implemented (June 2025)
1. **Backend FHIR Proxy** — GET, POST, PUT `/api/fhir/{path}` with Bearer token
2. **Patients List Page** (`/`) — Table with avatars, name, gender, DOB, action menu, pagination (rows per page), inline search
3. **Search Page** (`/search`) — Dedicated search with debounce, partial match badge, results table
4. **Create Patient Page** (`/create`) — Form with name, gender (toggle buttons), DOB, phone; FHIR R4 POST
5. **Edit Patient Page** (`/patient/:id/edit`) — Pre-filled form with Reset/Update, FHIR R4 PUT
6. **Patient Detail Page** (`/patient/:id`) — Demographics card, vitals summary cards, Chart/Table toggle, line charts (Recharts), conditions table, medications table
7. **Vitals**: Heart rate, Temperature, Respiratory rate, O2 saturation, Height, Weight, BMI, Blood pressure (systolic+diastolic dual lines)
8. **Conditions**: Condition name, code, onset date, clinical status badge
9. **Medications**: Medication name, status badge, authored date
10. **UI Design**: Light theme, blue primary (#2563EB), Manrope/Figtree fonts, sidebar nav, pastel avatar colors

## User Personas
- Healthcare professionals (doctors, nurses, administrators)
- Need to quickly lookup, create, and edit patient records

## Core Requirements (Static)
- FHIR R4 compliant Patient resources
- No local state / mock data
- Secure: Bearer token only on backend (never exposed to browser)
- Pagination: `_count` + `_offset` + `_total=accurate`

## Prioritized Backlog
### P0 (Done)
- [x] Patient list with pagination and search
- [x] Create/Edit patient
- [x] Patient detail page with vitals/conditions/medications
- [x] FHIR proxy backend

### P1 (Next)
- [ ] Custom date picker (replace browser native)
- [ ] Delete patient functionality
- [ ] Better error handling for FHIR OperationOutcome
- [ ] Activity log page

### P2 (Future)
- [ ] Export patient data (PDF/CSV)
- [ ] Bulk patient operations
- [ ] Advanced filtering (gender, DOB range)
- [ ] Vitals trend analysis / alerts

## Next Tasks
1. Replace native date input with shadcn Calendar component
2. Add activity/audit log page
3. Add delete patient with confirmation dialog
