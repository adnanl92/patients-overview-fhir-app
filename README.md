# Patients Overview

A patient management dashboard that reads and writes directly to any **FHIR R4 server**, with an optional AI clinical summary powered by Google Gemini.

Built with React + FastAPI + MongoDB.

---

## Features

- **Patient CRUD** — list, search (partial name match), create, edit, delete patients directly against your FHIR server. Newest-created patients appear first (sorted by `_lastUpdated`).
- **Patient detail page**
  - Demographics with avatar and breadcrumb
  - **Vital signs** parsed from LOINC-coded `Observation` resources — Blood Pressure (`85354-9` / `55284-4`), Heart Rate, Temperature, Respiratory Rate, Oxygen Saturation (`2708-6` / `59408-5`), Height, Weight, BMI
  - **Line charts + table view** (Recharts)
  - **Out-of-range alerts** — LOW/HIGH chips and red/amber highlighting on abnormal readings
  - **Temperature unit toggle** (Celsius / Fahrenheit)
- **Tabbed clinical sections**
  - Conditions (filterable by clinical status)
  - Current Medications (filterable by status)
  - Clinical Notes — decodes inline base64 `DocumentReference` attachments and fetches `Binary/{id}` when needed
  - Drug Allergies — `AllergyIntolerance` filtered by `category=medication`
  - AI Clinical Summary — auto-generates on first click
- **AI Clinical Summary** — one-paragraph synopsis of active conditions, medications, latest vitals + trends, and recent note excerpts. Powered by **Google Gemini 2.5 Pro**. Per-patient results are cached in MongoDB and can be regenerated on demand.
- **Export** — CSV download (demographics + vitals + conditions + meds) and structured multi-section PDF (via jsPDF)
- Rich FHIR error rendering — parses `OperationOutcome.issue[]` and renders severity, code, diagnostics, and location
- Clean, empty-state–aware UI built with **shadcn/ui** + Tailwind CSS

---

## Tech Stack

| Layer | Stack |
|-------|-------|
| Frontend | React 19, React Router v7, Tailwind CSS, shadcn/ui, Recharts, jsPDF, lucide-react |
| Backend | FastAPI, httpx (FHIR proxy), Motor (MongoDB async), `google-generativeai` |
| Database | MongoDB (activity log + AI summary cache) |

The backend is a **thin proxy**: it injects your FHIR Bearer token server-side (never exposing it to the browser), avoids CORS issues, and preserves raw query strings so comma-separated FHIR search codes are not double-encoded.

---

## Architecture

```
┌─────────────────┐       ┌──────────────────────┐       ┌────────────────────┐
│   React (3000)  │  ───▶ │   FastAPI (8001)     │  ───▶ │   FHIR R4 Server   │
│                 │       │   /api/fhir/*        │       │   (external EHR)   │
└─────────────────┘       │   /api/ai/*          │       └────────────────────┘
                          │   /api/activity/*    │       ┌────────────────────┐
                          └──────────────────────┘  ───▶ │   Google Gemini    │
                                     │                   └────────────────────┘
                                     ▼
                              ┌────────────┐
                              │  MongoDB   │
                              └────────────┘
```

---

## Prerequisites

- **Node** 18+ and **Yarn**
- **Python** 3.10+
- **MongoDB** (local or remote)
- **FHIR R4 server** — base URL + Bearer token. For testing, [Medblocks](https://medblocks.com/) and [Aidbox](https://www.health-samurai.io/aidbox) both offer free tiers.
- **Google Gemini API key** (optional — required only for the AI summary tab). Free tier is generous: https://aistudio.google.com/apikey

---

## Setup

### 1. Clone

```bash
git clone https://github.com/<your-username>/<your-repo>.git
cd <your-repo>
```

### 2. Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate       # Windows: .venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env             # then edit .env (see below)

uvicorn server:app --host 0.0.0.0 --port 8001 --reload
```

### 3. Frontend

Open a new terminal:

```bash
cd frontend
yarn install

cp .env.example .env             # then edit .env (see below)

yarn start
```

Open http://localhost:3000

---

## Environment Variables

Everything the app needs at runtime lives in two `.env` files.
**Both files are gitignored** — you must copy them from `.env.example` on every fresh clone.

### `backend/.env`

| Variable | Required | Description |
|----------|----------|-------------|
| `MONGO_URL` | Yes | MongoDB connection string, e.g. `mongodb://localhost:27017` |
| `DB_NAME` | Yes | MongoDB database name, e.g. `patients_overview` |
| `CORS_ORIGINS` | Yes | Comma-separated allowed origins for the API, or `*` for open access |
| `FHIR_BASE_URL` | Yes | Base URL of your FHIR R4 server, **no trailing slash**. e.g. `https://your-server.example.com/fhir/tenant-id` |
| `FHIR_TOKEN` | Yes | Bearer token used to authenticate against the FHIR server |
| `GEMINI_API_KEY` | Optional | Google Gemini API key. If empty, the AI summary endpoint returns HTTP 503 gracefully. |

### `frontend/.env`

| Variable | Required | Description |
|----------|----------|-------------|
| `REACT_APP_BACKEND_URL` | Yes | URL of the FastAPI backend. Locally: `http://localhost:8001`. In production: your deployed backend URL. |

---

## API Endpoints (Backend)

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/health` | Liveness check |
| ANY | `/api/fhir/{path:path}` | Transparent FHIR proxy (GET/POST/PUT/DELETE) — the backend injects the Bearer token |
| POST | `/api/activity/log` | Record a patient CRUD event (`action`, `patientName`, `resourceId`) |
| GET | `/api/activity` | Read the last 200 activity log entries |
| POST | `/api/ai/patient-summary` | Generate (or return cached) one-paragraph AI clinical summary. Body: `{ patientId, context, forceRefresh? }` |

---

## Tests

```bash
cd backend
pip install pytest
pytest tests/
```

The suite includes coverage for the FHIR proxy, activity log, AI summary caching + validation, and the new features from each iteration.

---

## Security Checklist — before making this repo public

This project ships with sensible defaults, but there are a few things every operator should verify before pushing to a public GitHub repository:

- [ ] **Rotate your FHIR Bearer token.** If you followed the setup and used a real token in `backend/.env` at any point, treat that token as compromised. Rotate it at your FHIR server before making the repo public — even though `.env` is gitignored, tokens can accidentally leak through logs, screenshots, or previous commits.
- [ ] **Verify `.env` files are not tracked.**
  ```bash
  git ls-files | grep -E '\.env(\.|$)' | grep -v '\.env\.example$'
  ```
  This should print nothing. If it does, remove the file:
  ```bash
  git rm --cached backend/.env frontend/.env
  git commit -m "Untrack .env files"
  ```
- [ ] **Check git history for accidentally committed secrets.**
  ```bash
  git log --all --full-history -- backend/.env frontend/.env
  ```
  If any commit is listed, you'll need to purge history with [`git filter-repo`](https://github.com/newren/git-filter-repo):
  ```bash
  pip install git-filter-repo
  git filter-repo --path backend/.env --invert-paths
  git filter-repo --path frontend/.env --invert-paths
  ```
  Then force-push to overwrite the remote.
- [ ] **Scan for accidentally hardcoded secrets** with a tool like [`gitleaks`](https://github.com/gitleaks/gitleaks):
  ```bash
  brew install gitleaks   # macOS
  gitleaks detect --source . --verbose
  ```
- [ ] **Restrict `CORS_ORIGINS`** in production. `*` is fine for local dev, but for a public deployment set it to your specific frontend origin(s), comma-separated.
- [ ] **Do not deploy the backend proxy publicly without authentication.** As shipped, anyone who can reach the backend can proxy calls to your FHIR server using your token. Suitable deployment options:
  - Keep the backend private (VPN, internal network, or behind a reverse proxy that enforces auth)
  - Or add an auth layer (e.g. JWT, session cookies, OAuth) to the FastAPI routes before deploying publicly
- [ ] **MongoDB security.** In production, set a strong password on your MongoDB instance and use a `mongodb+srv://user:pass@…` connection string in `MONGO_URL`. Never expose MongoDB to the open internet.
- [ ] **`.gitignore` includes**: `backend/.env`, `frontend/.env`, `node_modules/`, `__pycache__/`, and local dev artifacts. Verify by inspecting `.gitignore` at the repo root.
- [ ] **PHI handling.** This app displays real patient data if you connect it to a live FHIR server. Follow your local regulations (HIPAA in the US, GDPR in the EU, etc.) before running against production EHR data. The demo/test FHIR endpoints listed above use synthetic patient data.
- [ ] **AI summaries leave your infrastructure.** When enabled, patient context (conditions, medications, vitals, note excerpts) is sent to Google's Gemini API. Review your privacy and compliance posture before enabling `GEMINI_API_KEY` on real patient data.

---

## Deploying

The frontend is a plain create-react-app (via craco) — build with `yarn build` and serve the `frontend/build` directory from any static host (Vercel, Netlify, S3+CloudFront, nginx).

The backend is a standard FastAPI app — run with `uvicorn server:app --host 0.0.0.0 --port 8001` on any Python host (Railway, Fly.io, Render, ECS). Set the environment variables above in your hosting platform's dashboard, **not** in a committed file.

---

## License

MIT
