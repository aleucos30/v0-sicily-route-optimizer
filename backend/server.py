from fastapi import FastAPI, APIRouter, HTTPException, Header, Request
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import uuid
import httpx
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Tuple
from datetime import datetime, timezone, timedelta

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')

app = FastAPI()
api_router = APIRouter(prefix="/api")

# ---------- Palermo ZTL Centro Storico polygon (approx, real boundaries) ----------
# Bounded by Via Cavour (N), Foro Italico (E), Via Lincoln (S), Via Roma/Maqueda (W)
PALERMO_ZTL_POLYGON: List[Tuple[float, float]] = [
    (13.3580, 38.1240),  # NW - Politeama area / Via Cavour
    (13.3635, 38.1245),  # N - Teatro Massimo
    (13.3690, 38.1250),  # NE - Via Cavour / Cala
    (13.3745, 38.1225),  # E upper - La Cala port
    (13.3760, 38.1190),  # E - Foro Italico
    (13.3735, 38.1135),  # SE - Sant'Erasmo
    (13.3675, 38.1115),  # S - Via Lincoln / Stazione
    (13.3605, 38.1120),  # SW - Via Lincoln west
    (13.3570, 38.1160),  # W - Via Roma south
    (13.3565, 38.1200),  # W - Via Roma mid
    (13.3580, 38.1240),  # close
]


def point_in_polygon(lon: float, lat: float, poly: List[Tuple[float, float]]) -> bool:
    """Ray-casting algorithm. poly is list of (lon, lat) tuples."""
    n = len(poly)
    inside = False
    j = n - 1
    for i in range(n):
        xi, yi = poly[i]
        xj, yj = poly[j]
        intersect = ((yi > lat) != (yj > lat)) and (
            lon < (xj - xi) * (lat - yi) / ((yj - yi) or 1e-12) + xi
        )
        if intersect:
            inside = not inside
        j = i
    return inside


# ---------- Models ----------
class User(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    vehicle_size: str = "medium"  # small, medium, large
    ztl_pass: bool = False


class SessionRequest(BaseModel):
    session_id: str


class ProfileUpdate(BaseModel):
    vehicle_size: Optional[str] = None
    ztl_pass: Optional[bool] = None


class DeliveryCreate(BaseModel):
    address: str
    lat: float
    lon: float
    recipient: Optional[str] = None
    notes: Optional[str] = None


class DeliveryUpdate(BaseModel):
    status: Optional[str] = None  # pending | done


class Delivery(BaseModel):
    id: str
    user_id: str
    address: str
    lat: float
    lon: float
    recipient: Optional[str] = None
    notes: Optional[str] = None
    in_ztl: bool = False
    status: str = "pending"
    created_at: str


class OCRRequest(BaseModel):
    image_base64: str  # data URL or pure base64


# ---------- Auth helper ----------
async def get_current_user(authorization: Optional[str] = Header(None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing token")
    token = authorization.split(" ", 1)[1]
    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=401, detail="Invalid session")
    exp = session.get("expires_at")
    if isinstance(exp, datetime):
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if exp < datetime.now(timezone.utc):
            raise HTTPException(status_code=401, detail="Session expired")
    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


# ---------- Auth routes ----------
@api_router.post("/auth/session")
async def create_session(body: SessionRequest):
    """Verify session_id with Emergent, upsert user, store session."""
    async with httpx.AsyncClient(timeout=15.0) as hc:
        r = await hc.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": body.session_id},
        )
    if r.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid session_id")
    data = r.json()
    email = data["email"]
    name = data.get("name", email)
    picture = data.get("picture")
    session_token = data["session_token"]

    existing = await db.users.find_one({"email": email}, {"_id": 0})
    if existing:
        user_id = existing["user_id"]
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {"name": name, "picture": picture}},
        )
    else:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        await db.users.insert_one({
            "user_id": user_id,
            "email": email,
            "name": name,
            "picture": picture,
            "vehicle_size": "medium",
            "ztl_pass": False,
            "created_at": datetime.now(timezone.utc).isoformat(),
        })

    await db.user_sessions.insert_one({
        "session_token": session_token,
        "user_id": user_id,
        "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
        "created_at": datetime.now(timezone.utc),
    })

    user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    return {"session_token": session_token, "user": user}


@api_router.get("/auth/me")
async def auth_me(authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    return user


@api_router.post("/auth/logout")
async def auth_logout(authorization: Optional[str] = Header(None)):
    if authorization and authorization.startswith("Bearer "):
        token = authorization.split(" ", 1)[1]
        await db.user_sessions.delete_one({"session_token": token})
    return {"ok": True}


# ---------- Profile ----------
@api_router.put("/profile")
async def update_profile(body: ProfileUpdate, authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    updates = {k: v for k, v in body.dict().items() if v is not None}
    if updates:
        await db.users.update_one({"user_id": user["user_id"]}, {"$set": updates})
    user = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0})
    return user


# ---------- Geocode (Nominatim proxy) ----------
@api_router.get("/geocode/search")
async def geocode_search(q: str):
    """Autocomplete via Nominatim, biased to Palermo."""
    if not q or len(q) < 3:
        return []
    params = {
        "q": q,
        "format": "json",
        "addressdetails": 1,
        "limit": 6,
        "countrycodes": "it",
        "viewbox": "13.28,38.20,13.45,38.05",  # Palermo bbox
        "bounded": 0,
    }
    async with httpx.AsyncClient(timeout=10.0) as hc:
        r = await hc.get(
            "https://nominatim.openstreetmap.org/search",
            params=params,
            headers={"User-Agent": "SpeedyMap/1.0 (delivery-app)"}
        )
    if r.status_code != 200:
        return []
    results = r.json()
    out = []
    for item in results:
        out.append({
            "display_name": item.get("display_name"),
            "lat": float(item.get("lat")),
            "lon": float(item.get("lon")),
            "address": item.get("address", {}),
        })
    return out


# ---------- ZTL Check ----------
@api_router.get("/ztl/check")
async def ztl_check(lat: float, lon: float):
    return {"in_ztl": point_in_polygon(lon, lat, PALERMO_ZTL_POLYGON)}


@api_router.get("/ztl/polygon")
async def ztl_polygon():
    # Return as list of {lat, lng} for the map
    return {"polygon": [{"latitude": lat, "longitude": lon} for (lon, lat) in PALERMO_ZTL_POLYGON]}


# ---------- Deliveries ----------
@api_router.get("/deliveries", response_model=List[Delivery])
async def list_deliveries(authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    cursor = db.deliveries.find({"user_id": user["user_id"]}, {"_id": 0}).sort("created_at", 1)
    items = await cursor.to_list(500)
    return items


@api_router.post("/deliveries", response_model=Delivery)
async def create_delivery(body: DeliveryCreate, authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    in_ztl = point_in_polygon(body.lon, body.lat, PALERMO_ZTL_POLYGON)
    delivery = {
        "id": f"d_{uuid.uuid4().hex[:12]}",
        "user_id": user["user_id"],
        "address": body.address,
        "lat": body.lat,
        "lon": body.lon,
        "recipient": body.recipient,
        "notes": body.notes,
        "in_ztl": in_ztl,
        "status": "pending",
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.deliveries.insert_one(delivery.copy())
    return delivery


@api_router.put("/deliveries/{delivery_id}", response_model=Delivery)
async def update_delivery(delivery_id: str, body: DeliveryUpdate, authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    updates = {k: v for k, v in body.dict().items() if v is not None}
    if updates:
        await db.deliveries.update_one(
            {"id": delivery_id, "user_id": user["user_id"]},
            {"$set": updates},
        )
    d = await db.deliveries.find_one({"id": delivery_id, "user_id": user["user_id"]}, {"_id": 0})
    if not d:
        raise HTTPException(404, "Not found")
    return d


@api_router.delete("/deliveries/{delivery_id}")
async def delete_delivery(delivery_id: str, authorization: Optional[str] = Header(None)):
    user = await get_current_user(authorization)
    await db.deliveries.delete_one({"id": delivery_id, "user_id": user["user_id"]})
    return {"ok": True}


# ---------- OCR (GPT-4o vision via Emergent LLM key) ----------
@api_router.post("/ocr/extract")
async def ocr_extract(body: OCRRequest, authorization: Optional[str] = Header(None)):
    await get_current_user(authorization)
    if not EMERGENT_LLM_KEY:
        raise HTTPException(500, "LLM key not configured")

    # Strip data URL prefix if present
    img_b64 = body.image_base64
    if img_b64.startswith("data:"):
        img_b64 = img_b64.split(",", 1)[1]

    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent

        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"ocr_{uuid.uuid4().hex[:8]}",
            system_message=(
                "You extract delivery shipping address info from photos of labels. "
                "Return STRICT JSON with keys: address (full street, number, city, postal_code, country), "
                "recipient (person/company name if visible, else null). "
                "Focus on addresses in Palermo, Italy when possible. "
                "ONLY respond with the JSON object, no markdown, no commentary."
            ),
        ).with_model("openai", "gpt-4o")

        image = ImageContent(image_base64=img_b64)
        msg = UserMessage(
            text="Extract the shipping address from this label. Return JSON only.",
            file_contents=[image],
        )
        response = await chat.send_message(msg)
        text = (response or "").strip()

        # Try parse JSON
        import json
        import re
        json_match = re.search(r'\{.*\}', text, re.DOTALL)
        parsed = {}
        if json_match:
            try:
                parsed = json.loads(json_match.group(0))
            except Exception:
                parsed = {}
        return {
            "address": parsed.get("address") or text,
            "recipient": parsed.get("recipient"),
            "raw": text,
        }
    except Exception as e:
        logging.exception("OCR failed")
        raise HTTPException(500, f"OCR failed: {str(e)}")


# ---------- Root ----------
@api_router.get("/")
async def root():
    return {"message": "SpeedyMap API"}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@app.on_event("startup")
async def on_startup():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("user_id", unique=True)
    await db.user_sessions.create_index("session_token", unique=True)
    await db.user_sessions.create_index("expires_at", expireAfterSeconds=0)
    await db.deliveries.create_index("user_id")


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
