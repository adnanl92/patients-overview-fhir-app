# Patients Overview — FHIR R4 Clinical Dashboard

A modern patient management dashboard that reads and writes directly to any **FHIR R4 server**.
Built with React + FastAPI + MongoDB, and augmented with an AI clinical summary powered by Google Gemini.

## Features

- **Patient CRUD** — list, search (partial name match), create, edit, delete patients directly against a FHIR server
- **Patient detail page** with:
  - Demographics, avatar, breadcrumb
  - **Vital signs** — 8 vitals (BP, HR, Temp, RR, O2, Height, Weight, BMI) parsed from LOINC-coded `Observation` resources
  - **Line charts + table view** via Recharts
  - **Out-of-range alerts** — LOW/HIGH chips + red/amber styling on abnormal readings
  - **Temperature unit toggle** C to F
- **Conditions**, **Current Medications**, **Clinical Notes** (DocumentReference), and **Drug Allergies** (AllergyIntolerance, category=medication) as tabbed sections with filters and tooltips
- **AI Clinical Summary** — one-paragraph clinical synopsis of the patient's conditions, meds, vital trends, and recent notes, powered by **Google Gemini 2.5 Pro** (cached per patient in MongoDB)
- **Export** — CSV download + structured PDF (via jsPDF)
- Clean, empty-state respectful UI built with **shadcn/ui** + Tailwind CSS

## Tech Stack

- **Frontend** — React 19, React Router v7, Tailwind CSS, shadcn/ui, Recharts, jsPDF, lucide-react
- **Backend** — FastAPI, httpx (FHIR proxy), Motor (MongoDB async), google-generativeai
- **Database** — MongoDB (activity log + AI summary cache)

## Architecture

```
React (3000)  --->  FastAPI (8001)  --->  FHIR R4 Server (external EHR)
                    /api/fhir/*      --->  Google Gemini
                    /api/ai/*
                    /api/activity/*
                        |
                        v
                    MongoDB
```

The FastAPI backend is a **proxy** — it injects the Bearer token, avoids CORS issues, and preserves raw query strings so comma-separated FHIR search codes are not double-encoded.

## Setup

### Prerequisites

- Node 18+ and Yarn
- Python 3.10+
- MongoDB (local or remote)
- A FHIR R4 server URL + Bearer token
- (Optional, for AI Summary) A free Google Gemini API key from https://aistudio.google.com/apikey

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

cp .env.example .env
# Edit .env — set FHIR_BASE_URL, FHIR_TOKEN, GEMINI_API_KEY

uvicorn server:app --host 0.0.0.0 --port 8001 --reload
```

### Frontend

```bash
cd frontend
yarn install

cp .env.example .env
# Edit .env — set REACT_APP_BACKEND_URL (default http://localhost:8001)

yarn start
```

Open http://localhost:3000

## Environment Variables

### `backend/.env`

| Var | Description |
|-----|-------------|
| `MONGO_URL` | MongoDB connection string |
| `DB_NAME` | MongoDB database name |
| `CORS_ORIGINS` | Comma-separated allowed origins (or `*`) |
| `FHIR_BASE_URL` | Base URL of your FHIR R4 server (no trailing slash) |
| `FHIR_TOKEN` | Bearer token for the FHIR server |
| `GEMINI_API_KEY` | Google Gemini API key (optional — required only for AI summary) |

### `frontend/.env`

| Var | Description |
|-----|-------------|
| `REACT_APP_BACKEND_URL` | URL of the FastAPI backend (e.g. `http://localhost:8001`) |

## API Endpoints

- `GET /api/health` — liveness check
- `ANY /api/fhir/{path:path}` — proxy to `{FHIR_BASE_URL}/{path}` (GET/POST/PUT/DELETE)
- `POST /api/activity/log` — record a patient CRUD event
- `GET /api/activity` — read the last 200 activity log entries
- `POST /api/ai/patient-summary` — generate (or return cached) AI clinical summary

## Tests

```bash
cd backend
pytest tests/
```

## License

MIT
