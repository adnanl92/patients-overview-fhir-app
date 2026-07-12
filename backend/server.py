from fastapi import FastAPI, APIRouter, Request, Response, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel
from typing import Any, Optional
import os
import logging
import httpx
import uuid
from datetime import datetime, timezone
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

FHIR_BASE_URL = os.environ['FHIR_BASE_URL'].rstrip('/')
FHIR_TOKEN = os.environ['FHIR_TOKEN']
GEMINI_API_KEY = os.environ.get('GEMINI_API_KEY', '')

app = FastAPI()
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


def get_fhir_headers():
    return {
        "Authorization": f"Bearer {FHIR_TOKEN}",
        "Accept": "application/fhir+json",
    }


async def save_activity(action: str, patient_name: str, resource_id: str):
    try:
        await db.activity_log.insert_one({
            "id": str(uuid.uuid4()),
            "action": action,
            "resourceType": "Patient",
            "resourceId": resource_id,
            "patientName": patient_name,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        })
    except Exception as e:
        logger.warning(f"Activity log write failed: {e}")


# ── FHIR Proxy ────────────────────────────────────────────────────────────────

@api_router.get("/health")
async def health():
    return {"status": "ok"}


@api_router.get("/fhir/{path:path}")
async def fhir_proxy_get(path: str, request: Request):
    # Use raw query string to avoid double URL-encoding (commas in code=x,y,z)
    raw_qs = str(request.url.query)
    fhir_url = f"{FHIR_BASE_URL}/{path}"
    if raw_qs:
        fhir_url = f"{fhir_url}?{raw_qs}"
    logger.info(f"FHIR GET {fhir_url}")
    async with httpx.AsyncClient(timeout=30.0) as c:
        resp = await c.get(fhir_url, headers=get_fhir_headers())
    return Response(
        content=resp.content,
        status_code=resp.status_code,
        media_type=resp.headers.get("content-type", "application/fhir+json"),
    )


@api_router.post("/fhir/{path:path}")
async def fhir_proxy_post(path: str, request: Request):
    body = await request.body()
    url = f"{FHIR_BASE_URL}/{path}"
    headers = {**get_fhir_headers(), "Content-Type": "application/fhir+json"}
    logger.info(f"FHIR POST {url}")
    async with httpx.AsyncClient(timeout=30.0) as c:
        resp = await c.post(url, content=body, headers=headers)
    return Response(
        content=resp.content,
        status_code=resp.status_code,
        media_type=resp.headers.get("content-type", "application/fhir+json"),
    )


@api_router.put("/fhir/{path:path}")
async def fhir_proxy_put(path: str, request: Request):
    body = await request.body()
    url = f"{FHIR_BASE_URL}/{path}"
    headers = {**get_fhir_headers(), "Content-Type": "application/fhir+json"}
    logger.info(f"FHIR PUT {url}")
    async with httpx.AsyncClient(timeout=30.0) as c:
        resp = await c.put(url, content=body, headers=headers)
    return Response(
        content=resp.content,
        status_code=resp.status_code,
        media_type=resp.headers.get("content-type", "application/fhir+json"),
    )


@api_router.delete("/fhir/{path:path}")
async def fhir_proxy_delete(path: str, request: Request):
    url = f"{FHIR_BASE_URL}/{path}"
    logger.info(f"FHIR DELETE {url}")
    async with httpx.AsyncClient(timeout=30.0) as c:
        resp = await c.delete(url, headers=get_fhir_headers())
    if resp.status_code == 204:
        return Response(status_code=204)
    return Response(
        content=resp.content,
        status_code=resp.status_code,
        media_type=resp.headers.get("content-type", "application/fhir+json"),
    )


# ── Activity Log ──────────────────────────────────────────────────────────────

class ActivityLogRequest(BaseModel):
    action: str
    patientName: str
    resourceId: str


@api_router.post("/activity/log")
async def log_activity(body: ActivityLogRequest):
    await save_activity(body.action, body.patientName, body.resourceId)
    return {"status": "logged"}


@api_router.get("/activity")
async def get_activity():
    logs = await db.activity_log.find(
        {}, {"_id": 0}
    ).sort("timestamp", -1).to_list(200)
    return logs


# ── AI Clinical Summary ───────────────────────────────────────────────────────

class AiSummaryRequest(BaseModel):
    patientId: str
    context: dict[str, Any]
    forceRefresh: Optional[bool] = False


SUMMARY_SYSTEM_PROMPT = (
    "You are an experienced clinician writing a concise one-paragraph clinical handoff summary. "
    "Given the patient's active conditions, current medications, latest vital signs, recent vital trends, "
    "and excerpts from recent clinical notes, produce a single paragraph of 4-6 sentences. "
    "Cover: (1) patient's salient demographics and active problems, (2) current medications relevant to those problems, "
    "(3) most recent vitals snapshot, (4) any notable vital trend (improving/worsening/stable), "
    "(5) one short clinical impression. "
    "Be precise, use plain clinical English, avoid hedging, and do NOT add headings, bullet points, "
    "disclaimers, or recommendations to consult a doctor. Output the paragraph only."
)


def _build_summary_user_message(ctx: dict[str, Any]) -> str:
    # Compact JSON-ish payload — the model parses fine and tokens stay low
    import json
    return (
        "Patient clinical context (JSON):\n\n"
        + json.dumps(ctx, indent=2, default=str)
        + "\n\nWrite the one-paragraph summary now."
    )


@api_router.post("/ai/patient-summary")
async def ai_patient_summary(body: AiSummaryRequest):
    cache_key = body.patientId

    if not body.forceRefresh:
        cached = await db.ai_summary_cache.find_one({"patientId": cache_key}, {"_id": 0})
        if cached:
            return {"summary": cached["summary"], "cached": True, "generatedAt": cached["generatedAt"]}

    try:
        if not GEMINI_API_KEY:
            raise HTTPException(status_code=503, detail="GEMINI_API_KEY not configured on the server")
        import google.generativeai as genai
        genai.configure(api_key=GEMINI_API_KEY)
        model = genai.GenerativeModel(
            model_name="gemini-2.5-pro",
            system_instruction=SUMMARY_SYSTEM_PROMPT,
        )
        resp = await model.generate_content_async(_build_summary_user_message(body.context))
        summary_text = (getattr(resp, "text", "") or "").strip()
        if not summary_text:
            raise HTTPException(status_code=502, detail="Empty response from LLM")
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("AI summary generation failed")
        raise HTTPException(status_code=502, detail=f"AI summary generation failed: {e}")

    now = datetime.now(timezone.utc).isoformat()
    await db.ai_summary_cache.update_one(
        {"patientId": cache_key},
        {"$set": {"patientId": cache_key, "summary": summary_text, "generatedAt": now}},
        upsert=True,
    )
    return {"summary": summary_text, "cached": False, "generatedAt": now}


# ── App setup ─────────────────────────────────────────────────────────────────

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
