"""Zero-dependency HTTP & REST API server for PlayPass v1 closed-loop MVP."""

import csv
import difflib
import hashlib
import hmac
import io
import json
import math
import mimetypes
import os
import random
import re
from datetime import datetime, timedelta, timezone
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from db import PEAK_SLOTS, SPORT_IMAGES, TIME_SLOTS, get_connection, init_db
from integrations import (
    check_rate_limit,
    create_guest_pass_token,
    create_razorpay_order,
    create_session_token,
    csprng_digits,
    fetch_razorpay_payment,
    get_convenience_fee,
    get_gateway_fee_pct,
    get_payment_mode,
    get_public_config,
    hash_secret,
    https_configured,
    razorpay_enabled,
    razorpay_is_live_mode,
    refund_razorpay_payment,
    send_sms_otp,
    send_whatsapp_message,
    sms_enabled,
    verify_google_id_token,
    verify_guest_pass_token,
    verify_razorpay_signature,
    verify_secret,
    verify_session_token,
    verify_webhook_signature,
)

STATIC_DIR = Path(__file__).parent / "static"
IST_TZ = timezone(timedelta(hours=5, minutes=30))


def now_ist() -> datetime:
    """Return current Indian Standard Time as a naive datetime for consistent local/Render IST checks."""
    return datetime.now(IST_TZ).replace(tzinfo=None)

def parse_hm_minutes(hm: str) -> int:
    """Convert 'HH:MM' to integer minutes since midnight."""
    parts = hm.strip().split(":")
    return int(parts[0]) * 60 + (int(parts[1]) if len(parts) > 1 else 0)


def format_slot_range(start_min: int, duration_mins: int = 60) -> str:
    """Format start minutes + duration into 'HH:MM - HH:MM'."""
    end_min = start_min + duration_mins
    return f"{start_min // 60:02d}:{start_min % 60:02d} - {end_min // 60:02d}:{end_min % 60:02d}"


def parse_slot_range(slot_time: str, duration_mins=None):
    """Return (start_min, end_min) from 'HH:MM - HH:MM' (expanding for stored duration_mins if larger)."""
    text = str(slot_time or "").strip()
    if "-" in text:
        p0, p1 = text.split("-", 1)
        s_min = parse_hm_minutes(p0)
        e_min = parse_hm_minutes(p1)
    else:
        s_min = parse_hm_minutes(text)
        e_min = s_min + 60
    if duration_mins is not None:
        e_min = max(e_min, s_min + int(duration_mins))
    return s_min, e_min


def intervals_overlap(a_start: int, a_end: int, b_start: int, b_end: int) -> bool:
    """Return True when two half-open [start, end) intervals intersect."""
    return a_start < b_end and a_end > b_start


def normalize_duration_mins(raw_mins=None, raw_hours=None) -> int:
    """Clamp requested slot duration cleanly to 60, 90, or 120 minutes."""
    if raw_mins is not None and str(raw_mins).strip() != "":
        m = int(raw_mins)
        return m if m in (60, 90, 120) else 60
    if raw_hours is not None and str(raw_hours).strip() != "":
        h = float(raw_hours)
        if abs(h - 1.5) < 0.01:
            return 90
        if h >= 2.0:
            return 120
    return 60


def build_interval_maps(booked_rows, blocked_rows, hold_rows, exclude_session_id: str = ""):
    """Build per-court interval lists for bookings, blocks, and active holds."""
    booked_by_court = {}
    for r in booked_rows:
        d = dict(r)
        s_min, e_min = parse_slot_range(d["slot_time"], d.get("duration_mins") or 60)
        booked_by_court.setdefault(d["court_id"], []).append((s_min, e_min, d))

    blocked_by_court = {}
    for r in blocked_rows:
        d = dict(r)
        if d["slot_time"] == "ALL_DAY":
            s_min, e_min = 0, 24 * 60
        else:
            s_min, e_min = parse_slot_range(d["slot_time"], 60)
        blocked_by_court.setdefault(d["court_id"], []).append((s_min, e_min, d.get("reason") or "Blocked"))

    held_by_court = {}
    for r in hold_rows:
        d = dict(r)
        if exclude_session_id and d.get("session_id") == exclude_session_id:
            continue
        s_min, e_min = parse_slot_range(d["slot_time"], d.get("duration_mins") or 60)
        held_by_court.setdefault(d["court_id"], []).append((s_min, e_min, d))

    return booked_by_court, blocked_by_court, held_by_court


def find_overlap(interval_map: dict, court_id: int, req_start: int, req_end: int):
    """Return the first payload in interval_map[court_id] overlapping [req_start, req_end), else None."""
    for s_min, e_min, payload in interval_map.get(court_id, ()):
        if intervals_overlap(req_start, req_end, s_min, e_min):
            return payload
    return None


TIME_BUCKET_SLOTS = {
    "morning": {s for s in TIME_SLOTS if 360 <= parse_slot_range(s)[0] < 720},
    "evening": {s for s in TIME_SLOTS if 720 <= parse_slot_range(s)[0] < 1140},
    "night": {s for s in TIME_SLOTS if 1140 <= parse_slot_range(s)[0] < 1440},
}


def parse_close_hour(open_hours: str) -> int:
    """Extract closing hour (23 or 24) from strings like '06:00 AM - 11:30 PM' or '12:00 AM'."""
    text = (open_hours or "").upper()
    if "12:00 AM" in text.split("-")[-1]:
        return 24
    m = re.search(r"(\d{1,2}):\d{2}\s*PM\s*$", text)
    if m:
        hr = int(m.group(1))
        return 24 if hr == 12 else hr + 12
    return 24


def slot_hours(slot_time: str):
    """Return (start_hour, end_hour) ints from 'HH:MM - HH:MM'."""
    s_min, e_min = parse_slot_range(slot_time)
    return s_min // 60, (e_min + 59) // 60


def next_hourly_slot(slot_time: str):
    """Return the consecutive hourly slot string or None if at 23:00 - 24:00."""
    s_min, e_min = parse_slot_range(slot_time)
    if e_min >= 24 * 60:
        return None
    return format_slot_range(e_min, 60)


_SEARCH_STOPWORDS = {"near", "in", "at", "around", "for", "turf", "turfs", "court", "courts", "ground", "book", "slot"}


def matches_forgiving(query_str: str, fields: list) -> bool:
    """Match natural queries ('padel near vijay nagar') and slight typos ('padle', 'futbal')."""
    if not query_str:
        return True
    cleaned = re.sub(r"[^a-z0-9\s]", " ", query_str.lower()).split()
    tokens = [t for t in cleaned if t and t not in _SEARCH_STOPWORDS]
    if not tokens:
        tokens = cleaned
    if not tokens:
        return True

    hay = " ".join(str(f or "").lower() for f in fields)
    hay_words = re.findall(r"[a-z0-9]+", hay)

    for tok in tokens:
        if tok in hay:
            continue
        if len(tok) >= 3 and any(difflib.SequenceMatcher(None, tok, w).ratio() >= 0.68 for w in hay_words):
            continue
        return False
    return True


def purge_expired_holds(conn) -> None:
    """Remove expired temporary checkout slot holds."""
    now_iso = now_ist().isoformat(timespec="seconds")
    conn.execute("DELETE FROM slot_holds WHERE expires_at <= ?", (now_iso,))


def expand_booked_slots(rows) -> dict:
    """Map (court_id, hourly_slot) -> booking row, expanding 90-min bookings to cover the next hour."""
    booked_map = {}
    for r in rows:
        d = dict(r)
        booked_map[(r["court_id"], r["slot_time"])] = d
        if int(d.get("duration_mins") or 60) > 60:
            nxt = next_hourly_slot(r["slot_time"])
            if nxt:
                booked_map[(r["court_id"], nxt)] = d
    return booked_map


def generate_code(conn, prefix: str = "PP") -> str:
    """Generate a unique cryptographically random booking code such as PP-482910 or WK-104211."""
    for _ in range(25):
        code = f"{prefix}-{csprng_digits(6)}"
        exists = conn.execute("SELECT 1 FROM bookings WHERE booking_code = ?", (code,)).fetchone()
        if not exists:
            return code
    return f"{prefix}-{csprng_digits(6)}"


_CTRL_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_UPI_RE = re.compile(r"^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$")
_EMAIL_RE = re.compile(r"^[^@\s<>\"']+@[^@\s<>\"']+\.[^@\s<>\"']+$")


def sanitize_text(val, max_len: int = 120, multiline: bool = False) -> str:
    """Strip control characters, normalize whitespace, and enforce strict max length."""
    text = str(val or "").replace("\x00", "")
    text = _CTRL_RE.sub("", text)
    if not multiline:
        text = re.sub(r"[\r\n\t]+", " ", text)
    return text.strip()[:max_len]


def sanitize_email(val) -> str:
    """Return trimmed email within bounds if syntactically valid, else empty string."""
    em = sanitize_text(val, max_len=120).lower()
    return em if _EMAIL_RE.fullmatch(em) else ""


def sanitize_upi(val, fallback: str = "") -> str:
    """Validate safe UPI VPA characters to prevent payment-link scheme injection."""
    vpa = sanitize_text(val, max_len=80)
    return vpa if _UPI_RE.fullmatch(vpa) else fallback


def csv_safe_cell(val):
    """Neutralize spreadsheet formula injection (=, +, -, @, tab, CR) on CSV export."""
    if val is None or isinstance(val, (int, float)):
        return val
    s = str(val).replace("\x00", "")
    if s and s.lstrip()[0:1] in ("=", "+", "-", "@", "\t", "\r"):
        return f"'{s}"
    return s


def compute_range_price(
    off_peak_price: int, peak_price: int, price_modifier: float, start_min: int, duration_mins: int = 60
) -> int:
    """Compute half-hour accurate price across [start_min, start_min + duration_mins)."""
    total = 0.0
    m = start_min
    end_min = start_min + max(30, duration_mins)
    while m < end_min:
        chunk_rate = peak_price if (18 * 60 <= m < 22 * 60) else off_peak_price
        total += 0.5 * chunk_rate * price_modifier
        m += 30
    return int(round(total / 10.0) * 10)


def compute_slot_price(off_peak_price: int, peak_price: int, price_modifier: float, slot_time: str) -> int:
    """Compute hourly price from owner's off-peak/peak rates and court modifier."""
    s_min, _ = parse_slot_range(slot_time)
    return compute_range_price(off_peak_price, peak_price, price_modifier, s_min, 60)


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Great-circle distance in km for Indore venue proximity and ETA."""
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 1)


def log_notification(conn, role: str, recipient: str, channel: str, title: str, message: str) -> None:
    """Insert a persisted SMS/WhatsApp/Push/Dashboard notification and dispatch live WhatsApp if configured."""
    now_iso = now_ist().isoformat(timespec="seconds")
    if role == "player" and "whatsapp" in channel.lower() and recipient:
        digits = re.sub(r"\D", "", str(recipient))[-10:]
        if len(digits) == 10:
            send_whatsapp_message(digits, f"*{title}*\n{message}")
    conn.execute(
        """
        INSERT INTO notifications (recipient_role, recipient, channel, title, message, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (role, recipient, channel, title, message, now_iso),
    )


class PlayPassHandler(BaseHTTPRequestHandler):
    """REST API and static PWA handler."""

    server_version = "PlayPass/1.2"

    def log_message(self, format: str, *args) -> None:
        print(f"[{self.log_date_time_string()}] {format % args}")

    def _is_https_request(self) -> bool:
        proto = (self.headers.get("X-Forwarded-Proto") or "").split(",")[0].strip().lower()
        return proto == "https" or https_configured()

    def _client_ip(self) -> str:
        fwd = (self.headers.get("X-Forwarded-For") or "").split(",")[0].strip()
        return fwd or (self.client_address[0] if self.client_address else "unknown")

    def _send_security_headers(self) -> None:
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        self.send_header("Permissions-Policy", "camera=(self), geolocation=(self), microphone=()")
        self.send_header("X-Permitted-Cross-Domain-Policies", "none")
        self.send_header("Cross-Origin-Opener-Policy", "same-origin-allow-popups")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'self'; "
            "script-src 'self' 'unsafe-inline' https://checkout.razorpay.com https://unpkg.com; "
            "style-src 'self' 'unsafe-inline' https://unpkg.com; "
            "img-src 'self' data: blob: https://*.tile.openstreetmap.org; "
            "font-src 'self' data:; "
            "connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com https://oauth2.googleapis.com; "
            "frame-src https://api.razorpay.com https://checkout.razorpay.com; "
            "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
        )
        if self._is_https_request():
            self.send_header("Strict-Transport-Security", "max-age=31536000; includeSubDomains")

    def _send_json(self, status: int, payload, extra_headers=None) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self._send_security_headers()
        if extra_headers:
            for hk, hv in extra_headers:
                self.send_header(hk, hv)
        self.end_headers()
        self.wfile.write(body)

    def _extract_guest_booking_codes(self, query: dict = None) -> set:
        raw_hdr = (self.headers.get("X-Guest-Tokens") or "").strip()
        raw_q = ",".join((query or {}).get("guest_tokens") or [])
        combined = f"{raw_hdr},{raw_q}"
        codes = set()
        for tok in combined.split(","):
            tok = tok.strip()
            if not tok:
                continue
            bc = verify_guest_pass_token(tok)
            if bc:
                codes.add(bc)
        return codes

    def _user_can_access_booking(self, conn, booking_row, query: dict = None) -> bool:
        if not booking_row:
            return False
        user = self._extract_session_user(conn)
        if user:
            if user.get("role") == "admin":
                return True
            if booking_row["user_id"] and booking_row["user_id"] == user.get("id"):
                return True
            u_phone = re.sub(r"\D", "", str(user.get("phone") or ""))[-10:]
            b_phone = re.sub(r"\D", "", str(booking_row["customer_phone"] or ""))[-10:]
            if u_phone and b_phone and u_phone == b_phone:
                return True
        guest_codes = self._extract_guest_booking_codes(query)
        return str(booking_row["booking_code"] or "").upper() in guest_codes

    def _resolve_user_role(self, conn, phone: str) -> str:
        clean_phone = re.sub(r"\D", "", str(phone or ""))[-10:]
        admin_phones = {
            re.sub(r"\D", "", p)[-10:]
            for p in os.environ.get("ADMIN_PHONE_NUMBERS", "8103603036").split(",")
            if p.strip()
        }
        if clean_phone and clean_phone in admin_phones:
            return "admin"
        owner_env = {
            re.sub(r"\D", "", p)[-10:]
            for p in os.environ.get("OWNER_PHONE_NUMBERS", "").split(",")
            if p.strip()
        }
        if clean_phone and (
            clean_phone in owner_env
            or conn.execute("SELECT 1 FROM venues WHERE owner_phone = ? AND approval_status = 'approved'", (clean_phone,)).fetchone()
        ):
            return "owner"
        org_env = {
            re.sub(r"\D", "", p)[-10:]
            for p in os.environ.get("ORGANIZER_PHONE_NUMBERS", "").split(",")
            if p.strip()
        }
        if clean_phone and (
            clean_phone in org_env
            or conn.execute("SELECT 1 FROM events WHERE organizer_phone = ? AND COALESCE(approval_status, 'approved') = 'approved'", (clean_phone,)).fetchone()
        ):
            return "organizer"
        return "player"

    def _extract_session_user(self, conn):
        tok = self.headers.get("X-Session-Token", "").strip()
        if not tok:
            raw_cookie = self.headers.get("Cookie", "")
            for part in raw_cookie.split(";"):
                kv = part.strip().split("=", 1)
                if len(kv) == 2 and kv[0] == "pp_session":
                    tok = kv[1].strip()
                    break
        payload = verify_session_token(tok)
        if not payload:
            return None
        row = conn.execute("SELECT * FROM users WHERE id = ?", (payload["uid"],)).fetchone()
        if not row:
            return None
        user = dict(row)
        phone = user.get("phone", "")
        role = self._resolve_user_role(conn, phone)
        user["role"] = role
        user["can_owner"] = role in ("owner", "admin")
        has_ev = bool(phone and conn.execute("SELECT 1 FROM events WHERE organizer_phone = ?", (phone,)).fetchone())
        user["can_organizer"] = role in ("organizer", "admin") or (role == "owner" and has_ev)
        user["profile"] = self._parse_profile_json(user.pop("profile_json", "{}"))
        return user

    def _parse_profile_json(self, raw_json) -> dict:
        defaults = {
            "handle": "",
            "primary_sport": "Football",
            "favorite_sports": ["Football"],
            "skill_level": "Intermediate",
            "archetype": "Playmaker",
            "dominant_side": "Right",
            "club_tag": "",
            "home_venue_id": 0,
            "match_status": "Open to Play",
            "jersey_number": "",
            "position": "",
            "bio": "",
            "home_area": "22.7244,75.8839",
            "preferred_time": "evening",
            "monthly_goal": 4,
            "avatar_color": "emerald",
            "card_skin": "classic",
            "featured_badge": "",
            "tshirt_size": "M",
            "blood_group": "O+",
            "emergency_contact": "",
            "favorite_venue_ids": [],
            "wa_groups": [],
            "squad": [],
        }
        try:
            parsed = json.loads(raw_json or "{}")
            if isinstance(parsed, dict):
                defaults.update({k: v for k, v in parsed.items() if k in defaults})
        except Exception:
            pass
        return defaults

    def _sanitize_profile_payload(self, data: dict, existing: dict = None) -> dict:
        base = dict(existing or self._parse_profile_json("{}"))
        allowed_sports = ("Football", "Cricket", "Pickleball", "Padel", "Running")
        allowed_skills = ("Casual", "Intermediate", "Competitive")
        allowed_times = ("All", "morning", "evening", "tonight")
        allowed_colors = ("emerald", "blue", "coral", "indigo", "graphite")
        allowed_skins = ("classic", "volt", "carbon", "holo", "gold", "turf", "crimson")
        allowed_sides = ("Right", "Left", "Both", "Road", "Trail")
        allowed_statuses = ("", "Open to Play", "Looking for Squad", "Weekend Regular", "Matchday Ready")
        allowed_archetypes = (
            "Playmaker",
            "Clutch Striker",
            "Brick Wall",
            "All-Rounder",
            "Pace Setter",
            "Night Grinder",
            "Box Dominator",
            "Net Boss",
        )
        allowed_badges = ("", "early", "night", "squad", "run", "all", "review")
        allowed_sizes = ("XS", "S", "M", "L", "XL", "XXL")
        allowed_blood = ("O+", "A+", "B+", "AB+", "O-", "A-", "B-", "AB-")

        if "handle" in data:
            h_clean = re.sub(r"[^a-zA-Z0-9_.]", "", str(data.get("handle") or "").lstrip("@"))[:22]
            base["handle"] = h_clean
        if "primary_sport" in data and data["primary_sport"] in allowed_sports:
            base["primary_sport"] = data["primary_sport"]
        if isinstance(data.get("favorite_sports"), list):
            clean_sp = [s for s in data["favorite_sports"] if s in allowed_sports]
            base["favorite_sports"] = list(dict.fromkeys(clean_sp))[:5] or [base["primary_sport"]]
        if "skill_level" in data and data["skill_level"] in allowed_skills:
            base["skill_level"] = data["skill_level"]
        if "archetype" in data and data["archetype"] in allowed_archetypes:
            base["archetype"] = data["archetype"]
        if "dominant_side" in data and str(data.get("dominant_side") or "") in allowed_sides:
            base["dominant_side"] = str(data["dominant_side"])
        if "club_tag" in data:
            base["club_tag"] = sanitize_text(data.get("club_tag") or "", max_len=28)
        if "home_venue_id" in data:
            try:
                base["home_venue_id"] = max(0, int(data.get("home_venue_id") or 0))
            except (TypeError, ValueError):
                pass
        if "match_status" in data and str(data.get("match_status") or "") in allowed_statuses:
            base["match_status"] = str(data.get("match_status") or "")
        if "jersey_number" in data:
            jn = re.sub(r"\D", "", str(data.get("jersey_number") or ""))[:2]
            base["jersey_number"] = jn
        if "position" in data:
            base["position"] = sanitize_text(data.get("position") or "", max_len=40)
        if "bio" in data:
            base["bio"] = sanitize_text(data.get("bio") or "", max_len=140)
        if "home_area" in data:
            area_val = sanitize_text(data.get("home_area") or "", max_len=40)
            if re.fullmatch(r"-?\d+\.\d+,-?\d+\.\d+", area_val) or area_val == "gps":
                base["home_area"] = area_val
        if "preferred_time" in data and data["preferred_time"] in allowed_times:
            base["preferred_time"] = data["preferred_time"]
        if "monthly_goal" in data:
            try:
                base["monthly_goal"] = max(1, min(30, int(data["monthly_goal"])))
            except (TypeError, ValueError):
                pass
        if "avatar_color" in data and data["avatar_color"] in allowed_colors:
            base["avatar_color"] = data["avatar_color"]
        if "card_skin" in data and data["card_skin"] in allowed_skins:
            base["card_skin"] = data["card_skin"]
        if "featured_badge" in data and str(data.get("featured_badge") or "") in allowed_badges:
            base["featured_badge"] = str(data.get("featured_badge") or "")
        if "tshirt_size" in data and data["tshirt_size"] in allowed_sizes:
            base["tshirt_size"] = data["tshirt_size"]
        if "blood_group" in data and data["blood_group"] in allowed_blood:
            base["blood_group"] = data["blood_group"]
        if "emergency_contact" in data:
            base["emergency_contact"] = re.sub(r"\D", "", str(data.get("emergency_contact") or ""))[:10]
        if isinstance(data.get("favorite_venue_ids"), list):
            fids = []
            for vid in data["favorite_venue_ids"][:25]:
                try:
                    n = int(vid)
                    if n > 0 and n not in fids:
                        fids.append(n)
                except (TypeError, ValueError):
                    continue
            base["favorite_venue_ids"] = fids
        if isinstance(data.get("wa_groups"), list):
            groups = []
            for grp in data["wa_groups"][:8]:
                if not isinstance(grp, dict):
                    continue
                gname = sanitize_text(grp.get("name") or "", max_len=50)
                if not gname:
                    continue
                raw_link = str(grp.get("invite_url") or "").strip()
                clean_link = raw_link if re.fullmatch(r"https://chat\.whatsapp\.com/[A-Za-z0-9_-]{8,48}", raw_link) else ""
                gsport = grp.get("sport") if grp.get("sport") in allowed_sports else base["primary_sport"]
                try:
                    gplayers = max(2, min(22, int(grp.get("players_count") or 10)))
                except (TypeError, ValueError):
                    gplayers = 10
                groups.append({
                    "name": gname,
                    "invite_url": clean_link,
                    "sport": gsport,
                    "players_count": gplayers,
                })
            base["wa_groups"] = groups
        if isinstance(data.get("squad"), list):
            sq = []
            for mem in data["squad"][:12]:
                if not isinstance(mem, dict):
                    continue
                mname = sanitize_text(mem.get("name") or "", max_len=60)
                mphone = re.sub(r"\D", "", str(mem.get("phone") or ""))[-10:]
                if mname:
                    sq.append({"name": mname, "phone": mphone})
            base["squad"] = sq
        return base

    def _require_role(self, conn, allowed_roles: tuple):
        user = self._extract_session_user(conn)
        if not user:
            self._send_error_json(HTTPStatus.UNAUTHORIZED, "Please sign in with a registered Turf Owner, Organizer, or Admin number.")
            return None
        if user.get("role") not in allowed_roles:
            self._send_error_json(HTTPStatus.FORBIDDEN, "This portal is restricted to verified Turf Owners, Event Organizers, and Admins.")
            return None
        return user

    def _owner_owns_venue(self, conn, user: dict, venue_id: int) -> bool:
        if user.get("role") == "admin":
            return True
        row = conn.execute("SELECT owner_phone FROM venues WHERE id = ?", (venue_id,)).fetchone()
        return bool(row and row["owner_phone"] == user.get("phone"))

    def _organizer_owns_event(self, conn, user: dict, event_id: int) -> bool:
        if user.get("role") == "admin":
            return True
        row = conn.execute("SELECT organizer_phone FROM events WHERE id = ?", (event_id,)).fetchone()
        return bool(row and row["organizer_phone"] == user.get("phone"))

    def _send_error_json(self, status: int, message: str) -> None:
        self._send_json(status, {"error": message})

    def _read_json_body(self) -> dict:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            self._last_raw_body = b""
            return {}
        if length > 1_048_576:
            raise ValueError("Payload too large")
        raw = self.rfile.read(length)
        self._last_raw_body = raw
        return json.loads(raw.decode("utf-8"))

    def _is_same_origin_post(self) -> bool:
        """Verify browser Origin/Referer host matches Host header when cookie session is attached."""
        has_cookie = "pp_session=" in (self.headers.get("Cookie") or "")
        has_bearer = bool((self.headers.get("X-Session-Token") or "").strip())
        if not has_cookie or has_bearer:
            return True
        host_hdr = (self.headers.get("Host") or "").split(",")[0].strip().lower()
        origin = (self.headers.get("Origin") or self.headers.get("Referer") or "").strip()
        if not origin:
            return True
        try:
            origin_host = urlparse(origin).netloc.lower()
            return bool(origin_host and origin_host == host_hdr)
        except Exception:
            return False

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path
        query = parse_qs(parsed.query)
        if path.startswith("/api/"):
            if not check_rate_limit("api_get", self._client_ip(), 180, 60):
                self._send_json(
                    HTTPStatus.TOO_MANY_REQUESTS,
                    {"error": "Too many requests. Please slow down briefly."},
                    extra_headers=[("Retry-After", "60")],
                )
                return
            self._handle_api_get(path, query)
            return
        self._serve_static(path)

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path
        if not path.startswith("/api/"):
            self._send_error_json(HTTPStatus.NOT_FOUND, "Endpoint not found")
            return
        if not check_rate_limit("api_post", self._client_ip(), 90, 60):
            self._send_json(
                HTTPStatus.TOO_MANY_REQUESTS,
                {"error": "Too many write requests. Please wait a minute."},
                extra_headers=[("Retry-After", "60")],
            )
            return
        if path != "/api/webhooks/razorpay" and not self._is_same_origin_post():
            self._send_error_json(HTTPStatus.FORBIDDEN, "Cross-origin state-changing request rejected.")
            return
        try:
            data = self._read_json_body()
        except ValueError as exc:
            status = HTTPStatus.REQUEST_ENTITY_TOO_LARGE if "large" in str(exc) else HTTPStatus.BAD_REQUEST
            self._send_error_json(status, str(exc))
            return
        except Exception:
            self._send_error_json(HTTPStatus.BAD_REQUEST, "Invalid JSON payload")
            return
        self._handle_api_post(path, data)

    def _serve_static(self, path: str) -> None:
        clean_path = str(path or "").replace("\\", "/")
        if ".." in clean_path or any(seg.startswith(".") for seg in clean_path.split("/") if seg):
            self.send_error(HTTPStatus.FORBIDDEN, "Forbidden")
            return
        rel = "index.html" if clean_path in ("/", "") else clean_path.lstrip("/")
        if rel.startswith("static/"):
            rel = rel[len("static/") :]
        static_root = STATIC_DIR.resolve()
        target = (STATIC_DIR / rel).resolve()
        try:
            target.relative_to(static_root)
        except ValueError:
            self.send_error(HTTPStatus.FORBIDDEN, "Forbidden")
            return
        if not target.is_file():
            if "." not in Path(rel).name:
                target = STATIC_DIR / "index.html"
            else:
                self.send_error(HTTPStatus.NOT_FOUND, "File not found")
                return

        mime, _ = mimetypes.guess_type(str(target))
        if target.suffix == ".svg":
            mime = "image/svg+xml"
        elif target.suffix == ".json":
            mime = "application/manifest+json"
        content_type = mime or "application/octet-stream"
        if content_type.startswith("text/") or content_type in (
            "application/javascript",
            "application/manifest+json",
            "image/svg+xml",
        ):
            content_type = f"{content_type}; charset=utf-8"
        st = target.stat()
        etag = f'"{st.st_mtime_ns:x}-{st.st_size:x}"'
        inm = (self.headers.get("If-None-Match") or "").strip()
        if inm == etag:
            self.send_response(HTTPStatus.NOT_MODIFIED)
            self.send_header("ETag", etag)
            self.send_header("Cache-Control", "no-cache, must-revalidate")
            self._send_security_headers()
            self.end_headers()
            return
        content = target.read_bytes()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("ETag", etag)
        self.send_header("Cache-Control", "no-cache, must-revalidate")
        self._send_security_headers()
        self.end_headers()
        self.wfile.write(content)

    def _handle_api_get(self, path: str, query: dict) -> None:
        conn = get_connection()
        try:
            if path == "/api/health":
                self._send_json(HTTPStatus.OK, {"status": "ok"})
                return
            if path == "/api/config":
                self._send_json(HTTPStatus.OK, get_public_config())
                return
            if path == "/api/auth/me":
                user = self._extract_session_user(conn)
                self._send_json(HTTPStatus.OK, {"user": user, "authenticated": bool(user)})
                return
            if path == "/api/profile":
                user = self._extract_session_user(conn)
                if not user:
                    self._send_error_json(HTTPStatus.UNAUTHORIZED, "Sign in to load your cloud player profile.")
                    return
                self._send_json(HTTPStatus.OK, {"user": user, "profile": user["profile"]})
                return
            if path == "/api/leaderboard":
                self._get_leaderboard(conn, query)
                return
            if path == "/api/venues":
                self._get_venues(conn, query)
                return
            m_slots = re.fullmatch(r"/api/venues/(\d+)/slots", path)
            if m_slots:
                venue_id = int(m_slots.group(1))
                booking_date = (query.get("date") or [now_ist().date().isoformat()])[0]
                session_id = (query.get("session_id") or [""])[0].strip()
                self._get_venue_slots(conn, venue_id, booking_date, session_id)
                return
            m_splits = re.fullmatch(r"/api/bookings/(\d+)/splits", path)
            if m_splits:
                self._get_booking_splits(conn, int(m_splits.group(1)))
                return
            if path == "/api/events":
                self._get_events(conn, query)
                return
            m_ev_org = re.fullmatch(r"/api/events/(\d+)/organizer", path)
            if m_ev_org:
                self._get_event_organizer(conn, int(m_ev_org.group(1)), query)
                return
            m_ev_csv = re.fullmatch(r"/api/events/(\d+)/participants\.csv", path)
            if m_ev_csv:
                self._get_event_participants_csv(conn, int(m_ev_csv.group(1)))
                return
            if path == "/api/bookings":
                self._get_bookings(conn, query)
                return
            if path == "/api/notifications":
                self._get_notifications(conn, query)
                return
            if path == "/api/owner/overview":
                self._get_owner_overview(conn, query)
                return
            if path == "/api/organizer/overview":
                self._get_organizer_overview(conn, query)
                return
            if path == "/api/admin/overview":
                self._get_admin_overview(conn)
                return
            self._send_error_json(HTTPStatus.NOT_FOUND, "API route not found")
        finally:
            conn.close()

    def _handle_api_post(self, path: str, data: dict) -> None:
        conn = get_connection()
        try:
            if path == "/api/auth/send-otp":
                self._auth_send_otp(conn, data)
                return
            if path == "/api/auth/verify-otp":
                self._auth_verify_otp(conn, data)
                return
            if path == "/api/auth/google":
                self._auth_google(conn, data)
                return
            if path == "/api/auth/logout":
                sec_flag = "; Secure" if self._is_https_request() else ""
                self._send_json(
                    HTTPStatus.OK,
                    {"logged_out": True},
                    extra_headers=[("Set-Cookie", f"pp_session=; HttpOnly; SameSite=Lax{sec_flag}; Path=/; Max-Age=0")],
                )
                return
            if path == "/api/profile":
                self._update_user_profile(conn, data)
                return
            if path == "/api/payments/create-order":
                self._payments_create_order(conn, data)
                return
            if path == "/api/payments/verify":
                self._payments_verify_and_book(conn, data)
                return
            if path == "/api/webhooks/razorpay":
                self._razorpay_webhook(conn, data)
                return
            if path == "/api/slots/hold":
                self._hold_slot(conn, data)
                return
            if path == "/api/bookings":
                self._create_booking(conn, data)
                return

            m_splits_post = re.fullmatch(r"/api/bookings/(\d+)/splits", path)
            if m_splits_post:
                self._upsert_booking_split(conn, int(m_splits_post.group(1)), data)
                return

            m_cancel = re.fullmatch(r"/api/bookings/(\d+)/cancel", path)
            if m_cancel:
                self._cancel_booking(conn, int(m_cancel.group(1)))
                return

            m_review = re.fullmatch(r"/api/bookings/(\d+)/review", path)
            if m_review:
                self._submit_review(conn, int(m_review.group(1)), data)
                return

            m_dispute = re.fullmatch(r"/api/bookings/(\d+)/dispute", path)
            if m_dispute:
                self._flag_dispute(conn, int(m_dispute.group(1)), data)
                return

            m_ask = re.fullmatch(r"/api/venues/(\d+)/ask", path)
            if m_ask:
                self._venue_ask_owner(conn, int(m_ask.group(1)), data)
                return

            if path == "/api/support":
                self._submit_support_ticket(conn, data)
                return

            # Owner endpoints
            if path == "/api/owner/venues":
                self._owner_add_venue(conn, data)
                return
            if path == "/api/owner/pricing":
                self._owner_update_pricing(conn, data)
                return
            if path == "/api/owner/walkin":
                self._owner_add_walkin(conn, data)
                return
            if path == "/api/owner/block-slot":
                self._owner_toggle_block(conn, data)
                return
            if path == "/api/owner/checkin":
                self._owner_checkin(conn, data)
                return

            m_owner_confirm = re.fullmatch(r"/api/owner/bookings/(\d+)/confirm", path)
            if m_owner_confirm:
                self._owner_confirm_booking(conn, int(m_owner_confirm.group(1)), data)
                return

            # Admin endpoints
            m_approve = re.fullmatch(r"/api/admin/venues/(\d+)/approval", path)
            if m_approve:
                self._admin_set_venue_approval(conn, int(m_approve.group(1)), data)
                return

            m_venue_pin = re.fullmatch(r"/api/admin/venues/(\d+)/reset-pin", path)
            if m_venue_pin:
                self._admin_reset_venue_pin(conn, int(m_venue_pin.group(1)))
                return

            m_settle = re.fullmatch(r"/api/admin/bookings/(\d+)/settle", path)
            if m_settle:
                self._admin_settle_booking(conn, int(m_settle.group(1)))
                return

            m_resolve = re.fullmatch(r"/api/admin/bookings/(\d+)/resolve", path)
            if m_resolve:
                self._admin_resolve_dispute(conn, int(m_resolve.group(1)), data)
                return

            if path in ("/api/admin/events", "/api/events", "/api/organizer/events"):
                self._add_event(conn, data)
                return

            m_ev_approve = re.fullmatch(r"/api/admin/events/(\d+)/approval", path)
            if m_ev_approve:
                self._admin_set_event_approval(conn, int(m_ev_approve.group(1)), data)
                return

            m_ev_pin = re.fullmatch(r"/api/admin/events/(\d+)/reset-pin", path)
            if m_ev_pin:
                self._admin_reset_event_pin(conn, int(m_ev_pin.group(1)))
                return

            if path == "/api/organizer/checkin":
                self._organizer_checkin(conn, data)
                return

            m_reg_app = re.fullmatch(r"/api/organizer/registrations/(\d+)/approval", path)
            if m_reg_app:
                self._organizer_approve_registration(conn, int(m_reg_app.group(1)), data)
                return

            m_ev_fix = re.fullmatch(r"/api/organizer/events/(\d+)/fixtures", path)
            if m_ev_fix:
                self._organizer_update_fixtures(conn, int(m_ev_fix.group(1)), data)
                return

            self._send_error_json(HTTPStatus.NOT_FOUND, "API route not found")
        finally:
            conn.close()

    # ---------- AUTH & SESSIONS ----------
    def _issue_session_response(self, user_row) -> None:
        user_dict = dict(user_row)
        user_dict["profile"] = self._parse_profile_json(user_dict.pop("profile_json", "{}"))
        token = create_session_token(user_dict)
        sec_flag = "; Secure" if self._is_https_request() else ""
        cookie = f"pp_session={token}; HttpOnly; SameSite=Lax{sec_flag}; Path=/; Max-Age={86400 * 14}"
        self._send_json(
            HTTPStatus.OK,
            {"user": user_dict, "session_token": token},
            extra_headers=[("Set-Cookie", cookie)],
        )

    def _update_user_profile(self, conn, data: dict) -> None:
        user = self._extract_session_user(conn)
        if not user:
            self._send_error_json(HTTPStatus.UNAUTHORIZED, "Sign in to save your player profile.")
            return
        if not check_rate_limit("profile_update", f"{self._client_ip()}:{user['id']}", 40, 600):
            self._send_error_json(HTTPStatus.TOO_MANY_REQUESTS, "Too many profile updates. Please wait a minute.")
            return
        new_name = sanitize_text(data.get("display_name") or data.get("name") or "", max_len=80)
        clean_profile = self._sanitize_profile_payload(data, existing=user.get("profile"))
        if new_name:
            conn.execute(
                "UPDATE users SET name = ?, profile_json = ? WHERE id = ?",
                (new_name, json.dumps(clean_profile), user["id"]),
            )
        else:
            conn.execute(
                "UPDATE users SET profile_json = ? WHERE id = ?",
                (json.dumps(clean_profile), user["id"]),
            )
        conn.commit()
        updated = self._extract_session_user(conn)
        self._send_json(HTTPStatus.OK, {"user": updated, "profile": clean_profile})

    def _get_leaderboard(self, conn, query: dict) -> None:
        import math

        sport_filter = sanitize_text((query.get("sport") or [""])[0], max_len=24)
        current_user = self._extract_session_user(conn)
        cur_uid = current_user["id"] if current_user else None
        cur_phone = re.sub(r"\D", "", str(current_user.get("phone") or ""))[-10:] if current_user else ""

        users_by_id = {}
        users_by_phone = {}
        for ur in conn.execute("SELECT id, name, phone, role, profile_json FROM users").fetchall():
            prof = self._parse_profile_json(ur["profile_json"])
            ph = re.sub(r"\D", "", str(ur["phone"] or ""))[-10:]
            rec = {
                "uid": ur["id"],
                "phone": ph,
                "raw_name": ur["name"] or "PlayPass Athlete",
                "profile": prof,
            }
            users_by_id[ur["id"]] = rec
            if ph:
                users_by_phone[ph] = rec

        month_prefix = now_ist().date().isoformat()[:7]
        sport_intensity = {
            "Football": 1.35,
            "Events / Runs": 1.50,
            "Running": 1.50,
            "Badminton": 1.30,
            "Squash": 1.35,
            "Padel": 1.20,
            "Pickleball": 1.15,
            "Box Cricket": 1.05,
        }

        buckets = {}

        def get_bucket(bkey: str, default_name: str, prof: dict, is_me: bool):
            if bkey not in buckets:
                buckets[bkey] = {
                    "raw_name": default_name,
                    "profile": prof,
                    "is_me": is_me,
                    "matches": 0,
                    "minutes": 0,
                    "monthly_load": 0.0,
                    "sports": set(),
                    "early": False,
                    "night": False,
                    "squad": False,
                    "event": False,
                    "review": False,
                }
            elif is_me:
                buckets[bkey]["is_me"] = True
            return buckets[bkey]

        # Include registered users so signed-in profiles show up even at 0 matches
        for uid, urec in users_by_id.items():
            is_me = bool((cur_uid and uid == cur_uid) or (cur_phone and urec["phone"] == cur_phone))
            bkey = f"ph:{urec['phone']}" if urec["phone"] else f"uid:{uid}"
            get_bucket(bkey, urec["raw_name"], urec["profile"], is_me)

        rows = conn.execute(
            """
            SELECT b.user_id, b.customer_name, b.customer_phone, b.kind, b.booking_date,
                   b.slot_time, b.duration_mins, b.players_count,
                   COALESCE(v.sport, 'Football') AS venue_sport,
                   CASE WHEN r.id IS NOT NULL THEN 1 ELSE 0 END AS has_review
            FROM bookings b
            LEFT JOIN venues v ON v.id = b.venue_id
            LEFT JOIN reviews r ON r.booking_id = b.id
            WHERE b.status != 'cancelled'
              AND COALESCE(b.booking_source, 'online') != 'walkin'
              AND COALESCE(b.customer_name, '') NOT LIKE 'Walk-In%'
            """
        ).fetchall()

        for row in rows:
            ph = re.sub(r"\D", "", str(row["customer_phone"] or ""))[-10:]
            uid = row["user_id"]
            urec = users_by_id.get(uid) or (users_by_phone.get(ph) if ph else None)
            is_me = bool((cur_uid and uid == cur_uid) or (cur_phone and ph == cur_phone))
            if urec:
                bkey = f"ph:{urec['phone']}" if urec["phone"] else f"uid:{urec['uid']}"
                prof = urec["profile"]
                dname = urec["raw_name"]
            elif ph:
                bkey = f"ph:{ph}"
                prof = self._parse_profile_json("{}")
                dname = row["customer_name"] or "Indore Athlete"
            else:
                cname = sanitize_text(row["customer_name"] or "Indore Athlete", max_len=40)
                bkey = f"nm:{cname.lower()}"
                prof = self._parse_profile_json("{}")
                dname = cname

            bk = get_bucket(bkey, dname, prof, is_me)
            bk["matches"] += 1
            dur = int(row["duration_mins"] or 60)
            bk["minutes"] += dur
            sp = "Events / Runs" if row["kind"] == "event" else (row["venue_sport"] or "Football")
            bk["sports"].add(sp)
            if row["kind"] == "event":
                bk["event"] = True
            if int(row["players_count"] or 0) >= 8:
                bk["squad"] = True
            if row["has_review"]:
                bk["review"] = True
            start_str = str(row["slot_time"] or "00:00").split("-")[0].strip()
            smin = 0
            if ":" in start_str:
                try:
                    hh, mm = start_str.split(":")[:2]
                    smin = int(hh) * 60 + int(mm[:2])
                except ValueError:
                    smin = 0
            is_early = row["kind"] == "venue" and 360 <= smin < 600
            is_night = row["kind"] == "venue" and smin >= 1140
            if is_early:
                bk["early"] = True
            if is_night:
                bk["night"] = True
            if str(row["booking_date"] or "").startswith(month_prefix):
                factor = sport_intensity.get(sp, 1.2)
                bk["monthly_load"] += (dur / 60.0) * factor * (1.08 if (is_early or is_night) else 1.0)

        def mask_public_name(raw_name: str, is_self: bool) -> str:
            clean = sanitize_text(raw_name or "Athlete", max_len=40)
            if is_self:
                return clean
            parts = [re.sub(r"[^A-Za-z0-9]", "", p) for p in clean.split()]
            parts = [p for p in parts if p]
            if len(parts) >= 2:
                return f"{parts[0]} {parts[1][0].upper()}."
            return parts[0] if parts else "Athlete"

        def tier_for_xp(xp_val: int) -> str:
            if xp_val >= 2800:
                return "Indore Elite"
            if xp_val >= 1600:
                return "City Legend"
            if xp_val >= 800:
                return "Contender"
            if xp_val >= 300:
                return "Regular"
            return "Rookie"

        entries = []
        for bk in buckets.values():
            if bk["matches"] == 0 and not bk["is_me"]:
                continue
            prof = bk["profile"]
            p_sport = prof.get("primary_sport") or (next(iter(bk["sports"]), "Football"))
            if sport_filter and sport_filter != "All":
                if p_sport != sport_filter and sport_filter not in bk["sports"]:
                    if not bk["is_me"]:
                        continue
            hours = round(bk["minutes"] / 60.0, 1)
            badges_cnt = sum([
                1 if bk["early"] else 0,
                1 if bk["night"] else 0,
                1 if bk["squad"] else 0,
                1 if bk["event"] else 0,
                1 if len(bk["sports"]) >= 2 else 0,
                1 if bk["review"] else 0,
            ])
            xp = bk["matches"] * 100 + int(round(hours * 60)) + badges_cnt * 150
            strain = round(21.0 * (1.0 - math.exp(-0.22 * bk["monthly_load"])), 1) if bk["monthly_load"] > 0 else 0.0
            entries.append({
                "name": mask_public_name(bk["raw_name"], bk["is_me"]),
                "handle": prof.get("handle") or "",
                "jersey_number": prof.get("jersey_number") or "",
                "primary_sport": p_sport,
                "archetype": prof.get("archetype") or "Playmaker",
                "card_skin": prof.get("card_skin") or "classic",
                "avatar_color": prof.get("avatar_color") or "emerald",
                "featured_badge": prof.get("featured_badge") or "",
                "matches": bk["matches"],
                "hours": hours,
                "strain": min(21.0, strain),
                "xp": xp,
                "tier": tier_for_xp(xp),
                "badges_count": badges_cnt,
                "is_me": bk["is_me"],
            })

        entries.sort(key=lambda e: (e["xp"], e["strain"], e["matches"], 1 if e["is_me"] else 0), reverse=True)
        you = None
        for idx, e in enumerate(entries, start=1):
            e["rank"] = idx
            if e["is_me"]:
                you = e

        self._send_json(
            HTTPStatus.OK,
            {
                "leaders": entries[:15],
                "total_players": len(entries),
                "you": you,
                "sport": sport_filter or "All",
            },
        )

    def _auth_send_otp(self, conn, data: dict) -> None:
        ip = self._client_ip()
        phone = re.sub(r"\D", "", str(data.get("phone") or ""))[-10:]
        if len(phone) != 10:
            self._send_error_json(HTTPStatus.BAD_REQUEST, "Enter a valid 10-digit mobile number.")
            return
        if not check_rate_limit("otp_send_ip", ip, 20, 600) or not check_rate_limit("otp_send_phone", phone, 5, 600):
            self._send_error_json(HTTPStatus.TOO_MANY_REQUESTS, "Too many OTP requests. Please wait a few minutes and try again.")
            return
        role = self._resolve_user_role(conn, phone)
        existing = conn.execute("SELECT name FROM users WHERE phone = ?", (phone,)).fetchone()

        if role in ("admin", "owner", "organizer"):
            self._send_json(
                HTTPStatus.OK,
                {
                    "sent": True,
                    "phone": phone,
                    "is_existing_user": bool(existing),
                    "existing_name": existing["name"] if existing else "",
                    "requires_passcode": True,
                    "role_hint": role,
                    "live_sms": False,
                },
            )
            return

        code = csprng_digits(6)
        now_iso = now_ist().isoformat(timespec="seconds")
        conn.execute(
            "INSERT OR REPLACE INTO otp_codes (phone, code, attempts, created_at) VALUES (?, ?, 0, ?)",
            (phone, hash_secret(code), now_iso),
        )
        conn.commit()
        delivered_live, sms_note = send_sms_otp(phone, code)
        log_notification(
            conn,
            "player",
            phone,
            "SMS",
            "PlayPass Login OTP",
            f"Verification OTP dispatched ({sms_note})." if delivered_live else "OTP generated (Quick Verify mode).",
        )
        conn.commit()
        payload = {
            "sent": True,
            "phone": phone,
            "is_existing_user": bool(existing),
            "existing_name": existing["name"] if existing else "",
            "requires_passcode": False,
            "live_sms": delivered_live,
            "delivery_note": sms_note,
        }
        if not delivered_live and not razorpay_is_live_mode():
            payload["demo_otp"] = code
        self._send_json(HTTPStatus.OK, payload)

    def _auth_verify_otp(self, conn, data: dict) -> None:
        ip = self._client_ip()
        phone = re.sub(r"\D", "", str(data.get("phone") or ""))[-10:]
        code = str(data.get("passcode") or data.get("code") or "").strip()[:128]
        name = sanitize_text(data.get("name") or "", max_len=80)
        if len(phone) != 10:
            self._send_error_json(HTTPStatus.BAD_REQUEST, "Enter a valid 10-digit mobile number.")
            return
        if not check_rate_limit("otp_verify_ip", ip, 15, 600) or not check_rate_limit("otp_verify_phone", phone, 6, 600):
            self._send_error_json(HTTPStatus.TOO_MANY_REQUESTS, "Too many verification attempts. Please wait 10 minutes.")
            return
        role = self._resolve_user_role(conn, phone)

        if role == "admin":
            env_admin = os.environ.get("ADMIN_PASSCODE_HASH", "").strip() or os.environ.get("ADMIN_PASSCODE", "").strip()
            if not env_admin:
                self._send_error_json(HTTPStatus.SERVICE_UNAVAILABLE, "ADMIN_PASSCODE must be configured on the server.")
                return
            if not verify_secret(code, env_admin):
                self._send_error_json(HTTPStatus.UNAUTHORIZED, "Invalid Admin Passcode.")
                return
        elif role == "owner":
            owner_rows = conn.execute("SELECT owner_pin FROM venues WHERE owner_phone = ? AND approval_status = 'approved'", (phone,)).fetchall()
            valid_pins = [str(r["owner_pin"] or "").strip() for r in owner_rows if str(r["owner_pin"] or "").strip()]
            env_owner_pin = os.environ.get("OWNER_PASSCODE_HASH", "").strip() or os.environ.get("OWNER_PASSCODE", "").strip()
            if env_owner_pin:
                valid_pins.append(env_owner_pin)
            if not code or not any(verify_secret(code, p) for p in valid_pins):
                self._send_error_json(HTTPStatus.UNAUTHORIZED, "Invalid Turf Owner PIN. Contact PlayPass Admin for your 6-digit PIN.")
                return
        elif role == "organizer":
            org_rows = conn.execute("SELECT organizer_pin FROM events WHERE organizer_phone = ? AND COALESCE(approval_status, 'approved') = 'approved'", (phone,)).fetchall()
            valid_pins = [str(r["organizer_pin"] or "").strip() for r in org_rows if str(r["organizer_pin"] or "").strip()]
            env_org_pin = os.environ.get("ORGANIZER_PASSCODE_HASH", "").strip() or os.environ.get("ORGANIZER_PASSCODE", "").strip()
            if env_org_pin:
                valid_pins.append(env_org_pin)
            if not code or not any(verify_secret(code, p) for p in valid_pins):
                self._send_error_json(HTTPStatus.UNAUTHORIZED, "Invalid Event Organizer PIN. Contact PlayPass Admin for your 6-digit PIN.")
                return
        else:
            row = conn.execute("SELECT code, attempts, created_at FROM otp_codes WHERE phone = ?", (phone,)).fetchone()
            if not row:
                self._send_error_json(HTTPStatus.UNAUTHORIZED, "Verification code missing or expired. Request a new OTP.")
                return
            if int(row["attempts"] or 0) >= 5:
                conn.execute("DELETE FROM otp_codes WHERE phone = ?", (phone,))
                conn.commit()
                self._send_error_json(HTTPStatus.TOO_MANY_REQUESTS, "Too many wrong OTP attempts. Request a new OTP.")
                return
            try:
                created_dt = datetime.fromisoformat(row["created_at"])
                if (now_ist() - created_dt).total_seconds() > 600:
                    conn.execute("DELETE FROM otp_codes WHERE phone = ?", (phone,))
                    conn.commit()
                    self._send_error_json(HTTPStatus.UNAUTHORIZED, "Verification code expired. Please request a fresh OTP.")
                    return
            except Exception:
                pass
            if not verify_secret(code, str(row["code"] or "")):
                conn.execute("UPDATE otp_codes SET attempts = attempts + 1 WHERE phone = ?", (phone,))
                conn.commit()
                self._send_error_json(HTTPStatus.UNAUTHORIZED, "Invalid verification code.")
                return

        user = conn.execute("SELECT * FROM users WHERE phone = ?", (phone,)).fetchone()
        now_iso = now_ist().isoformat(timespec="seconds")
        if not user:
            if not name:
                name = f"Player {phone[-4:]}"
            cur = conn.execute(
                "INSERT INTO users (phone, name, auth_provider, role, created_at) VALUES (?, ?, 'phone_otp', ?, ?)",
                (phone, name, role, now_iso),
            )
            user = conn.execute("SELECT * FROM users WHERE id = ?", (cur.lastrowid,)).fetchone()
        else:
            if name and name != user["name"]:
                conn.execute("UPDATE users SET name = ?, role = ? WHERE id = ?", (name, role, user["id"]))
            elif user["role"] != role:
                conn.execute("UPDATE users SET role = ? WHERE id = ?", (role, user["id"]))
            user = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()

        conn.execute("DELETE FROM otp_codes WHERE phone = ?", (phone,))
        conn.commit()
        self._issue_session_response(user)

    def _auth_google(self, conn, data: dict) -> None:
        if not check_rate_limit("auth_google", self._client_ip(), 15, 600):
            self._send_error_json(HTTPStatus.TOO_MANY_REQUESTS, "Too many sign-in attempts. Please wait a few minutes.")
            return
        id_token = str(data.get("id_token") or data.get("credential") or "").strip()
        if not os.environ.get("GOOGLE_CLIENT_ID", "").strip():
            self._send_error_json(
                HTTPStatus.NOT_IMPLEMENTED,
                "Google Sign-In is disabled until GOOGLE_CLIENT_ID is configured. Please sign in with mobile OTP.",
            )
            return
        info = verify_google_id_token(id_token)
        if not info:
            self._send_error_json(HTTPStatus.UNAUTHORIZED, "Invalid or unverified Google ID token.")
            return
        email = str(info.get("email") or "").strip().lower()
        name = str(info.get("name") or email.split("@")[0] or "Player").strip()[:80]
        # Never match existing staff/owner phone accounts blindly; bind cleanly by deterministic SHA-256 Google email key
        g_key = f"g_{hashlib.sha256(email.encode('utf-8')).hexdigest()[:12]}"
        user = conn.execute("SELECT * FROM users WHERE phone = ?", (g_key,)).fetchone()
        now_iso = now_ist().isoformat(timespec="seconds")
        if not user:
            cur = conn.execute(
                "INSERT INTO users (phone, name, auth_provider, role, created_at) VALUES (?, ?, 'google', 'player', ?)",
                (g_key, name, now_iso),
            )
            user = conn.execute("SELECT * FROM users WHERE id = ?", (cur.lastrowid,)).fetchone()
        conn.commit()
        self._issue_session_response(user)

    # ---------- SERVER-SIDE BOOKING QUOTE + RAZORPAY PAYMENTS ----------
    def _validate_booking_date_and_slot(
        self,
        booking_date: str,
        raw_slot_time: str,
        duration_mins: int,
        open_hours: str,
        allow_started_today: bool = False,
    ) -> tuple:
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(booking_date or "")):
            raise ValueError("Invalid booking date format (expected YYYY-MM-DD).")
        try:
            b_date = datetime.strptime(booking_date, "%Y-%m-%d").date()
        except ValueError:
            raise ValueError("Invalid calendar booking date.")
        now_dt = now_ist()
        today = now_dt.date()
        if b_date < today:
            raise ValueError("Cannot book a date in the past.")
        if b_date > today + timedelta(days=120):
            raise ValueError("Bookings are open up to 120 days in advance.")
        req_start, _ = parse_slot_range(raw_slot_time)
        req_end = req_start + duration_mins
        close_min = parse_close_hour(open_hours) * 60
        if req_start < 5 * 60 or req_end > min(24 * 60, close_min):
            raise ValueError(f"{duration_mins}-minute booking extends past closing hours.")
        if b_date == today:
            now_min = now_dt.hour * 60 + now_dt.minute
            if allow_started_today:
                if req_end <= now_min:
                    raise ValueError("That slot has already ended today.")
            elif req_start <= now_min:
                raise ValueError("Cannot book a time slot that has already started.")
        return b_date, req_start, req_end

    def _compute_booking_quote(self, conn, data: dict) -> dict:
        """Authoritatively compute booking pricing on the server from DB state (never trust client amounts)."""
        kind = str(data.get("kind") or "venue").strip()
        payment_method = str(data.get("payment_method") or "GPay (UPI Intent)").strip()
        is_pay_at_venue = "Pay at Venue" in payment_method
        is_direct_upi = "Direct UPI" in payment_method
        rzp_live = razorpay_enabled()
        rzp_active = rzp_live or get_payment_mode() == "razorpay_sandbox"
        conv_fee = get_convenience_fee() if (rzp_active and not is_pay_at_venue and not is_direct_upi) else 0

        if kind == "venue":
            venue_id = int(data["venue_id"])
            court_id = int(data["court_id"])
            booking_date = str(data["booking_date"])
            raw_slot_time = str(data["slot_time"])
            duration_mins = normalize_duration_mins(data.get("duration_mins"), data.get("duration_hours"))
            pay_mode = "advance" if data.get("pay_mode") == "advance" else "full"
            venue = conn.execute("SELECT * FROM venues WHERE id = ? AND approval_status = 'approved'", (venue_id,)).fetchone()
            court = conn.execute("SELECT * FROM courts WHERE id = ? AND venue_id = ?", (court_id, venue_id)).fetchone()
            if not venue or not court:
                raise ValueError("Approved venue or court not found.")
            _, req_start, _ = self._validate_booking_date_and_slot(
                booking_date, raw_slot_time, duration_mins, venue["open_hours"]
            )
            slot_amount = compute_range_price(
                venue["price_per_hour"], venue["peak_price_per_hour"], court["price_modifier"], req_start, duration_mins
            )
            if is_pay_at_venue:
                return {"slot_amount": slot_amount, "total_amount": 0, "due_at_venue": slot_amount, "convenience_fee": 0}
            if is_direct_upi:
                paid_slot = int(round(slot_amount * 0.25 / 10.0) * 10) if pay_mode == "advance" else slot_amount
                return {"slot_amount": slot_amount, "total_amount": paid_slot, "due_at_venue": slot_amount - paid_slot, "convenience_fee": 0}
            paid_slot = int(round(slot_amount * 0.25 / 10.0) * 10) if pay_mode == "advance" else slot_amount
            return {
                "slot_amount": slot_amount,
                "total_amount": paid_slot + conv_fee,
                "due_at_venue": slot_amount - paid_slot,
                "convenience_fee": conv_fee,
            }
        elif kind == "event":
            event_id = int(data["event_id"])
            tickets = max(1, min(20, int(data.get("spots_booked") or 1)))
            ev = conn.execute("SELECT * FROM events WHERE id = ? AND COALESCE(approval_status, 'approved') = 'approved'", (event_id,)).fetchone()
            if not ev:
                raise ValueError("Approved event not found.")
            cat_id = data.get("category_id")
            cat_row = (
                conn.execute("SELECT * FROM event_categories WHERE id = ? AND event_id = ?", (int(cat_id), event_id)).fetchone()
                if cat_id
                else conn.execute("SELECT * FROM event_categories WHERE event_id = ? ORDER BY id ASC LIMIT 1", (event_id,)).fetchone()
            )
            unit_price = max(0, int(cat_row["price"] if cat_row else ev["price"]))
            slot_amount = unit_price * tickets
            roster_count = max(1, min(14, int(data.get("roster_count") or tickets)))
            split_mode = str(data.get("split_mode") or "captain_pays").strip()
            if ev["category"] == "Competition" and split_mode == "split_per_player" and roster_count > 1 and slot_amount > 0:
                per_share = int(round((slot_amount / roster_count) / 10.0) * 10)
                paid_now_slot = max(min(slot_amount, 100), per_share)
            else:
                paid_now_slot = slot_amount
            if is_pay_at_venue:
                return {"slot_amount": slot_amount, "total_amount": 0, "due_at_venue": slot_amount, "convenience_fee": 0}
            return {
                "slot_amount": slot_amount,
                "total_amount": paid_now_slot + (conv_fee if slot_amount > 0 else 0),
                "due_at_venue": max(0, slot_amount - paid_now_slot),
                "convenience_fee": conv_fee if slot_amount > 0 else 0,
            }
        raise ValueError("Unsupported booking kind")

    def _payments_create_order(self, conn, data: dict) -> None:
        if not check_rate_limit("create_order", self._client_ip(), 25, 600):
            self._send_error_json(HTTPStatus.TOO_MANY_REQUESTS, "Too many payment attempts. Please wait a minute.")
            return
        booking_data = data.get("booking") if isinstance(data.get("booking"), dict) else None
        if booking_data:
            try:
                quote = self._compute_booking_quote(conn, booking_data)
                amount_inr = quote["total_amount"]
            except (KeyError, ValueError) as exc:
                self._send_error_json(HTTPStatus.BAD_REQUEST, str(exc))
                return
        elif razorpay_enabled():
            self._send_error_json(HTTPStatus.BAD_REQUEST, "Booking details are required to create a verified Razorpay order.")
            return
        else:
            amount_inr = max(0, int(data.get("amount_inr") or 0))

        receipt = str(data.get("receipt") or f"pp_{random.randint(100000, 999999)}")
        notes = data.get("notes") if isinstance(data.get("notes"), dict) else {}

        if not razorpay_enabled() or amount_inr <= 0:
            self._send_json(
                HTTPStatus.OK,
                {
                    "live": False,
                    "order_id": f"order_sandbox_{random.randint(100000, 999999)}",
                    "amount": amount_inr * 100,
                    "currency": "INR",
                },
            )
            return
        try:
            order = create_razorpay_order(amount_inr, receipt, notes)
            self._send_json(
                HTTPStatus.OK,
                {
                    "live": True,
                    "key_id": os.environ["RAZORPAY_KEY_ID"],
                    "order_id": order["id"],
                    "amount": order["amount"],
                    "currency": order.get("currency", "INR"),
                },
            )
        except Exception as exc:
            print(f"[Razorpay create-order error] {exc}")
            self._send_error_json(HTTPStatus.BAD_GATEWAY, "Payment gateway unavailable right now. Please retry.")

    def _payments_verify_and_book(self, conn, data: dict) -> None:
        if not check_rate_limit("verify_pay", self._client_ip(), 25, 600):
            self._send_error_json(HTTPStatus.TOO_MANY_REQUESTS, "Too many payment verification attempts.")
            return
        order_id = str(data.get("razorpay_order_id") or "").strip()
        payment_id = str(data.get("razorpay_payment_id") or "").strip()
        signature = str(data.get("razorpay_signature") or "").strip()
        booking_payload = data.get("booking") if isinstance(data.get("booking"), dict) else dict(data)

        if razorpay_enabled():
            if not verify_razorpay_signature(order_id, payment_id, signature):
                self._send_error_json(HTTPStatus.UNAUTHORIZED, "Razorpay payment signature verification failed.")
                return
            dup = conn.execute(
                "SELECT id FROM bookings WHERE payment_ref = ? OR (gateway_order_id = ? AND gateway_order_id != '')",
                (payment_id, order_id),
            ).fetchone()
            if dup:
                self._send_error_json(HTTPStatus.CONFLICT, "This payment has already been applied to a booking.")
                return
            try:
                quote = self._compute_booking_quote(conn, booking_payload)
                rzp_pay = fetch_razorpay_payment(payment_id)
            except Exception as exc:
                print(f"[Razorpay verify fetch error] {exc}")
                self._send_error_json(HTTPStatus.BAD_GATEWAY, "Unable to confirm payment status with Razorpay. Please contact support with your payment ID.")
                return
            if rzp_pay.get("order_id") != order_id or rzp_pay.get("currency") != "INR":
                self._send_error_json(HTTPStatus.UNAUTHORIZED, "Razorpay order mismatch.")
                return
            allowed_statuses = ("captured",) if razorpay_is_live_mode() else ("captured", "authorized")
            if rzp_pay.get("status") not in allowed_statuses:
                self._send_error_json(HTTPStatus.PAYMENT_REQUIRED, "Razorpay payment was not captured.")
                return
            expected_paise = int(quote["total_amount"]) * 100
            if int(rzp_pay.get("amount") or 0) != expected_paise:
                self._send_error_json(HTTPStatus.UNAUTHORIZED, "Paid Razorpay amount does not match booking total.")
                return

        if payment_id:
            booking_payload["payment_ref_override"] = payment_id
        booking_payload["gateway_order_id"] = order_id
        self._create_booking(conn, booking_payload, verified_gateway=True)

    def _razorpay_webhook(self, conn, data: dict) -> None:
        sig = self.headers.get("X-Razorpay-Signature", "")
        raw_body = getattr(self, "_last_raw_body", b"")
        wh_secret = os.environ.get("RAZORPAY_WEBHOOK_SECRET", "").strip()
        if not wh_secret:
            self._send_error_json(HTTPStatus.SERVICE_UNAVAILABLE, "RAZORPAY_WEBHOOK_SECRET not configured.")
            return
        if not verify_webhook_signature(raw_body, sig):
            self._send_error_json(HTTPStatus.UNAUTHORIZED, "Invalid webhook signature")
            return
        event_name = str(data.get("event") or "payment.captured")
        pay_entity = ((data.get("payload") or {}).get("payment") or {}).get("entity") or {}
        ref_entity = ((data.get("payload") or {}).get("refund") or {}).get("entity") or {}
        if event_name == "payment.captured" and pay_entity:
            p_id = str(pay_entity.get("id") or "").strip()
            o_id = str(pay_entity.get("order_id") or "").strip()
            p_amt = int(pay_entity.get("amount") or 0)
            p_cur = str(pay_entity.get("currency") or "").strip().upper()
            p_status = str(pay_entity.get("status") or "").strip().lower()
            if (o_id or p_id) and p_cur == "INR" and p_status == "captured":
                conn.execute(
                    "UPDATE bookings SET payment_status = 'paid', status = CASE WHEN status = 'pending_owner' THEN 'confirmed' ELSE status END WHERE (gateway_order_id = ? OR payment_ref = ?) AND total_amount * 100 = ?",
                    (o_id, p_id, p_amt),
                )
        elif event_name in ("refund.processed", "refund.failed") and ref_entity:
            p_id = str(ref_entity.get("payment_id") or "").strip()
            new_r_stat = "processed" if event_name == "refund.processed" else "failed"
            if p_id:
                conn.execute("UPDATE bookings SET refund_status = ? WHERE payment_ref = ?", (new_r_stat, p_id))
        log_notification(conn, "admin", "Webhook", "Razorpay", f"Webhook · {event_name}", f"Verified gateway webhook payload: {event_name}")
        conn.commit()
        self._send_json(HTTPStatus.OK, {"received": True, "event": event_name})

    # ---------- DISCOVERY ----------
    def _get_venues(self, conn, query: dict) -> None:
        city = (query.get("city") or [""])[0].strip()
        sport = (query.get("sport") or [""])[0].strip()
        q = (query.get("q") or [""])[0].strip().lower()
        max_price_raw = (query.get("max_price") or [""])[0].strip()
        facility = (query.get("facility") or [""])[0].strip()
        time_bucket = (query.get("time_bucket") or [""])[0].strip()
        check_date = (query.get("date") or [now_ist().date().isoformat()])[0].strip()
        sort_by = (query.get("sort") or ["recommended"])[0].strip()
        try:
            user_lat = float((query.get("lat") or ["22.7244"])[0])
            user_lng = float((query.get("lng") or ["75.8839"])[0])
        except ValueError:
            user_lat, user_lng = 22.7244, 75.8839

        sql = "SELECT * FROM venues WHERE approval_status = 'approved'"
        params = []
        if city and city != "All":
            sql += " AND city = ?"
            params.append(city)
        if sport and sport != "All":
            sql += " AND sport = ?"
            params.append(sport)
        if max_price_raw.isdigit():
            sql += " AND price_per_hour <= ?"
            params.append(int(max_price_raw))
        sql += " ORDER BY rating DESC, id ASC"

        rows = conn.execute(sql, params).fetchall()
        purge_expired_holds(conn)
        courts_rows = conn.execute("SELECT * FROM courts ORDER BY id ASC").fetchall()
        courts_by_venue = {}
        for c in courts_rows:
            courts_by_venue.setdefault(c["venue_id"], []).append(dict(c))

        reviews_rows = conn.execute("SELECT * FROM reviews ORDER BY id DESC").fetchall()
        reviews_by_venue = {}
        for rv in reviews_rows:
            reviews_by_venue.setdefault(rv["venue_id"], []).append(dict(rv))

        booked_rows = conn.execute(
            "SELECT court_id, slot_time, duration_mins, booking_source, customer_name FROM bookings WHERE booking_date = ? AND kind = 'venue' AND status != 'cancelled'",
            (check_date,),
        ).fetchall()
        blocked_rows = conn.execute(
            "SELECT court_id, slot_time, reason FROM blocked_slots WHERE booking_date = ?",
            (check_date,),
        ).fetchall()
        hold_rows = conn.execute(
            "SELECT court_id, slot_time, duration_mins, session_id, expires_at FROM slot_holds WHERE booking_date = ?",
            (check_date,),
        ).fetchall()
        booked_by_court, blocked_by_court, held_by_court = build_interval_maps(
            booked_rows, blocked_rows, hold_rows
        )

        now_dt = now_ist()
        today_str = now_dt.date().isoformat()
        now_min = now_dt.hour * 60 + now_dt.minute

        if time_bucket == "now":
            target_slots = {
                s for s in TIME_SLOTS if (now_min + 15) <= parse_slot_range(s)[0] <= (now_min + 150)
            }
        elif time_bucket == "tonight":
            target_slots = TIME_BUCKET_SLOTS["night"]
        else:
            target_slots = TIME_BUCKET_SLOTS.get(time_bucket, set(TIME_SLOTS))

        required_facilities = [f.strip() for f in facility.split(",") if f.strip() and f.strip() != "All"]

        def venue_matches_facility(req_f, item_row, am_list):
            key = req_f.lower()
            if key == "floodlights":
                return "Floodlights" in am_list or "floodlight" in (item_row.get("lighting_spec") or "").lower()
            if key in ("rental gear", "equipment included"):
                return "Rental Gear" in am_list or "Equipment Included" in am_list
            if key in ("changing rooms", "showers"):
                return "Changing Rooms" in am_list or "Showers" in am_list
            if key == "cafe":
                name_low = (item_row.get("name") or "").lower()
                return "Cafe" in am_list or "cafe" in name_low or "club" in name_low
            return req_f in am_list

        result = []
        for r in rows:
            item = dict(r)
            if not matches_forgiving(q, [item["name"], item["area"], item["city"], item["sport"], item.get("description")]):
                continue

            amenities = json.loads(item["amenities"] or "[]")
            if any(not venue_matches_facility(req_f, item, amenities) for req_f in required_facilities):
                continue

            close_min = parse_close_hour(item.get("open_hours", "")) * 60
            v_courts = courts_by_venue.get(item["id"], [])
            open_count = 0
            next_open_slot = None
            next_open_price = None
            seen_hours = set()
            for slot in TIME_SLOTS:
                s_min, e_min = parse_slot_range(slot, 60)
                if check_date < today_str or (check_date == today_str and s_min <= now_min):
                    continue
                if e_min > close_min:
                    continue
                for c in v_courts:
                    if (
                        not find_overlap(booked_by_court, c["id"], s_min, e_min)
                        and not find_overlap(blocked_by_court, c["id"], s_min, e_min)
                        and not find_overlap(held_by_court, c["id"], s_min, e_min)
                    ):
                        if slot in target_slots and (c["id"], s_min // 60) not in seen_hours:
                            seen_hours.add((c["id"], s_min // 60))
                            open_count += 1
                        if next_open_slot is None and (slot in target_slots or time_bucket in ("", "All")):
                            next_open_slot = slot
                            next_open_price = compute_range_price(
                                item["price_per_hour"], item["peak_price_per_hour"], c["price_modifier"], s_min, 60
                            )

            if time_bucket and time_bucket != "All" and open_count == 0:
                continue

            item.pop("owner_pin", None)
            item["amenities"] = amenities
            item["specs"] = json.loads(item.get("specs") or "{}")
            dist = haversine_km(user_lat, user_lng, item["lat"], item["lng"])
            item["distance_km"] = dist
            item["travel_mins"] = max(4, round(dist * 3.1))
            item["courts"] = v_courts
            item["reviews"] = reviews_by_venue.get(item["id"], [])[:5]
            item["available_slots_count"] = open_count
            item["next_available_slot"] = next_open_slot
            item["next_available_price"] = next_open_price
            result.append(item)

        if sort_by == "price_asc":
            result.sort(key=lambda x: (x["price_per_hour"], -x["rating"]))
        elif sort_by == "price_desc":
            result.sort(key=lambda x: (-x["price_per_hour"], -x["rating"]))
        elif sort_by == "rating":
            result.sort(key=lambda x: (-x["rating"], -x["reviews_count"]))
        elif sort_by == "slots":
            result.sort(key=lambda x: (-x["available_slots_count"], -x["rating"]))
        elif sort_by == "distance":
            result.sort(key=lambda x: (x["distance_km"], -x["rating"]))
        else:
            result.sort(key=lambda x: (-(x["rating"] * 10 + min(x["available_slots_count"], 10) * 0.5), x["id"]))

        self._send_json(HTTPStatus.OK, {"venues": result, "date": check_date, "sort": sort_by})

    def _get_venue_slots(self, conn, venue_id: int, booking_date: str, session_id: str = "") -> None:
        venue = conn.execute("SELECT * FROM venues WHERE id = ?", (venue_id,)).fetchone()
        if not venue:
            self._send_error_json(HTTPStatus.NOT_FOUND, "Venue not found")
            return

        purge_expired_holds(conn)
        courts = conn.execute("SELECT * FROM courts WHERE venue_id = ? ORDER BY id ASC", (venue_id,)).fetchall()
        booked_rows = conn.execute(
            """
            SELECT court_id, slot_time, duration_mins, booking_source, customer_name, status FROM bookings
            WHERE venue_id = ? AND booking_date = ? AND kind = 'venue' AND status != 'cancelled'
            """,
            (venue_id, booking_date),
        ).fetchall()

        blocked_rows = conn.execute(
            """
            SELECT b.court_id, b.slot_time, b.reason
            FROM blocked_slots b
            JOIN courts c ON c.id = b.court_id
            WHERE c.venue_id = ? AND b.booking_date = ?
            """,
            (venue_id, booking_date),
        ).fetchall()

        hold_rows = conn.execute(
            """
            SELECT h.court_id, h.slot_time, h.duration_mins, h.session_id, h.expires_at
            FROM slot_holds h
            JOIN courts c ON c.id = h.court_id
            WHERE c.venue_id = ? AND h.booking_date = ?
            """,
            (venue_id, booking_date),
        ).fetchall()
        booked_by_court, blocked_by_court, held_by_court = build_interval_maps(
            booked_rows, blocked_rows, hold_rows, exclude_session_id=session_id
        )

        close_min = parse_close_hour(venue["open_hours"]) * 60
        now_dt = now_ist()
        today_str = now_dt.date().isoformat()
        now_min = now_dt.hour * 60 + now_dt.minute

        def is_range_free(cid: int, req_s: int, req_e: int) -> bool:
            if req_e > close_min:
                return False
            return (
                not find_overlap(booked_by_court, cid, req_s, req_e)
                and not find_overlap(blocked_by_court, cid, req_s, req_e)
                and not find_overlap(held_by_court, cid, req_s, req_e)
            )

        courts_payload = []
        for c in courts:
            slots_payload = []
            for slot in TIME_SLOTS:
                s_min, e_min = parse_slot_range(slot, 60)
                price_60 = compute_range_price(
                    venue["price_per_hour"], venue["peak_price_per_hour"], c["price_modifier"], s_min, 60
                )
                bk_hit = find_overlap(booked_by_court, c["id"], s_min, e_min)
                blk_hit = find_overlap(blocked_by_court, c["id"], s_min, e_min)
                hold_hit = find_overlap(held_by_court, c["id"], s_min, e_min)

                if booking_date < today_str or (booking_date == today_str and s_min <= now_min):
                    status = "past"
                    meta = {"reason": "Not available"}
                elif e_min > close_min:
                    status = "closed"
                    meta = {"reason": "Closed"}
                elif blk_hit:
                    status = "blocked"
                    meta = {"reason": blk_hit}
                elif bk_hit:
                    status = "walkin" if bk_hit["booking_source"] == "walkin" else "booked"
                    meta = {"source": bk_hit["booking_source"], "booking_status": bk_hit["status"]}
                elif hold_hit:
                    status = "held"
                    meta = {"reason": "Held in checkout", "expires_at": hold_hit["expires_at"]}
                else:
                    status = "available"
                    meta = {}

                can_90 = status == "available" and is_range_free(c["id"], s_min, s_min + 90)
                can_120 = status == "available" and is_range_free(c["id"], s_min, s_min + 120)
                slots_payload.append(
                    {
                        "slot_time": slot,
                        "start_label": f"{s_min // 60:02d}:{s_min % 60:02d}",
                        "price": price_60,
                        "is_peak": 18 * 60 <= s_min < 22 * 60,
                        "status": status,
                        "meta": meta,
                        "can_90min": can_90,
                        "price_90min": compute_range_price(
                            venue["price_per_hour"], venue["peak_price_per_hour"], c["price_modifier"], s_min, 90
                        )
                        if can_90
                        else None,
                        "can_120min": can_120,
                        "price_120min": compute_range_price(
                            venue["price_per_hour"], venue["peak_price_per_hour"], c["price_modifier"], s_min, 120
                        )
                        if can_120
                        else None,
                    }
                )
            c_dict = dict(c)
            c_dict["slots"] = slots_payload
            courts_payload.append(c_dict)

        self._send_json(HTTPStatus.OK, {"venue_id": venue_id, "date": booking_date, "courts": courts_payload})

    def _get_events(self, conn, query: dict) -> None:
        city = (query.get("city") or [""])[0].strip()
        sport = (query.get("sport") or [""])[0].strip()
        q = (query.get("q") or [""])[0].strip().lower()

        sql = "SELECT * FROM events WHERE COALESCE(approval_status, 'approved') = 'approved'"
        params = []
        if city and city != "All":
            sql += " AND city = ?"
            params.append(city)
        if sport and sport != "All":
            sql += " AND sport = ?"
            params.append(sport)
        sql += " ORDER BY event_date ASC, id ASC"

        rows = [
            dict(r)
            for r in conn.execute(sql, params).fetchall()
            if matches_forgiving(q, [r["title"], r["venue_name"], r["sport"], r["category"], r["description"]])
        ]
        cats_rows = conn.execute("SELECT * FROM event_categories ORDER BY price ASC, id ASC").fetchall()
        cats_by_event = {}
        for c in cats_rows:
            cd = dict(c)
            cd["spots_left"] = max(0, cd["capacity"] - cd["sold"])
            cats_by_event.setdefault(cd["event_id"], []).append(cd)

        for r in rows:
            r.pop("organizer_pin", None)
            r["tickets_left"] = max(0, r["total_tickets"] - r["tickets_sold"])
            r["highlights"] = json.loads(r.get("highlights") or "[]")
            r["details"] = json.loads(r.get("details") or "{}")
            r["categories"] = cats_by_event.get(r["id"], [])
        self._send_json(HTTPStatus.OK, {"events": rows})

    def _get_event_organizer(self, conn, event_id: int, query: dict) -> None:
        user = self._require_role(conn, ("organizer", "owner", "admin"))
        if not user:
            return
        if not self._organizer_owns_event(conn, user, event_id):
            self._send_error_json(HTTPStatus.FORBIDDEN, "You can only view registrations for your own events.")
            return
        ev = conn.execute("SELECT * FROM events WHERE id = ?", (event_id,)).fetchone()
        if not ev:
            self._send_error_json(HTTPStatus.NOT_FOUND, "Event not found")
            return
        cat_filter = (query.get("category_id") or [""])[0].strip()
        cats = [dict(c) for c in conn.execute("SELECT * FROM event_categories WHERE event_id = ? ORDER BY id ASC", (event_id,)).fetchall()]
        sql = """
            SELECT er.*, b.status AS booking_status, b.total_amount AS paid_amount,
                   b.amount_due_at_venue AS due_at_desk, b.payment_method
            FROM event_registrations er
            LEFT JOIN bookings b ON b.id = er.booking_id
            WHERE er.event_id = ?
        """
        params = [event_id]
        if cat_filter.isdigit():
            sql += " AND er.category_id = ?"
            params.append(int(cat_filter))
        sql += " ORDER BY er.id DESC"
        regs = [dict(r) for r in conn.execute(sql, params).fetchall()]

        tshirt_totals = {"XS": 0, "S": 0, "M": 0, "L": 0, "XL": 0, "XXL": 0}
        all_regs = conn.execute("SELECT tshirt_size FROM event_registrations WHERE event_id = ?", (event_id,)).fetchall()
        for r in all_regs:
            sz = (r["tshirt_size"] or "M").upper()
            tshirt_totals[sz] = tshirt_totals.get(sz, 0) + 1

        ev_dict = dict(ev)
        ev_dict.pop("organizer_pin", None)
        ev_dict["details"] = json.loads(ev_dict.get("details") or "{}")
        self._send_json(
            HTTPStatus.OK,
            {
                "event": ev_dict,
                "categories": cats,
                "registrations": regs,
                "tshirt_totals": tshirt_totals,
            },
        )

    def _get_event_participants_csv(self, conn, event_id: int) -> None:
        user = self._require_role(conn, ("organizer", "owner", "admin"))
        if not user:
            return
        if not self._organizer_owns_event(conn, user, event_id):
            self._send_error_json(HTTPStatus.FORBIDDEN, "You can only export participants for your own events.")
            return
        regs = conn.execute(
            "SELECT booking_code, bib_number, category_name, participant_name, age, gender, phone, email, emergency_contact, blood_group, tshirt_size, entry_type, skill_level, team_name, roster_count, waiver_signature, waiver_timestamp, approval_status, payment_status FROM event_registrations WHERE event_id = ? ORDER BY id ASC",
            (event_id,),
        ).fetchall()
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow([
            "Booking Code", "Bib / Team ID", "Category", "Participant / Captain", "Age", "Gender",
            "Phone", "Email", "Emergency Contact", "Blood Group", "T-Shirt Size", "Entry Type",
            "Skill Level", "Team Name", "Roster Count", "Waiver Signed By", "Waiver Time",
            "Approval Status", "Payment Status",
        ])
        for r in regs:
            writer.writerow([csv_safe_cell(x) for x in list(r)])
        body = buf.getvalue().encode("utf-8")
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", "text/csv; charset=utf-8")
        self.send_header("Content-Disposition", f'attachment; filename="event-{event_id}-participants.csv"')
        self.send_header("Content-Length", str(len(body)))
        self._send_security_headers()
        self.end_headers()
        self.wfile.write(body)

    # ---------- SLOT HOLDS & GROUP SPLITS ----------
    def _hold_slot(self, conn, data: dict) -> None:
        if not check_rate_limit("hold_slot", self._client_ip(), 35, 600):
            self._send_error_json(HTTPStatus.TOO_MANY_REQUESTS, "Too many slot lock attempts. Please wait a minute.")
            return
        try:
            court_id = int(data["court_id"])
            booking_date = str(data["booking_date"])
            slot_time = str(data["slot_time"])
            duration_mins = normalize_duration_mins(data.get("duration_mins"), data.get("duration_hours"))
            session_id = str(data.get("session_id") or "").strip()[:64] or "anon"
            req_start, _ = parse_slot_range(slot_time)
            req_end = req_start + duration_mins
            hold_slot_str = format_slot_range(req_start, duration_mins)
        except (KeyError, ValueError):
            self._send_error_json(HTTPStatus.BAD_REQUEST, "court_id, booking_date and slot_time are required.")
            return

        court_row = conn.execute(
            "SELECT c.id, v.open_hours FROM courts c JOIN venues v ON v.id = c.venue_id WHERE c.id = ?",
            (court_id,),
        ).fetchone()
        if not court_row:
            self._send_error_json(HTTPStatus.NOT_FOUND, "Court not found.")
            return
        try:
            self._validate_booking_date_and_slot(
                booking_date, slot_time, duration_mins, court_row["open_hours"]
            )
        except ValueError as exc:
            self._send_error_json(HTTPStatus.CONFLICT, str(exc))
            return

        now_dt = now_ist()
        now_iso = now_dt.isoformat(timespec="seconds")
        expires_iso = (now_dt + timedelta(minutes=5)).isoformat(timespec="seconds")
        conn.execute("BEGIN IMMEDIATE")
        try:
            purge_expired_holds(conn)
            booked_rows = conn.execute(
                "SELECT court_id, slot_time, duration_mins FROM bookings WHERE court_id = ? AND booking_date = ? AND kind = 'venue' AND status != 'cancelled'",
                (court_id, booking_date),
            ).fetchall()
            blocked_rows = conn.execute(
                "SELECT court_id, slot_time, reason FROM blocked_slots WHERE court_id = ? AND booking_date = ?",
                (court_id, booking_date),
            ).fetchall()
            hold_rows = conn.execute(
                "SELECT court_id, slot_time, duration_mins, session_id, expires_at FROM slot_holds WHERE court_id = ? AND booking_date = ?",
                (court_id, booking_date),
            ).fetchall()
            booked_map, blocked_map, held_map = build_interval_maps(
                booked_rows, blocked_rows, hold_rows, exclude_session_id=session_id
            )

            if find_overlap(booked_map, court_id, req_start, req_end) or find_overlap(blocked_map, court_id, req_start, req_end):
                conn.execute("ROLLBACK")
                self._send_error_json(HTTPStatus.CONFLICT, "This slot range was just booked or blocked. Please pick another time.")
                return

            if find_overlap(held_map, court_id, req_start, req_end):
                conn.execute("ROLLBACK")
                self._send_error_json(HTTPStatus.CONFLICT, "Another player is currently checking out an overlapping time. Try another slot or check back in 5 minutes.")
                return

            conn.execute(
                "DELETE FROM slot_holds WHERE court_id = ? AND booking_date = ? AND session_id = ?",
                (court_id, booking_date, session_id),
            )
            conn.execute(
                """
                INSERT INTO slot_holds (court_id, booking_date, slot_time, session_id, expires_at, created_at, duration_mins)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(court_id, booking_date, slot_time)
                DO UPDATE SET session_id = excluded.session_id, expires_at = excluded.expires_at, duration_mins = excluded.duration_mins
                """,
                (court_id, booking_date, hold_slot_str, session_id, expires_iso, now_iso, duration_mins),
            )
            conn.execute("COMMIT")
            self._send_json(HTTPStatus.OK, {"held": True, "slot_time": hold_slot_str, "duration_mins": duration_mins, "expires_at": expires_iso, "hold_seconds": 300})
        except Exception as exc:
            conn.execute("ROLLBACK")
            print(f"[Hold slot error] {exc}")
            self._send_error_json(HTTPStatus.INTERNAL_SERVER_ERROR, "Could not hold slot right now.")

    def _get_booking_splits(self, conn, booking_id: int) -> None:
        b = conn.execute("SELECT id, user_id, customer_phone, booking_code FROM bookings WHERE id = ?", (booking_id,)).fetchone()
        if not b or not self._user_can_access_booking(conn, b):
            self._send_error_json(HTTPStatus.FORBIDDEN, "Not authorized to access this booking's split details.")
            return
        rows = [
            dict(r)
            for r in conn.execute(
                "SELECT * FROM booking_splits WHERE booking_id = ? ORDER BY id ASC", (booking_id,)
            ).fetchall()
        ]
        self._send_json(HTTPStatus.OK, {"splits": rows})

    def _upsert_booking_split(self, conn, booking_id: int, data: dict) -> None:
        if not check_rate_limit("booking_split", self._client_ip(), 30, 600):
            self._send_error_json(HTTPStatus.TOO_MANY_REQUESTS, "Too many split updates. Please wait briefly.")
            return
        b = conn.execute("SELECT id, user_id, customer_phone, booking_code FROM bookings WHERE id = ?", (booking_id,)).fetchone()
        if not b or not self._user_can_access_booking(conn, b):
            self._send_error_json(HTTPStatus.FORBIDDEN, "Not authorized to modify this booking's splits.")
            return
        action = sanitize_text(data.get("action") or "add", max_len=20)
        if action == "toggle":
            split_id = int(data.get("split_id") or 0)
            row = conn.execute(
                "SELECT * FROM booking_splits WHERE id = ? AND booking_id = ?", (split_id, booking_id)
            ).fetchone()
            if not row:
                self._send_error_json(HTTPStatus.NOT_FOUND, "Split member not found.")
                return
            next_status = "pending" if row["status"] == "paid" else "paid"
            conn.execute("UPDATE booking_splits SET status = ? WHERE id = ?", (next_status, split_id))
            conn.commit()
            self._get_booking_splits(conn, booking_id)
            return

        player_name = sanitize_text(data.get("player_name") or "", max_len=80)
        phone = sanitize_text(data.get("phone") or "", max_len=20)
        share_amount = max(1, min(100000, int(data.get("share_amount") or 100)))
        if not player_name:
            self._send_error_json(HTTPStatus.BAD_REQUEST, "Player name is required.")
            return
        now_iso = now_ist().isoformat(timespec="seconds")
        conn.execute(
            "INSERT INTO booking_splits (booking_id, player_name, phone, share_amount, status, created_at) VALUES (?, ?, ?, ?, 'pending', ?)",
            (booking_id, player_name, phone, share_amount, now_iso),
        )
        conn.commit()
        self._get_booking_splits(conn, booking_id)

    def _get_bookings(self, conn, query: dict) -> None:
        user = self._extract_session_user(conn)
        guest_codes = self._extract_guest_booking_codes(query)
        sql = """
            SELECT b.*,
                   v.name AS venue_name, v.area AS venue_area, v.city AS venue_city,
                   v.sport AS venue_sport, v.cancellation_policy,
                   v.owner_name, v.owner_phone, v.owner_upi_id,
                   c.name AS court_name,
                   e.title AS event_title, e.venue_name AS event_venue, e.city AS event_city,
                   e.organizer_phone, e.organizer_upi_id,
                   er.bib_number, er.category_name, er.tshirt_size, er.team_name, er.approval_status AS reg_approval,
                   rv.rating AS user_rating, rv.comment AS user_review
            FROM bookings b
            LEFT JOIN venues v ON v.id = b.venue_id
            LEFT JOIN courts c ON c.id = b.court_id
            LEFT JOIN events e ON e.id = b.event_id
            LEFT JOIN event_registrations er ON er.booking_id = b.id
            LEFT JOIN reviews rv ON rv.booking_id = b.id
            WHERE 1=1
        """
        params = []
        if user and user.get("role") == "admin":
            pass
        else:
            clauses = []
            if user:
                clauses.append("b.user_id = ?")
                params.append(int(user["id"]))
                u_phone = re.sub(r"\D", "", str(user.get("phone") or ""))[-10:]
                if u_phone:
                    clauses.append("b.customer_phone = ?")
                    params.append(u_phone)
            if guest_codes:
                ph = ",".join("?" for _ in guest_codes)
                clauses.append(f"b.booking_code IN ({ph})")
                params.extend(sorted(guest_codes))
            if not clauses:
                self._send_json(HTTPStatus.OK, {"bookings": []})
                return
            sql += " AND (" + " OR ".join(clauses) + ")"
        sql += " ORDER BY b.id DESC"
        rows = conn.execute(sql, params).fetchall()
        out = []
        for r in rows:
            item = dict(r)
            item["guest_token"] = create_guest_pass_token(item["booking_code"])
            out.append(item)
        self._send_json(HTTPStatus.OK, {"bookings": out})

    def _get_notifications(self, conn, query: dict) -> None:
        user = self._extract_session_user(conn)
        if not user:
            self._send_json(HTTPStatus.OK, {"notifications": []})
            return
        role = user.get("role", "player")
        req_role = (query.get("role") or ["all"])[0].strip()
        sql = "SELECT * FROM notifications"
        params = []
        if role == "admin":
            if req_role != "all":
                sql += " WHERE recipient_role = ?"
                params.append(req_role)
        elif role == "owner":
            v_names = [
                r["name"]
                for r in conn.execute("SELECT name FROM venues WHERE owner_phone = ?", (user["phone"],)).fetchall()
            ]
            targets = [user["phone"], *v_names]
            ph = ",".join("?" for _ in targets)
            sql += f" WHERE recipient IN ({ph})"
            params.extend(targets)
        elif role == "organizer":
            e_titles = [
                r["title"]
                for r in conn.execute("SELECT title FROM events WHERE organizer_phone = ?", (user["phone"],)).fetchall()
            ]
            targets = [user["phone"], *e_titles]
            ph = ",".join("?" for _ in targets)
            sql += f" WHERE recipient IN ({ph})"
            params.extend(targets)
        else:
            sql += " WHERE recipient_role = 'player' AND recipient = ?"
            params.append(user["phone"])
        sql += " ORDER BY id DESC LIMIT 30"
        rows = [dict(r) for r in conn.execute(sql, params).fetchall()]
        self._send_json(HTTPStatus.OK, {"notifications": rows})

    # ---------- BOOKING + PAYMENT + CANCELLATION ----------
    def _create_booking(self, conn, data: dict, verified_gateway: bool = False) -> None:
        if not check_rate_limit("create_booking", self._client_ip(), 25, 600):
            self._send_error_json(HTTPStatus.TOO_MANY_REQUESTS, "Too many booking requests. Please wait a moment.")
            return
        kind = sanitize_text(data.get("kind") or "venue", max_len=20)
        customer_name = sanitize_text(data.get("customer_name") or "", max_len=80)
        customer_phone = re.sub(r"\D", "", str(data.get("customer_phone") or ""))[-10:]
        session_user = self._extract_session_user(conn)
        user_id = int(session_user["id"]) if session_user else None
        payment_method = sanitize_text(data.get("payment_method") or "UPI (GPay)", max_len=60)
        if not customer_name:
            self._send_error_json(HTTPStatus.BAD_REQUEST, "Please enter player name for the booking pass.")
            return

        now_iso = now_ist().isoformat(timespec="seconds")
        rzp_live = razorpay_enabled()
        rzp_active = rzp_live or get_payment_mode() == "razorpay_sandbox"
        utr_ref = re.sub(r"[^A-Za-z0-9_-]", "", str(data.get("utr_ref") or "").strip())[:32]
        is_pay_at_venue = "Pay at Venue" in payment_method
        is_direct_upi = "Direct UPI" in payment_method
        try:
            quote = self._compute_booking_quote(conn, data)
        except (KeyError, ValueError) as exc:
            self._send_error_json(HTTPStatus.BAD_REQUEST, str(exc))
            return
        if rzp_live and (is_pay_at_venue or is_direct_upi):
            self._send_error_json(HTTPStatus.FORBIDDEN, "Verified Razorpay checkout is required when Razorpay is enabled.")
            return
        if rzp_live and quote["slot_amount"] > 0 and not verified_gateway:
            self._send_error_json(HTTPStatus.FORBIDDEN, "Verified Razorpay checkout is required to confirm paid bookings.")
            return
        gateway_prefix = "AT_VENUE" if is_pay_at_venue else ("UPI" if is_direct_upi else ("CF" if "Cashfree" in payment_method else "RZP"))
        payment_ref = str(
            (data.get("payment_ref_override") if verified_gateway else "")
            or utr_ref
            or ("FREE" if quote["slot_amount"] == 0 else ("AT_VENUE" if is_pay_at_venue else f"{gateway_prefix}_{random.randint(100000, 999999)}"))
        ).strip()
        gateway_order_id = str(data.get("gateway_order_id") or "").strip() if verified_gateway else ""
        convenience_fee = quote["convenience_fee"]

        try:
            conn.execute("BEGIN IMMEDIATE")

            if kind == "venue":
                venue_id = int(data["venue_id"])
                court_id = int(data["court_id"])
                booking_date = str(data["booking_date"])
                raw_slot_time = str(data["slot_time"])
                duration_mins = normalize_duration_mins(data.get("duration_mins"), data.get("duration_hours"))
                players_count = max(1, min(50, int(data.get("players_count") or 10)))
                pay_mode = "advance" if data.get("pay_mode") == "advance" else "full"

                venue = conn.execute(
                    "SELECT * FROM venues WHERE id = ? AND approval_status = 'approved'", (venue_id,)
                ).fetchone()
                court = conn.execute(
                    "SELECT * FROM courts WHERE id = ? AND venue_id = ?", (court_id, venue_id)
                ).fetchone()
                if not venue or not court:
                    conn.execute("ROLLBACK")
                    self._send_error_json(HTTPStatus.NOT_FOUND, "Approved venue or court not found.")
                    return

                try:
                    _, req_start, req_end = self._validate_booking_date_and_slot(
                        booking_date, raw_slot_time, duration_mins, venue["open_hours"]
                    )
                except ValueError as exc:
                    conn.execute("ROLLBACK")
                    self._send_error_json(HTTPStatus.CONFLICT, str(exc))
                    return
                slot_time = format_slot_range(req_start, duration_mins)

                existing_rows = conn.execute(
                    """
                    SELECT court_id, slot_time, duration_mins FROM bookings
                    WHERE court_id = ? AND booking_date = ? AND kind = 'venue' AND status != 'cancelled'
                    """,
                    (court_id, booking_date),
                ).fetchall()
                blocked_rows = conn.execute(
                    "SELECT court_id, slot_time, reason FROM blocked_slots WHERE court_id = ? AND booking_date = ?",
                    (court_id, booking_date),
                ).fetchall()
                session_id = str(data.get("session_id") or "").strip()
                purge_expired_holds(conn)
                hold_rows = conn.execute(
                    "SELECT court_id, slot_time, duration_mins, session_id, expires_at FROM slot_holds WHERE court_id = ? AND booking_date = ?",
                    (court_id, booking_date),
                ).fetchall()
                booked_map, blocked_map, held_map = build_interval_maps(
                    existing_rows, blocked_rows, hold_rows, exclude_session_id=session_id
                )

                if find_overlap(booked_map, court_id, req_start, req_end) or find_overlap(blocked_map, court_id, req_start, req_end):
                    conn.execute("ROLLBACK")
                    self._send_error_json(HTTPStatus.CONFLICT, "This slot range was just booked or blocked.")
                    return

                if session_id and find_overlap(held_map, court_id, req_start, req_end):
                    conn.execute("ROLLBACK")
                    self._send_error_json(HTTPStatus.CONFLICT, "Someone else is currently holding an overlapping time in checkout. Please select another time.")
                    return

                if session_id:
                    conn.execute(
                        "DELETE FROM slot_holds WHERE court_id = ? AND booking_date = ? AND session_id = ?",
                        (court_id, booking_date, session_id),
                    )

                slot_amount = compute_range_price(
                    venue["price_per_hour"], venue["peak_price_per_hour"], court["price_modifier"], req_start, duration_mins
                )

                if is_pay_at_venue:
                    commission = 0
                    net_payout = slot_amount
                    pay_mode = "at_venue"
                    due_at_venue = slot_amount
                    total_amount = 0
                    payment_status = "pay_at_venue"
                    payout_status = "direct"
                    booking_status = "pending_owner"
                elif is_direct_upi:
                    commission = 0
                    net_payout = slot_amount
                    if pay_mode == "advance":
                        paid_slot = int(round(slot_amount * 0.25 / 10.0) * 10)
                        due_at_venue = slot_amount - paid_slot
                        total_amount = paid_slot
                    else:
                        due_at_venue = 0
                        total_amount = slot_amount
                    payment_status = "upi_submitted" if utr_ref else "upi_pending"
                    payout_status = "direct"
                    booking_status = "pending_owner"
                else:
                    raw_commission = int(round(slot_amount * (venue["commission_pct"] / 100.0))) if rzp_active else 0
                    if pay_mode == "advance":
                        paid_slot = int(round(slot_amount * 0.25 / 10.0) * 10)
                        due_at_venue = slot_amount - paid_slot
                        total_amount = paid_slot + convenience_fee
                        collected_online_slot = paid_slot
                    else:
                        due_at_venue = 0
                        total_amount = slot_amount + convenience_fee
                        collected_online_slot = slot_amount
                    commission = min(collected_online_slot, raw_commission) if rzp_active else 0
                    net_payout = max(0, collected_online_slot - commission) if rzp_active else slot_amount
                    payment_status = "paid"
                    payout_status = "pending" if (rzp_active and net_payout > 0) else ("settled" if rzp_active else "direct")
                    booking_status = "confirmed"

                code = generate_code(conn, "PP")

                cur = conn.execute(
                    """
                    INSERT INTO bookings (
                        booking_code, kind, booking_source, user_id, venue_id, court_id,
                        booking_date, slot_time, customer_name, customer_phone, spots_booked,
                        duration_mins, players_count, pay_mode, amount_due_at_venue,
                        slot_amount, convenience_fee, total_amount, commission_amount, net_venue_payout,
                        payment_method, payment_ref, gateway_order_id, payment_status, payout_status, status, created_at
                    ) VALUES (?, 'venue', 'online', ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        code, user_id, venue_id, court_id, booking_date, slot_time,
                        customer_name, customer_phone, duration_mins, players_count, pay_mode, due_at_venue,
                        slot_amount, convenience_fee, total_amount, commission, net_payout,
                        payment_method, payment_ref, gateway_order_id, payment_status, payout_status, booking_status, now_iso,
                    ),
                )

                due_note = f" Balance ₹{due_at_venue} due at venue." if due_at_venue > 0 else ""
                status_word = "Requested" if booking_status == "pending_owner" else "Confirmed"
                log_notification(
                    conn, "player", customer_phone or customer_name, "WhatsApp + Pass",
                    f"{status_word} · {code}",
                    f"{venue['name']} ({court['name']}, {duration_mins} min, {players_count} players) for {booking_date} {slot_time}.{due_note}",
                )
                log_notification(
                    conn, "owner", venue["name"], "WhatsApp + Dashboard",
                    f"New Booking {status_word} · {code}",
                    f"{customer_name} ({customer_phone or 'Guest'}) booked {court['name']} ({duration_mins} min) for {booking_date} {slot_time} via {payment_method}.",
                )

            elif kind == "event":
                event_id = int(data["event_id"])
                tickets = max(1, min(20, int(data.get("spots_booked") or 1)))
                ev = conn.execute(
                    "SELECT * FROM events WHERE id = ? AND COALESCE(approval_status, 'approved') = 'approved'",
                    (event_id,),
                ).fetchone()
                if not ev:
                    conn.execute("ROLLBACK")
                    self._send_error_json(HTTPStatus.NOT_FOUND, "Approved event not found")
                    return

                waiver_accepted = bool(data.get("waiver_accepted"))
                waiver_signature = sanitize_text(data.get("waiver_signature") or customer_name, max_len=80)
                if not waiver_accepted or not waiver_signature:
                    conn.execute("ROLLBACK")
                    self._send_error_json(HTTPStatus.BAD_REQUEST, "Health declaration & liability waiver acceptance is required.")
                    return

                cat_id = data.get("category_id")
                cat_row = None
                if cat_id:
                    cat_row = conn.execute(
                        "SELECT * FROM event_categories WHERE id = ? AND event_id = ?",
                        (int(cat_id), event_id),
                    ).fetchone()
                else:
                    cat_row = conn.execute(
                        "SELECT * FROM event_categories WHERE event_id = ? ORDER BY id ASC LIMIT 1",
                        (event_id,),
                    ).fetchone()

                if cat_row:
                    if cat_row["sold"] + tickets > cat_row["capacity"]:
                        conn.execute("ROLLBACK")
                        self._send_error_json(HTTPStatus.CONFLICT, f"Not enough spots left in {cat_row['name']}.")
                        return
                    conn.execute("UPDATE event_categories SET sold = sold + ? WHERE id = ?", (tickets, cat_row["id"]))
                    unit_price = cat_row["price"]
                    cat_name = cat_row["name"]
                    existing_cat_regs = conn.execute(
                        "SELECT COUNT(*) FROM event_registrations WHERE category_id = ?",
                        (cat_row["id"],),
                    ).fetchone()[0]
                    bib_num_int = int(cat_row["bib_start"]) + existing_cat_regs
                    bib_number = f"TEAM-{bib_num_int}" if ev["category"] == "Competition" else str(bib_num_int)
                else:
                    if ev["tickets_sold"] + tickets > ev["total_tickets"]:
                        conn.execute("ROLLBACK")
                        self._send_error_json(HTTPStatus.CONFLICT, "Not enough event spots left.")
                        return
                    unit_price = ev["price"]
                    cat_name = "Standard Entry"
                    bib_number = f"BIB-{random.randint(1000, 9999)}"

                conn.execute("UPDATE events SET tickets_sold = tickets_sold + ? WHERE id = ?", (tickets, event_id))

                entry_type = sanitize_text(data.get("entry_type") or "Solo", max_len=30)
                skill_level = sanitize_text(data.get("skill_level") or "Open", max_len=30)
                team_name = sanitize_text(data.get("team_name") or "", max_len=80)
                roster_count = max(1, min(14, int(data.get("roster_count") or tickets)))
                roster_members = sanitize_text(data.get("roster_members") or "", max_len=400, multiline=True)
                split_mode = sanitize_text(data.get("split_mode") or "captain_pays", max_len=30)

                slot_amount = max(0, unit_price) * tickets
                due_at_venue = 0
                if ev["category"] == "Competition" and split_mode == "split_per_player" and roster_count > 1 and slot_amount > 0:
                    per_share = int(round((slot_amount / roster_count) / 10.0) * 10)
                    paid_now_slot = max(min(slot_amount, 100), per_share)
                    due_at_venue = max(0, slot_amount - paid_now_slot)
                else:
                    paid_now_slot = slot_amount

                if is_pay_at_venue:
                    commission = 0
                    net_payout = slot_amount
                    due_at_venue = slot_amount
                    total_amount = 0
                    ev_pay_status = "pay_at_venue"
                    ev_payout_status = "direct"
                else:
                    raw_ev_comm = int(round(slot_amount * 0.1)) if (rzp_active and slot_amount > 0) else 0
                    commission = min(paid_now_slot, raw_ev_comm) if rzp_active else 0
                    net_payout = max(0, paid_now_slot - commission) if rzp_active else slot_amount
                    total_amount = paid_now_slot + (convenience_fee if slot_amount > 0 else 0)
                    ev_pay_status = "paid" if slot_amount == 0 else ("upi_submitted" if (is_direct_upi and utr_ref) else ("upi_pending" if is_direct_upi else "paid"))
                    ev_payout_status = "direct" if is_direct_upi else ("pending" if (rzp_active and net_payout > 0) else ("settled" if rzp_active else "direct"))
                code = generate_code(conn, "EV")
                approval_status = "pending" if (ev["category"] == "Competition" and entry_type in ("Squad", "Doubles")) else "approved"

                cur = conn.execute(
                    """
                    INSERT INTO bookings (
                        booking_code, kind, booking_source, user_id, event_id,
                        booking_date, slot_time, customer_name, customer_phone, spots_booked,
                        pay_mode, amount_due_at_venue, slot_amount, convenience_fee, total_amount,
                        commission_amount, net_venue_payout, payment_method, payment_ref, gateway_order_id,
                        payment_status, payout_status, status, created_at
                    ) VALUES (?, 'event', 'online', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?)
                    """,
                    (
                        code, user_id, event_id, ev["event_date"], ev["event_time"],
                        customer_name, customer_phone, tickets, split_mode, due_at_venue,
                        slot_amount, convenience_fee, total_amount, commission, net_payout,
                        payment_method, payment_ref, gateway_order_id, ev_pay_status, ev_payout_status, now_iso,
                    ),
                )
                b_id = cur.lastrowid
                conn.execute(
                    """
                    INSERT INTO event_registrations (
                        booking_id, event_id, category_id, booking_code, category_name,
                        participant_name, age, gender, phone, email, emergency_contact,
                        blood_group, tshirt_size, entry_type, skill_level, team_name,
                        roster_count, roster_members, split_mode, bib_number,
                        waiver_accepted, waiver_signature, waiver_timestamp,
                        approval_status, payment_status, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?)
                    """,
                    (
                        b_id, event_id, cat_row["id"] if cat_row else None, code, cat_name,
                        customer_name, max(5, min(110, int(data.get("age") or 24))), sanitize_text(data.get("gender") or "Prefer not to say", max_len=30),
                        customer_phone, sanitize_email(data.get("email") or ""), sanitize_text(data.get("emergency_contact") or "", max_len=80),
                        sanitize_text(data.get("blood_group") or "O+", max_len=10), sanitize_text(data.get("tshirt_size") or "M", max_len=10),
                        entry_type, skill_level, team_name, roster_count, roster_members, split_mode,
                        bib_number, waiver_signature, now_iso, approval_status, ev_pay_status, now_iso,
                    ),
                )

                log_notification(
                    conn, "player", customer_phone or customer_name, "WhatsApp + Email",
                    f"Confirmed · {code} · Bib #{bib_number}",
                    f"{ev['title']} ({cat_name}) confirmed on {ev['event_date']}. Bib/Entry ID: {bib_number}. Paid ₹{total_amount}.",
                )
                log_notification(
                    conn, "owner", ev["title"], "Dashboard",
                    f"New Registration · {bib_number}",
                    f"{customer_name} registered in {cat_name} ({entry_type}).",
                )
            else:
                conn.execute("ROLLBACK")
                self._send_error_json(HTTPStatus.BAD_REQUEST, "Unsupported booking kind")
                return

            booking_id = cur.lastrowid
            conn.execute("COMMIT")
            booking = conn.execute(
                """
                SELECT b.*, v.name AS venue_name, v.owner_name, v.owner_phone, v.owner_upi_id, c.name AS court_name,
                       e.title AS event_title, e.organizer_phone, e.organizer_upi_id,
                       er.bib_number, er.category_name, er.team_name, er.approval_status AS reg_approval
                FROM bookings b
                LEFT JOIN venues v ON v.id = b.venue_id
                LEFT JOIN courts c ON c.id = b.court_id
                LEFT JOIN events e ON e.id = b.event_id
                LEFT JOIN event_registrations er ON er.booking_id = b.id
                WHERE b.id = ?
                """,
                (booking_id,),
            ).fetchone()
            booking_dict = dict(booking)
            booking_dict["guest_token"] = create_guest_pass_token(booking_dict["booking_code"])
            self._send_json(HTTPStatus.CREATED, {"booking": booking_dict})
        except KeyError as exc:
            conn.execute("ROLLBACK")
            self._send_error_json(HTTPStatus.BAD_REQUEST, f"Missing required field: {exc}")
        except Exception as exc:
            conn.execute("ROLLBACK")
            print(f"[Booking create error] {exc}")
            self._send_error_json(HTTPStatus.INTERNAL_SERVER_ERROR, "Could not complete booking. Please retry.")

    def _cancel_booking(self, conn, booking_id: int) -> None:
        if not check_rate_limit("cancel_booking", self._client_ip(), 20, 600):
            self._send_error_json(HTTPStatus.TOO_MANY_REQUESTS, "Too many cancellation attempts. Please wait a minute.")
            return
        conn.execute("BEGIN IMMEDIATE")
        try:
            b = conn.execute("SELECT * FROM bookings WHERE id = ?", (booking_id,)).fetchone()
            if not b:
                conn.execute("ROLLBACK")
                self._send_error_json(HTTPStatus.NOT_FOUND, "Booking not found")
                return
            if not self._user_can_access_booking(conn, b):
                conn.execute("ROLLBACK")
                self._send_error_json(HTTPStatus.FORBIDDEN, "You are not authorized to cancel this booking.")
                return
            if b["status"] == "cancelled":
                conn.execute("ROLLBACK")
                self._send_json(HTTPStatus.OK, {"booking": dict(b)})
                return
            if b["status"] == "checked_in":
                conn.execute("ROLLBACK")
                self._send_error_json(HTTPStatus.BAD_REQUEST, "Completed bookings cannot be cancelled.")
                return

            # Prevent self-cancellation after slot kickoff & prevent double refunds
            session_user = self._extract_session_user(conn)
            is_admin = bool(session_user and session_user.get("role") == "admin")
            now_dt = now_ist()
            hrs_left = 0.0
            slot_dt = None
            try:
                b_date = datetime.strptime(b["booking_date"], "%Y-%m-%d").date()
                start_hm = str(b["slot_time"] or "00:00").split("-")[0].strip()
                if re.fullmatch(r"\d{1,2}:\d{2}", start_hm):
                    slot_dt = datetime.strptime(f"{b_date.isoformat()} {start_hm}", "%Y-%m-%d %H:%M")
                else:
                    slot_dt = datetime.combine(b_date, datetime.min.time())
                hrs_left = (slot_dt - now_dt).total_seconds() / 3600.0
            except Exception:
                b_date = None

            if not is_admin and slot_dt is not None and hrs_left <= 0:
                conn.execute("ROLLBACK")
                self._send_error_json(HTTPStatus.BAD_REQUEST, "Bookings cannot be self-cancelled after the scheduled start time. Contact support for disputes.")
                return

            # Policy-driven refund calculation based on slot/advance amount paid online
            refund_amount = 0
            refund_status = b["refund_status"] or "none"
            refund_ref = b["payout_ref"] or ""
            already_refunded = refund_status in ("processed", "initiated")
            if b["booking_source"] == "online" and not already_refunded:
                refundable_base = max(0, b["total_amount"] - b["convenience_fee"])
                if b["kind"] == "event":
                    refund_amount = refundable_base if hrs_left >= 48 else int(refundable_base * 0.5)
                elif b_date and b_date > now_dt.date():
                    refund_amount = refundable_base
                else:
                    refund_amount = refundable_base if hrs_left >= 4 else int(refundable_base * 0.5)
                refund_amount = min(refundable_base, max(0, refund_amount))
                refund_status = "initiated" if refund_amount > 0 else "none"

            if (
                not already_refunded
                and refund_amount > 0
                and b["payment_status"] == "paid"
                and razorpay_enabled()
                and str(b["payment_ref"] or "").startswith("pay_")
            ):
                try:
                    rzp_ref = refund_razorpay_payment(
                        b["payment_ref"],
                        refund_amount,
                        {"booking_code": b["booking_code"], "reason": "player_cancelled"},
                    )
                    refund_ref = str(rzp_ref.get("id") or refund_ref)
                    refund_status = "processed" if rzp_ref.get("status") == "processed" else "initiated"
                except Exception as exc:
                    conn.execute("ROLLBACK")
                    print(f"[Razorpay refund error] {exc}")
                    self._send_error_json(HTTPStatus.BAD_GATEWAY, "Could not process refund with Razorpay right now. Your booking was not cancelled.")
                    return

            conn.execute(
                """
                UPDATE bookings
                SET status = 'cancelled', refund_amount = ?, refund_status = ?,
                    net_venue_payout = 0, commission_amount = 0, payout_status = 'cancelled', payout_ref = ?
                WHERE id = ?
                """,
                (refund_amount, refund_status, refund_ref, booking_id),
            )
            if b["kind"] == "event" and b["event_id"]:
                conn.execute(
                    "UPDATE events SET tickets_sold = MAX(0, tickets_sold - ?) WHERE id = ?",
                    (b["spots_booked"], b["event_id"]),
                )
                reg = conn.execute("SELECT category_id FROM event_registrations WHERE booking_id = ?", (booking_id,)).fetchone()
                if reg and reg["category_id"]:
                    conn.execute(
                        "UPDATE event_categories SET sold = MAX(0, sold - ?) WHERE id = ?",
                        (b["spots_booked"], reg["category_id"]),
                    )

            if b["venue_id"]:
                v = conn.execute("SELECT name FROM venues WHERE id = ?", (b["venue_id"],)).fetchone()
                v_name = v["name"] if v else "Venue"
                log_notification(
                    conn, "owner", v_name, "WhatsApp + Dashboard",
                    f"Booking Cancelled · {b['booking_code']}",
                    f"{b['customer_name']} cancelled {b['booking_date']} {b['slot_time']}. Slot is now open again.",
                )
            if refund_amount > 0:
                log_notification(
                    conn, "player", b["customer_phone"] or b["customer_name"], "SMS",
                    f"Refund {refund_status.title()} · {b['booking_code']}",
                    f"₹{refund_amount} refund {refund_status} to {b['payment_method']} per cancellation policy.",
                )

            conn.execute("COMMIT")
            updated = dict(conn.execute("SELECT * FROM bookings WHERE id = ?", (booking_id,)).fetchone())
            updated["guest_token"] = create_guest_pass_token(updated["booking_code"])
            self._send_json(HTTPStatus.OK, {"booking": updated})
        except Exception as exc:
            conn.execute("ROLLBACK")
            print(f"[Cancel booking error] {exc}")
            self._send_error_json(HTTPStatus.INTERNAL_SERVER_ERROR, "Could not cancel booking right now.")

    def _submit_review(self, conn, booking_id: int, data: dict) -> None:
        if not check_rate_limit("submit_review", self._client_ip(), 20, 600):
            self._send_error_json(HTTPStatus.TOO_MANY_REQUESTS, "Too many review submissions. Please wait a moment.")
            return
        rating = max(1, min(5, int(data.get("rating") or 5)))
        comment = sanitize_text(data.get("comment") or "", max_len=500, multiline=True)
        if not comment:
            self._send_error_json(HTTPStatus.BAD_REQUEST, "Please write a short review comment.")
            return

        b = conn.execute("SELECT * FROM bookings WHERE id = ?", (booking_id,)).fetchone()
        if not b or not b["venue_id"]:
            self._send_error_json(HTTPStatus.NOT_FOUND, "Venue booking not found.")
            return
        if not self._user_can_access_booking(conn, b):
            self._send_error_json(HTTPStatus.FORBIDDEN, "You can only review your own completed bookings.")
            return
        if b["status"] != "checked_in":
            self._send_error_json(HTTPStatus.BAD_REQUEST, "You can rate a venue after completing your check-in.")
            return

        already = conn.execute("SELECT 1 FROM reviews WHERE booking_id = ?", (booking_id,)).fetchone()
        if already:
            self._send_error_json(HTTPStatus.CONFLICT, "You already reviewed this booking.")
            return

        now_iso = now_ist().isoformat(timespec="seconds")
        conn.execute("BEGIN IMMEDIATE")
        try:
            conn.execute(
                "INSERT INTO reviews (venue_id, booking_id, user_name, rating, comment, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                (b["venue_id"], booking_id, b["customer_name"], rating, comment, now_iso),
            )
            agg = conn.execute(
                "SELECT AVG(rating) AS avg_r, COUNT(*) AS cnt FROM reviews WHERE venue_id = ?",
                (b["venue_id"],),
            ).fetchone()
            conn.execute(
                "UPDATE venues SET rating = ?, reviews_count = ? WHERE id = ?",
                (round(agg["avg_r"], 1), agg["cnt"], b["venue_id"]),
            )
            conn.execute("COMMIT")
            self._send_json(HTTPStatus.CREATED, {"rating": round(agg["avg_r"], 1), "reviews_count": agg["cnt"]})
        except Exception as exc:
            conn.execute("ROLLBACK")
            print(f"[Review error] {exc}")
            self._send_error_json(HTTPStatus.INTERNAL_SERVER_ERROR, "Could not save review.")

    def _flag_dispute(self, conn, booking_id: int, data: dict) -> None:
        if not check_rate_limit("flag_dispute", self._client_ip(), 15, 600):
            self._send_error_json(HTTPStatus.TOO_MANY_REQUESTS, "Too many dispute submissions. Please wait briefly.")
            return
        note = sanitize_text(data.get("note") or "Slot / turf quality issue reported", max_len=500, multiline=True)
        b = conn.execute("SELECT * FROM bookings WHERE id = ?", (booking_id,)).fetchone()
        if not b:
            self._send_error_json(HTTPStatus.NOT_FOUND, "Booking not found.")
            return
        if not self._user_can_access_booking(conn, b):
            self._send_error_json(HTTPStatus.FORBIDDEN, "Not authorized to flag a dispute on this booking.")
            return
        conn.execute(
            "UPDATE bookings SET dispute_status = 'open', dispute_note = ? WHERE id = ?",
            (note, booking_id),
        )
        log_notification(
            conn, "admin", "Ops Team", "Dashboard",
            f"Dispute Flagged · {b['booking_code']}",
            f"{b['customer_name']} reported: {note}",
        )
        conn.commit()
        self._send_json(HTTPStatus.OK, {"dispute_status": "open"})

    # ---------- VENUE OWNER DASHBOARD ----------
    def _get_owner_overview(self, conn, query: dict) -> None:
        user = self._require_role(conn, ("owner", "admin"))
        if not user:
            return
        is_admin = user.get("role") == "admin"
        owner_phone = user.get("phone", "")
        venue_id_str = (query.get("venue_id") or [""])[0].strip()

        if is_admin:
            venues = [dict(r) for r in conn.execute("SELECT * FROM venues ORDER BY id ASC").fetchall()]
            courts = [
                dict(r)
                for r in conn.execute(
                    """
                    SELECT c.*, v.name AS venue_name, v.city, v.sport
                    FROM courts c JOIN venues v ON v.id = c.venue_id
                    ORDER BY v.id ASC, c.id ASC
                    """
                ).fetchall()
            ]
        else:
            venues = [dict(r) for r in conn.execute("SELECT * FROM venues WHERE owner_phone = ? ORDER BY id ASC", (owner_phone,)).fetchall()]
            courts = [
                dict(r)
                for r in conn.execute(
                    """
                    SELECT c.*, v.name AS venue_name, v.city, v.sport
                    FROM courts c JOIN venues v ON v.id = c.venue_id
                    WHERE v.owner_phone = ?
                    ORDER BY v.id ASC, c.id ASC
                    """,
                    (owner_phone,),
                ).fetchall()
            ]

        where_v = ""
        params = []
        if not is_admin:
            where_v += " AND v.owner_phone = ?"
            params.append(owner_phone)
        if venue_id_str.isdigit():
            where_v += " AND b.venue_id = ?"
            params.append(int(venue_id_str))

        bookings = [
            dict(r)
            for r in conn.execute(
                f"""
                SELECT b.*, v.name AS venue_name, v.city, c.name AS court_name
                FROM bookings b
                JOIN venues v ON v.id = b.venue_id
                LEFT JOIN courts c ON c.id = b.court_id
                WHERE b.kind = 'venue' {where_v}
                ORDER BY b.id DESC
                """,
                params,
            ).fetchall()
        ]

        today_str = now_ist().date().isoformat()
        week_end_str = (now_ist().date() + timedelta(days=7)).isoformat()
        today_gross = sum(
            b["slot_amount"] for b in bookings if b["booking_date"] == today_str and b["status"] != "cancelled"
        )
        week_gross = sum(
            b["slot_amount"] for b in bookings if today_str <= b["booking_date"] <= week_end_str and b["status"] != "cancelled"
        )
        online_gross = sum(b["slot_amount"] for b in bookings if b["booking_source"] == "online" and b["status"] != "cancelled")
        walkin_gross = sum(b["slot_amount"] for b in bookings if b["booking_source"] == "walkin" and b["status"] != "cancelled")
        commission_total = sum(b["commission_amount"] for b in bookings if b["booking_source"] == "online" and b["status"] != "cancelled")
        net_earned = sum(b["net_venue_payout"] for b in bookings if b["booking_source"] == "online" and b["status"] != "cancelled")
        settled_total = sum(b["net_venue_payout"] for b in bookings if b["payout_status"] == "settled")
        pending_settlement = sum(b["net_venue_payout"] for b in bookings if b["payout_status"] == "pending" and b["status"] != "cancelled")

        blocked_sql = """
            SELECT b.*, c.name AS court_name, v.name AS venue_name
            FROM blocked_slots b
            JOIN courts c ON c.id = b.court_id
            JOIN venues v ON v.id = c.venue_id
        """
        blocked_params = []
        if not is_admin:
            blocked_sql += " WHERE v.owner_phone = ?"
            blocked_params.append(owner_phone)
        blocked_sql += " ORDER BY b.booking_date ASC, b.slot_time ASC"
        blocked = [dict(r) for r in conn.execute(blocked_sql, blocked_params).fetchall()]

        if is_admin:
            notifs = [
                dict(r)
                for r in conn.execute(
                    "SELECT * FROM notifications WHERE recipient_role = 'owner' ORDER BY id DESC LIMIT 15"
                ).fetchall()
            ]
        elif venues:
            v_names = [v["name"] for v in venues]
            ph = ",".join("?" for _ in v_names)
            notifs = [
                dict(r)
                for r in conn.execute(
                    f"SELECT * FROM notifications WHERE recipient_role = 'owner' AND recipient IN ({ph}) ORDER BY id DESC LIMIT 15",
                    v_names,
                ).fetchall()
            ]
        else:
            notifs = []

        if not is_admin:
            for vv in venues:
                vv.pop("owner_pin", None)

        self._send_json(
            HTTPStatus.OK,
            {
                "kpis": {
                    "today_gross": today_gross,
                    "week_gross": week_gross,
                    "online_gross": online_gross,
                    "walkin_gross": walkin_gross,
                    "commission_total": commission_total,
                    "net_earned": net_earned,
                    "settled_total": settled_total,
                    "pending_settlement": pending_settlement,
                    "online_count": sum(1 for b in bookings if b["booking_source"] == "online" and b["status"] != "cancelled"),
                    "walkin_count": sum(1 for b in bookings if b["booking_source"] == "walkin" and b["status"] != "cancelled"),
                },
                "venues": venues,
                "courts": courts,
                "bookings": bookings,
                "blocked_slots": blocked,
                "notifications": notifs,
            },
        )

    def _owner_add_venue(self, conn, data: dict) -> None:
        if not check_rate_limit("submit_venue", self._client_ip(), 5, 3600):
            self._send_error_json(HTTPStatus.TOO_MANY_REQUESTS, "Too many venue submissions. Please wait before submitting again.")
            return
        name = sanitize_text(data.get("name") or "", max_len=100)
        city = sanitize_text(data.get("city") or "Indore", max_len=40) or "Indore"
        area = sanitize_text(data.get("area") or "", max_len=80)
        sport = sanitize_text(data.get("sport") or "Football", max_len=40) or "Football"
        price = max(100, min(50000, int(data.get("price_per_hour") or 1000)))
        peak_price = max(price, min(50000, int(data.get("peak_price_per_hour") or int(price * 1.25))))
        court_name = sanitize_text(data.get("court_name") or "Pitch A (5v5)", max_len=60) or "Pitch A (5v5)"
        surface = sanitize_text(data.get("surface") or "Artificial Turf (Soft)", max_len=80) or "Artificial Turf (Soft)"
        max_players = max(2, min(50, int(data.get("max_players") or 10)))
        turf_size = sanitize_text(data.get("turf_size") or "105 × 65 ft · 5v5", max_len=60)
        lighting_spec = sanitize_text(data.get("lighting_spec") or "Bright Night Floodlights", max_len=80)
        owner_name = sanitize_text(data.get("owner_name") or "Partner Owner", max_len=80)
        owner_phone = re.sub(r"\D", "", str(data.get("owner_phone") or "9826000000"))[-10:] or "9826000000"
        owner_upi_id = sanitize_upi(data.get("owner_upi_id"), fallback=f"{owner_phone}@upi")
        owner_pin_raw = csprng_digits(6)
        owner_pin_hash = hash_secret(owner_pin_raw)
        description = sanitize_text(data.get("description") or f"Verified {sport} turf in {area}, {city}.", max_len=500, multiline=True)
        raw_am = data.get("amenities") if isinstance(data.get("amenities"), list) else ["Floodlights", "Parking", "Equipment Included", "Drinking Water"]
        amenities = [sanitize_text(a, max_len=40) for a in raw_am[:12] if sanitize_text(a, max_len=40)]

        if not name or not area:
            self._send_error_json(HTTPStatus.BAD_REQUEST, "Turf name and locality are required.")
            return

        image_url = SPORT_IMAGES.get(sport, SPORT_IMAGES["Football"])
        specs_payload = {
            "best_for": [sanitize_text(data.get("best_for") or "Verified Turf", max_len=50), "Night Play"],
            "nearby_landmarks": sanitize_text(data.get("nearby_landmarks") or f"Near {area} Main Square, {city}", max_len=120),
            "popular_slots": "19:00 - 21:00",
            "last_booked_text": "Newly listed",
            "rain_policy": sanitize_text(data.get("rain_policy") or "100% free reschedule if rain interrupts play.", max_len=200),
            "sport_specs": {
                "surface_type": surface,
                "pitch_formats": turf_size,
                "lighting_quality": lighting_spec,
                "max_players": f"Up to {max_players} players",
                "equipment": "Basic match gear provided on site",
            },
            "facilities": {
                "parking_2w_4w": "2-Wheeler & 4-Wheeler Parking Available",
                "washrooms_changing": "Washrooms & Changing Area",
                "drinking_water": "Filtered Drinking Water",
                "seating_spectator": "Side Seating Area",
                "cafe_canteen": "Refreshments Available",
                "first_aid": "First Aid Kit at Desk",
                "power_backup": "Power Backup Available",
                "ac_covered": "Shaded Waiting Area",
                "accessibility": "Ground-Floor Entry",
            },
        }
        conn.execute("BEGIN IMMEDIATE")
        try:
            cur = conn.execute(
                """
                INSERT INTO venues (
                    name, city, area, sport, rating, reviews_count, price_per_hour, peak_price_per_hour,
                    commission_pct, amenities, image_url, badge, description, turf_size, surface_spec,
                    lighting_spec, parking_info, cancellation_policy, owner_name, owner_phone, owner_upi_id, owner_pin, approval_status, specs
                ) VALUES (?, ?, ?, ?, 5.0, 0, ?, ?, 10.0, ?, ?, 'New Partner', ?, ?, ?, ?, 'Free Parking', '100% refund 4+ hrs before slot', ?, ?, ?, ?, 'pending', ?)
                """,
                (
                    name, city, area, sport, price, peak_price, json.dumps(amenities), image_url,
                    description, turf_size, surface, lighting_spec, owner_name, owner_phone, owner_upi_id, owner_pin_hash, json.dumps(specs_payload),
                ),
            )
            vid = cur.lastrowid
            conn.execute(
                "INSERT INTO courts (venue_id, name, surface, max_players, price_modifier) VALUES (?, ?, ?, ?, 1.0)",
                (vid, court_name, surface, max_players),
            )
            log_notification(
                conn, "admin", "Ops Team", "Dashboard",
                f"Venue Approval Needed · {name}",
                f"{owner_name} submitted {name} ({city}) for onboarding approval.",
            )
            conn.execute("COMMIT")
            self._send_json(HTTPStatus.CREATED, {"venue_id": vid, "approval_status": "pending"})
        except Exception as exc:
            conn.execute("ROLLBACK")
            print(f"[Add venue error] {exc}")
            self._send_error_json(HTTPStatus.INTERNAL_SERVER_ERROR, "Could not submit venue right now.")

    def _venue_ask_owner(self, conn, venue_id: int, data: dict) -> None:
        if not check_rate_limit("ask_owner", self._client_ip(), 10, 600):
            self._send_error_json(HTTPStatus.TOO_MANY_REQUESTS, "Too many messages sent. Please wait a few minutes.")
            return
        v = conn.execute("SELECT id, name, owner_name, owner_phone FROM venues WHERE id = ?", (venue_id,)).fetchone()
        if not v:
            self._send_error_json(HTTPStatus.NOT_FOUND, "Venue not found.")
            return
        sender = sanitize_text(data.get("sender_name") or "Player", max_len=80)
        question = sanitize_text(data.get("question") or "", max_len=500, multiline=True)
        if not question:
            self._send_error_json(HTTPStatus.BAD_REQUEST, "Please enter your question for the turf owner.")
            return
        log_notification(
            conn, "owner", v["name"], "In-App Chat + WhatsApp",
            f"Player Question · {v['name']}",
            f"{sender} asked: \"{question}\" (Reply to player or call).",
        )
        self._send_json(
            HTTPStatus.CREATED,
            {"sent": True, "owner_name": v["owner_name"], "owner_phone": v["owner_phone"]},
        )

    def _submit_support_ticket(self, conn, data: dict) -> None:
        if not check_rate_limit("support_ticket", self._client_ip(), 10, 600):
            self._send_error_json(HTTPStatus.TOO_MANY_REQUESTS, "Too many support requests submitted. Please wait a few minutes or call our helpline.")
            return
        name = sanitize_text(data.get("name") or "", max_len=80)
        contact = sanitize_text(data.get("contact") or "", max_len=120)
        topic = sanitize_text(data.get("topic") or "General", max_len=80)
        booking_code = re.sub(r"[^A-Za-z0-9_-]", "", str(data.get("booking_code") or "").strip())[:32]
        message = sanitize_text(data.get("message") or "", max_len=1000, multiline=True)
        if not name or not contact or not message:
            self._send_error_json(HTTPStatus.BAD_REQUEST, "Please enter your name, phone/email, and a short message.")
            return
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS support_tickets (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                ticket_code TEXT NOT NULL,
                name TEXT NOT NULL,
                contact TEXT NOT NULL,
                topic TEXT NOT NULL,
                booking_code TEXT,
                message TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        ticket_code = f"PP-SUP-{random.randint(1000, 9999)}"
        now_iso = now_ist().isoformat(timespec="seconds")
        conn.execute(
            """
            INSERT INTO support_tickets (ticket_code, name, contact, topic, booking_code, message, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (ticket_code, name, contact, topic, booking_code, message, now_iso),
        )
        log_notification(
            conn,
            "admin",
            contact,
            "Help Desk",
            f"Support Ticket {ticket_code} · {topic}",
            f"{name} ({contact}){f' [{booking_code}]' if booking_code else ''}: {message}",
        )
        conn.commit()
        self._send_json(
            HTTPStatus.CREATED,
            {
                "ticket_code": ticket_code,
                "expected_response": "Under 15 mins on WhatsApp/Phone (6 AM – 11:30 PM) · under 4 hours by Email",
            },
        )

    def _owner_update_pricing(self, conn, data: dict) -> None:
        user = self._require_role(conn, ("owner", "admin"))
        if not user:
            return
        venue_id = int(data["venue_id"])
        if not self._owner_owns_venue(conn, user, venue_id):
            self._send_error_json(HTTPStatus.FORBIDDEN, "You can only update your own turf.")
            return
        off_peak = min(50000, max(100, int(data["price_per_hour"])))
        peak = min(50000, max(off_peak, int(data["peak_price_per_hour"])))
        owner_phone = re.sub(r"\D", "", str(data.get("owner_phone") or ""))[-10:]
        owner_upi_id = sanitize_upi(data.get("owner_upi_id"))
        if owner_phone and owner_upi_id:
            conn.execute(
                "UPDATE venues SET price_per_hour = ?, peak_price_per_hour = ?, owner_phone = ?, owner_upi_id = ? WHERE id = ?",
                (off_peak, peak, owner_phone, owner_upi_id, venue_id),
            )
        elif owner_upi_id:
            conn.execute(
                "UPDATE venues SET price_per_hour = ?, peak_price_per_hour = ?, owner_upi_id = ? WHERE id = ?",
                (off_peak, peak, owner_upi_id, venue_id),
            )
        elif owner_phone:
            conn.execute(
                "UPDATE venues SET price_per_hour = ?, peak_price_per_hour = ?, owner_phone = ? WHERE id = ?",
                (off_peak, peak, owner_phone, venue_id),
            )
        else:
            conn.execute(
                "UPDATE venues SET price_per_hour = ?, peak_price_per_hour = ? WHERE id = ?",
                (off_peak, peak, venue_id),
            )
        self._send_json(
            HTTPStatus.OK,
            {
                "venue_id": venue_id,
                "price_per_hour": off_peak,
                "peak_price_per_hour": peak,
                "owner_phone": owner_phone,
                "owner_upi_id": owner_upi_id,
            },
        )

    def _owner_add_walkin(self, conn, data: dict) -> None:
        user = self._require_role(conn, ("owner", "admin"))
        if not user:
            return
        court_id = int(data["court_id"])
        booking_date = str(data["booking_date"])
        slot_time = str(data["slot_time"])
        customer_name = sanitize_text(data.get("customer_name") or "", max_len=80)
        customer_phone = re.sub(r"\D", "", str(data.get("customer_phone") or ""))[-10:]
        payment_method = sanitize_text(data.get("payment_method") or "Cash at Venue", max_len=50)
        duration_mins = normalize_duration_mins(data.get("duration_mins"), data.get("duration_hours"))
        repeat_weeks = max(1, min(4, int(data.get("repeat_weeks") or 1)))

        if not customer_name:
            self._send_error_json(HTTPStatus.BAD_REQUEST, "Enter walk-in / phone customer name.")
            return

        court = conn.execute(
            "SELECT c.*, v.id AS venue_id, v.name AS venue_name, v.price_per_hour, v.peak_price_per_hour, v.open_hours FROM courts c JOIN venues v ON v.id = c.venue_id WHERE c.id = ?",
            (court_id,),
        ).fetchone()
        if not court:
            self._send_error_json(HTTPStatus.NOT_FOUND, "Court not found.")
            return
        if not self._owner_owns_venue(conn, user, court["venue_id"]):
            self._send_error_json(HTTPStatus.FORBIDDEN, "You can only lock walk-in slots on your own venue.")
            return

        req_start, _ = parse_slot_range(slot_time)
        req_end = req_start + duration_mins
        stored_slot_time = format_slot_range(req_start, duration_mins)
        close_min = parse_close_hour(court["open_hours"]) * 60
        if req_end > close_min:
            self._send_error_json(HTTPStatus.CONFLICT, f"{duration_mins}-minute booking extends past closing hours.")
            return

        try:
            base_date = datetime.strptime(booking_date, "%Y-%m-%d").date()
        except ValueError:
            self._send_error_json(HTTPStatus.BAD_REQUEST, "Invalid booking date format.")
            return

        target_dates = [(base_date + timedelta(days=7 * w)).isoformat() for w in range(repeat_weeks)]

        conn.execute("BEGIN IMMEDIATE")
        try:
            purge_expired_holds(conn)
            for d_str in target_dates:
                existing_rows = conn.execute(
                    "SELECT court_id, slot_time, duration_mins FROM bookings WHERE court_id = ? AND booking_date = ? AND kind = 'venue' AND status != 'cancelled'",
                    (court_id, d_str),
                ).fetchall()
                blocked_rows = conn.execute(
                    "SELECT court_id, slot_time, reason FROM blocked_slots WHERE court_id = ? AND booking_date = ?",
                    (court_id, d_str),
                ).fetchall()
                hold_rows = conn.execute(
                    "SELECT court_id, slot_time, duration_mins, session_id, expires_at FROM slot_holds WHERE court_id = ? AND booking_date = ?",
                    (court_id, d_str),
                ).fetchall()
                booked_map, blocked_map, held_map = build_interval_maps(existing_rows, blocked_rows, hold_rows)

                if find_overlap(booked_map, court_id, req_start, req_end) or find_overlap(blocked_map, court_id, req_start, req_end):
                    conn.execute("ROLLBACK")
                    self._send_error_json(
                        HTTPStatus.CONFLICT,
                        f"Clash prevented: {stored_slot_time} on {d_str} overlaps an existing booking or maintenance block.",
                    )
                    return

                active_hold = find_overlap(held_map, court_id, req_start, req_end)
                if active_hold:
                    conn.execute("ROLLBACK")
                    self._send_error_json(
                        HTTPStatus.CONFLICT,
                        f"Clash prevented: an online player is currently paying for {stored_slot_time} on {d_str} (hold expires {active_hold['expires_at'][-8:]}).",
                    )
                    return

            slot_amount = compute_range_price(
                court["price_per_hour"], court["peak_price_per_hour"], court["price_modifier"], req_start, duration_mins
            )
            now_iso = now_ist().isoformat(timespec="seconds")
            created_ids = []
            for d_str in target_dates:
                code = generate_code(conn, "WK")
                cur = conn.execute(
                    """
                    INSERT INTO bookings (
                        booking_code, kind, booking_source, venue_id, court_id, booking_date, slot_time,
                        customer_name, customer_phone, spots_booked, duration_mins, slot_amount, convenience_fee, total_amount,
                        commission_amount, net_venue_payout, payment_method, payment_ref, payment_status,
                        payout_status, payout_ref, status, created_at
                    ) VALUES (?, 'venue', 'walkin', ?, ?, ?, ?, ?, ?, 1, ?, ?, 0, ?, 0, ?, ?, 'WALKIN', 'paid', 'direct', 'AT_VENUE', 'confirmed', ?)
                    """,
                    (
                        code, court["venue_id"], court_id, d_str, stored_slot_time,
                        f"Walk-In: {customer_name}", customer_phone, duration_mins, slot_amount, slot_amount,
                        slot_amount, payment_method, now_iso,
                    ),
                )
                created_ids.append(cur.lastrowid)

            conn.execute("COMMIT")
            placeholders = ",".join("?" for _ in created_ids)
            created_rows = [
                dict(r)
                for r in conn.execute(
                    f"SELECT * FROM bookings WHERE id IN ({placeholders}) ORDER BY id ASC",
                    created_ids,
                ).fetchall()
            ]
            self._send_json(
                HTTPStatus.CREATED,
                {
                    "booking": created_rows[0],
                    "bookings": created_rows,
                    "created_count": len(created_rows),
                },
            )
        except Exception as exc:
            conn.execute("ROLLBACK")
            print(f"[Walk-in create error] {exc}")
            self._send_error_json(HTTPStatus.INTERNAL_SERVER_ERROR, "Could not lock walk-in slot. Please retry.")

    def _owner_toggle_block(self, conn, data: dict) -> None:
        user = self._require_role(conn, ("owner", "admin"))
        if not user:
            return
        court_id = int(data["court_id"])
        court_row = conn.execute("SELECT venue_id FROM courts WHERE id = ?", (court_id,)).fetchone()
        if not court_row or not self._owner_owns_venue(conn, user, court_row["venue_id"]):
            self._send_error_json(HTTPStatus.FORBIDDEN, "You can only block slots on your own venue.")
            return
        booking_date = sanitize_text(data["booking_date"], max_len=16)
        slot_time = sanitize_text(data["slot_time"], max_len=30)
        reason = sanitize_text(data.get("reason") or "Maintenance", max_len=100)

        existing = conn.execute(
            "SELECT id FROM blocked_slots WHERE court_id = ? AND booking_date = ? AND slot_time = ?",
            (court_id, booking_date, slot_time),
        ).fetchone()
        if existing:
            conn.execute("DELETE FROM blocked_slots WHERE id = ?", (existing["id"],))
            self._send_json(HTTPStatus.OK, {"blocked": False})
        else:
            conn.execute(
                "INSERT INTO blocked_slots (court_id, booking_date, slot_time, reason) VALUES (?, ?, ?, ?)",
                (court_id, booking_date, slot_time, reason),
            )
            self._send_json(HTTPStatus.OK, {"blocked": True})

    def _owner_checkin(self, conn, data: dict) -> None:
        user = self._require_role(conn, ("owner", "admin"))
        if not user:
            return
        if not check_rate_limit("owner_checkin", f"{self._client_ip()}:{user['id']}", 35, 600):
            self._send_error_json(HTTPStatus.TOO_MANY_REQUESTS, "Too many check-in attempts. Please wait a minute.")
            return
        raw_code = sanitize_text(data.get("booking_code") or "", max_len=40).upper()
        match = re.search(r"\b([A-Z]{2}-\d{4,8})\b", raw_code)
        code = match.group(1) if match else raw_code
        if not code:
            self._send_error_json(HTTPStatus.BAD_REQUEST, "Enter a booking pass code (e.g. PP-401920).")
            return
        b = conn.execute("SELECT * FROM bookings WHERE booking_code = ?", (code,)).fetchone()
        if not b:
            self._send_error_json(HTTPStatus.NOT_FOUND, f"No pass found with code {code}.")
            return
        if b["venue_id"] and not self._owner_owns_venue(conn, user, b["venue_id"]):
            self._send_error_json(HTTPStatus.FORBIDDEN, "You can only check in passes for your own venue.")
            return
        if b["status"] == "cancelled":
            self._send_error_json(HTTPStatus.BAD_REQUEST, f"Pass {code} was cancelled.")
            return
        if b["status"] == "checked_in":
            self._send_json(HTTPStatus.OK, {"already_checked_in": True, "booking": dict(b)})
            return

        conn.execute("UPDATE bookings SET status = 'checked_in', payment_status = 'paid' WHERE id = ?", (b["id"],))
        updated = conn.execute("SELECT * FROM bookings WHERE id = ?", (b["id"],)).fetchone()
        self._send_json(HTTPStatus.OK, {"already_checked_in": False, "booking": dict(updated)})

    def _owner_confirm_booking(self, conn, booking_id: int, data: dict) -> None:
        user = self._require_role(conn, ("owner", "admin"))
        if not user:
            return
        action = str(data.get("action") or "confirm").strip().lower()
        b = conn.execute("SELECT * FROM bookings WHERE id = ?", (booking_id,)).fetchone()
        if not b:
            self._send_error_json(HTTPStatus.NOT_FOUND, "Booking not found.")
            return
        if b["venue_id"] and not self._owner_owns_venue(conn, user, b["venue_id"]):
            self._send_error_json(HTTPStatus.FORBIDDEN, "You can only manage bookings for your own venue.")
            return
        if action == "reject":
            if b["payment_status"] == "paid" and b["booking_source"] == "online" and str(b["payment_ref"] or "").startswith("pay_"):
                self._send_error_json(
                    HTTPStatus.BAD_REQUEST,
                    "Paid Razorpay bookings cannot be rejected here without refunding. Ask the player to cancel or raise an Admin dispute refund.",
                )
                return
            conn.execute("UPDATE bookings SET status = 'cancelled', refund_status = 'none' WHERE id = ?", (booking_id,))
            log_notification(
                conn,
                "player",
                b["customer_phone"] or b["customer_name"],
                "WhatsApp + Pass",
                f"Slot Unavailable · {b['booking_code']}",
                f"Turf owner could not confirm {b['booking_date']} {b['slot_time']}. Slot was released.",
            )
            updated = conn.execute("SELECT * FROM bookings WHERE id = ?", (booking_id,)).fetchone()
            self._send_json(HTTPStatus.OK, {"booking": dict(updated)})
            return

        next_pay_status = "paid" if data.get("mark_paid", True) else b["payment_status"]
        conn.execute(
            "UPDATE bookings SET status = 'confirmed', payment_status = ? WHERE id = ?",
            (next_pay_status, booking_id),
        )
        log_notification(
            conn,
            "player",
            b["customer_phone"] or b["customer_name"],
            "WhatsApp + Pass",
            f"Booking Confirmed by Turf · {b['booking_code']}",
            f"Your slot on {b['booking_date']} at {b['slot_time']} is confirmed by the venue owner.",
        )
        updated = conn.execute("SELECT * FROM bookings WHERE id = ?", (booking_id,)).fetchone()
        self._send_json(HTTPStatus.OK, {"booking": dict(updated)})

    # ---------- ADMIN CONSOLE ----------
    def _get_admin_overview(self, conn) -> None:
        if not self._require_role(conn, ("admin",)):
            return
        venues = [dict(r) for r in conn.execute("SELECT * FROM venues ORDER BY CASE WHEN approval_status = 'pending' THEN 0 ELSE 1 END, id DESC").fetchall()]
        events = [dict(r) for r in conn.execute("SELECT * FROM events ORDER BY CASE WHEN COALESCE(approval_status, 'approved') = 'pending' THEN 0 ELSE 1 END, id DESC").fetchall()]
        bookings = [
            dict(r)
            for r in conn.execute(
                """
                SELECT b.*, v.name AS venue_name, v.city, c.name AS court_name, e.title AS event_title
                FROM bookings b
                LEFT JOIN venues v ON v.id = b.venue_id
                LEFT JOIN courts c ON c.id = b.court_id
                LEFT JOIN events e ON e.id = b.event_id
                ORDER BY b.id DESC
                """
            ).fetchall()
        ]
        gw_pct = get_gateway_fee_pct()
        online_gw_gmv = sum(
            b["total_amount"]
            for b in bookings
            if b["booking_source"] == "online"
            and b["status"] != "cancelled"
            and b["total_amount"] > 0
            and "Direct UPI" not in (b.get("payment_method") or "")
            and "Pay at Venue" not in (b.get("payment_method") or "")
        )
        platform_comm = sum(b["commission_amount"] for b in bookings if b["status"] != "cancelled")
        est_gateway_fee = int(round(online_gw_gmv * gw_pct / 100.0))
        analytics = {
            "total_gmv": sum(b["total_amount"] for b in bookings if b["status"] != "cancelled"),
            "online_bookings": sum(1 for b in bookings if b["booking_source"] == "online" and b["status"] != "cancelled"),
            "walkin_bookings": sum(1 for b in bookings if b["booking_source"] == "walkin" and b["status"] != "cancelled"),
            "platform_commission": platform_comm,
            "gateway_fee_pct": gw_pct,
            "est_gateway_fee": est_gateway_fee,
            "net_platform_profit": platform_comm - est_gateway_fee,
            "pending_payouts": sum(b["net_venue_payout"] for b in bookings if b["payout_status"] == "pending" and b["status"] != "cancelled"),
            "settled_payouts": sum(b["net_venue_payout"] for b in bookings if b["payout_status"] == "settled"),
            "pending_approvals": sum(1 for v in venues if v["approval_status"] == "pending") + sum(1 for ev in events if ev.get("approval_status") == "pending"),
            "open_disputes": sum(1 for b in bookings if b["dispute_status"] == "open"),
            "pending_refunds": sum(b["refund_amount"] for b in bookings if b["refund_status"] == "initiated"),
        }
        for vv in venues:
            vv["pin_configured"] = bool(vv.pop("owner_pin", None))
        for ev in events:
            ev["pin_configured"] = bool(ev.pop("organizer_pin", None))
        self._send_json(HTTPStatus.OK, {"analytics": analytics, "venues": venues, "events": events, "bookings": bookings})

    def _admin_set_venue_approval(self, conn, venue_id: int, data: dict) -> None:
        if not self._require_role(conn, ("admin",)):
            return
        status = (data.get("status") or "approved").strip()
        if status not in ("approved", "pending", "rejected", "coming_soon"):
            self._send_error_json(HTTPStatus.BAD_REQUEST, "Invalid approval status.")
            return
        v = conn.execute("SELECT * FROM venues WHERE id = ?", (venue_id,)).fetchone()
        if not v:
            self._send_error_json(HTTPStatus.NOT_FOUND, "Venue not found.")
            return
        conn.execute("UPDATE venues SET approval_status = ? WHERE id = ?", (status, venue_id))
        log_notification(
            conn, "owner", v["name"], "WhatsApp + Dashboard",
            f"Venue Status Updated · {status.upper()}",
            f"{v['name']} ({v['city']}) is now {status} on PlayPass.",
        )
        self._send_json(HTTPStatus.OK, {"venue_id": venue_id, "approval_status": status})

    def _admin_settle_booking(self, conn, booking_id: int) -> None:
        if not self._require_role(conn, ("admin",)):
            return
        b = conn.execute("SELECT * FROM bookings WHERE id = ?", (booking_id,)).fetchone()
        if not b:
            self._send_error_json(HTTPStatus.NOT_FOUND, "Booking not found.")
            return
        if b["payout_status"] == "settled":
            self._send_json(HTTPStatus.OK, {"booking": dict(b)})
            return
        utr = f"UTR-MP{random.randint(100000, 999999)}"
        conn.execute(
            "UPDATE bookings SET payout_status = 'settled', payout_ref = ? WHERE id = ?",
            (utr, booking_id),
        )
        if b["venue_id"]:
            v = conn.execute("SELECT name FROM venues WHERE id = ?", (b["venue_id"],)).fetchone()
            log_notification(
                conn, "owner", v["name"] if v else "Venue", "SMS + Dashboard",
                f"Payout Settled · {utr}",
                f"₹{b['net_venue_payout']} transferred for booking {b['booking_code']}.",
            )
        updated = conn.execute("SELECT * FROM bookings WHERE id = ?", (booking_id,)).fetchone()
        self._send_json(HTTPStatus.OK, {"booking": dict(updated)})

    def _admin_resolve_dispute(self, conn, booking_id: int, data: dict) -> None:
        if not self._require_role(conn, ("admin",)):
            return
        b = conn.execute("SELECT * FROM bookings WHERE id = ?", (booking_id,)).fetchone()
        if not b:
            self._send_error_json(HTTPStatus.NOT_FOUND, "Booking not found.")
            return
        refund_amt = data.get("refund_amount")
        max_refundable = max(0, int(b["total_amount"] or 0))
        new_refund = max(0, min(max_refundable, int(refund_amt))) if refund_amt is not None else int(b["refund_amount"] or 0)
        refund_stat = b["refund_status"] or "none"
        refund_ref = b["payout_ref"] or ""
        if (
            new_refund > 0
            and refund_stat != "processed"
            and b["payment_status"] == "paid"
            and razorpay_enabled()
            and str(b["payment_ref"] or "").startswith("pay_")
        ):
            try:
                rzp_ref = refund_razorpay_payment(
                    b["payment_ref"],
                    new_refund,
                    {"booking_code": b["booking_code"], "reason": "admin_dispute_resolution"},
                )
                refund_ref = str(rzp_ref.get("id") or refund_ref)
                refund_stat = "processed"
            except Exception as exc:
                print(f"[Razorpay admin dispute refund error] {exc}")
                self._send_error_json(HTTPStatus.BAD_GATEWAY, "Failed to issue dispute refund via Razorpay.")
                return
        elif new_refund > 0:
            refund_stat = "processed"
        conn.execute(
            "UPDATE bookings SET dispute_status = 'resolved', refund_amount = ?, refund_status = ?, payout_ref = ? WHERE id = ?",
            (new_refund, refund_stat, refund_ref, booking_id),
        )
        log_notification(
            conn, "player", b["customer_phone"] or b["customer_name"], "WhatsApp",
            f"Support Update · {b['booking_code']}",
            f"Your issue/refund was resolved by PlayPass Admin. Refund status: {refund_stat} (₹{new_refund}).",
        )
        updated = conn.execute("SELECT * FROM bookings WHERE id = ?", (booking_id,)).fetchone()
        self._send_json(HTTPStatus.OK, {"booking": dict(updated)})

    def _admin_set_event_approval(self, conn, event_id: int, data: dict) -> None:
        if not self._require_role(conn, ("admin",)):
            return
        status = (data.get("status") or "approved").strip()
        if status not in ("approved", "pending", "rejected"):
            self._send_error_json(HTTPStatus.BAD_REQUEST, "Invalid event approval status.")
            return
        ev = conn.execute("SELECT * FROM events WHERE id = ?", (event_id,)).fetchone()
        if not ev:
            self._send_error_json(HTTPStatus.NOT_FOUND, "Event not found.")
            return
        conn.execute("UPDATE events SET approval_status = ? WHERE id = ?", (status, event_id))
        self._send_json(HTTPStatus.OK, {"event_id": event_id, "approval_status": status})

    def _admin_reset_venue_pin(self, conn, venue_id: int) -> None:
        if not self._require_role(conn, ("admin",)):
            return
        v = conn.execute("SELECT id, name, owner_phone FROM venues WHERE id = ?", (venue_id,)).fetchone()
        if not v:
            self._send_error_json(HTTPStatus.NOT_FOUND, "Venue not found.")
            return
        new_pin = csprng_digits(6)
        conn.execute("UPDATE venues SET owner_pin = ? WHERE id = ?", (hash_secret(new_pin), venue_id))
        self._send_json(HTTPStatus.OK, {"venue_id": venue_id, "new_pin": new_pin, "owner_phone": v["owner_phone"]})

    def _admin_reset_event_pin(self, conn, event_id: int) -> None:
        if not self._require_role(conn, ("admin",)):
            return
        ev = conn.execute("SELECT id, title, organizer_phone FROM events WHERE id = ?", (event_id,)).fetchone()
        if not ev:
            self._send_error_json(HTTPStatus.NOT_FOUND, "Event not found.")
            return
        new_pin = csprng_digits(6)
        conn.execute("UPDATE events SET organizer_pin = ? WHERE id = ?", (hash_secret(new_pin), event_id))
        self._send_json(HTTPStatus.OK, {"event_id": event_id, "new_pin": new_pin, "organizer_phone": ev["organizer_phone"]})

    def _add_event(self, conn, data: dict) -> None:
        user = self._extract_session_user(conn)
        is_verified_creator = bool(user and user.get("role") in ("admin", "organizer", "owner"))
        if not is_verified_creator and not check_rate_limit("submit_event", self._client_ip(), 5, 3600):
            self._send_error_json(HTTPStatus.TOO_MANY_REQUESTS, "Too many event submissions. Please wait before submitting again.")
            return
        title = sanitize_text(data.get("title") or "", max_len=120)
        sport = sanitize_text(data.get("sport") or "Running", max_len=40) or "Running"
        category = sanitize_text(data.get("category") or ("Marathon" if sport == "Running" else "Competition"), max_len=40)
        city = sanitize_text(data.get("city") or "Indore", max_len=40) or "Indore"
        venue_name = sanitize_text(data.get("venue_name") or "", max_len=120)
        event_date = sanitize_text(data.get("event_date") or now_ist().date().isoformat(), max_len=20)
        event_time = sanitize_text(data.get("event_time") or "06:30 AM - 09:00 AM", max_len=50)
        description = sanitize_text(data.get("description") or f"Live {sport} {category.lower()} in {city}.", max_len=500, multiline=True)
        organizer_name = sanitize_text(data.get("organizer_name") or (user["name"] if user else "Indore Event Partner"), max_len=80)
        organizer_phone = re.sub(r"\D", "", str(data.get("organizer_phone") or (user.get("phone") if user else "9826088400") or "9826088400"))[-10:]
        organizer_upi = sanitize_upi(data.get("organizer_upi_id"), fallback=(f"{organizer_phone}@upi" if organizer_phone else ""))
        collect_runner_kit = bool(data.get("collect_runner_kit", category == "Marathon"))

        if not title or not venue_name:
            self._send_error_json(HTTPStatus.BAD_REQUEST, "Event title and venue name are required.")
            return

        raw_cats = data.get("categories") if isinstance(data.get("categories"), list) else []
        parsed_cats = []
        for idx, c in enumerate(raw_cats[:6]):
            if not isinstance(c, dict):
                continue
            c_name = sanitize_text(c.get("name") or "", max_len=60)
            if not c_name:
                continue
            c_price = max(0, min(50000, int(c.get("price") or 0)))
            c_cap = max(5, min(20000, int(c.get("capacity") or 50)))
            parsed_cats.append((
                c_name,
                c_price,
                c_cap,
                sanitize_text(c.get("age_rule") or "Open", max_len=40),
                sanitize_text(c.get("cutoff") or "Standard", max_len=40),
                (idx + 1) * 1000 + 1,
            ))

        if not parsed_cats:
            price = max(0, min(50000, int(data.get("price") or 499)))
            total_tickets = max(5, min(20000, int(data.get("total_tickets") or 80)))
            default_cat = "5K / Open Entry" if sport == "Running" else "Open Championship"
            parsed_cats = [(default_cat, price, total_tickets, "14+ yrs", "Standard", 1001)]
        else:
            price = min(c[1] for c in parsed_cats)
            total_tickets = min(20000, sum(c[2] for c in parsed_cats))

        approval_status = "approved" if is_verified_creator else "pending"
        existing_org = conn.execute(
            "SELECT organizer_pin FROM events WHERE organizer_phone = ? AND organizer_pin != '' LIMIT 1",
            (organizer_phone,),
        ).fetchone()
        is_new_org_phone = not bool(existing_org)
        one_time_org_pin = csprng_digits(6) if is_new_org_phone else ""
        organizer_pin_stored = existing_org["organizer_pin"] if existing_org else hash_secret(one_time_org_pin)

        image_url = (
            SPORT_IMAGES["Competition"]
            if category == "Competition" and sport == "Football"
            else SPORT_IMAGES.get(sport, SPORT_IMAGES["Running"])
        )
        highlights = json.dumps([category, city, "Instant QR Entry", "₹0 Fee Direct UPI" if organizer_upi else "Counter Desk"])
        details_json = json.dumps({
            "organizer_name": organizer_name,
            "organizer_verified": is_verified_creator,
            "organizer_phone": organizer_phone,
            "organizer_upi_id": organizer_upi,
            "organizer_email": "events@playpass.in",
            "collect_runner_kit": collect_runner_kit,
            "reporting_time": "30 mins before start",
            "end_time": event_time.split("-")[-1].strip() if "-" in event_time else "TBD",
            "registration_closes": event_date,
            "start_finish": venue_name,
            "parking_info": "On-site parking available",
            "eligibility": "14+ yrs · Open to all skill levels",
            "kit_contents": ["Event Bib / Pass", "Hydration", "Finisher / Participation Certificate"] if collect_runner_kit else ["Digital QR Entry Pass", "Drinking Water"],
            "prizes": ["Top Performers Trophies"],
            "cutoff_times": "Standard event schedule",
            "hydration_medical": "Hydration & First Aid on-site",
            "refund_policy": "100% refund up to 48 hrs before event.",
            "rain_policy": "Rescheduled if severe weather interrupts.",
            "settlement_policy": "Instant direct UPI / Desk settlement.",
            "permissions_confirmed": bool(data.get("permissions_confirmed", True)),
            "medical_insurance": (data.get("medical_insurance") or "First Aid & Event Cover Confirmed").strip(),
            "past_events": ["PlayPass Community Series"],
            "sponsors": ["PlayPass"],
            "tournament_format": {
                "format": "Pool + Knockout" if category == "Competition" else "Timed / Social Run",
                "match_duration": "20 mins" if category == "Competition" else "Open Pace",
                "referees": "Certified officials",
                "ball_standard": "Official Tournament Spec",
                "entry_types": ["Solo", "Doubles", "Squad"] if category == "Competition" else ["Solo"],
            },
            "fixtures": [],
            "published_results": "Schedule & results will appear here.",
        })
        cur = conn.execute(
            """
            INSERT INTO events (
                title, sport, category, city, venue_name, event_date, event_time,
                price, total_tickets, tickets_sold, badge, highlights, description, image_url, details,
                organizer_phone, organizer_pin, organizer_upi_id, approval_status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'Open Now', ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                title, sport, category, city, venue_name, event_date, event_time,
                price, total_tickets, highlights, description, image_url, details_json,
                organizer_phone, organizer_pin_stored, organizer_upi, approval_status,
            ),
        )
        eid = cur.lastrowid
        for c_name, c_price, c_cap, c_age, c_cut, c_bib in parsed_cats:
            conn.execute(
                "INSERT INTO event_categories (event_id, name, price, capacity, sold, age_rule, cutoff, bib_start) VALUES (?, ?, ?, ?, 0, ?, ?, ?)",
                (eid, c_name, c_price, c_cap, c_age, c_cut, c_bib),
            )
        if approval_status == "pending":
            log_notification(
                conn, "admin", "Ops Team", "Dashboard",
                f"New Event Submission · {title}",
                f"{organizer_name} ({organizer_phone}) submitted {title} ({city}) for approval.",
            )
        self._send_json(
            HTTPStatus.CREATED,
            {
                "event_id": eid,
                "approval_status": approval_status,
                "organizer_pin": one_time_org_pin if (approval_status == "pending" and is_new_org_phone) else "",
            },
        )

    def _get_organizer_overview(self, conn, query: dict) -> None:
        user = self._require_role(conn, ("organizer", "owner", "admin"))
        if not user:
            return
        is_admin = user.get("role") == "admin"
        org_phone = user.get("phone", "")
        if is_admin:
            evs = [dict(r) for r in conn.execute("SELECT * FROM events ORDER BY event_date ASC, id DESC").fetchall()]
        else:
            evs = [dict(r) for r in conn.execute("SELECT * FROM events WHERE organizer_phone = ? ORDER BY event_date ASC, id DESC", (org_phone,)).fetchall()]

        for ev in evs:
            ev.pop("organizer_pin", None)
            ev["details"] = json.loads(ev.get("details") or "{}")
            ev["tickets_left"] = max(0, ev["total_tickets"] - ev["tickets_sold"])

        ev_ids = [ev["id"] for ev in evs]
        total_regs = 0
        pending_approvals = 0
        checked_in_count = 0
        gross_revenue = 0
        if ev_ids:
            ph = ",".join("?" for _ in ev_ids)
            regs_rows = conn.execute(
                f"""
                SELECT er.approval_status, b.status AS booking_status, b.slot_amount
                FROM event_registrations er
                LEFT JOIN bookings b ON b.id = er.booking_id
                WHERE er.event_id IN ({ph})
                """,
                ev_ids,
            ).fetchall()
            for rr in regs_rows:
                if rr["booking_status"] != "cancelled":
                    total_regs += 1
                    gross_revenue += int(rr["slot_amount"] or 0)
                    if rr["approval_status"] == "pending":
                        pending_approvals += 1
                    if rr["booking_status"] == "checked_in":
                        checked_in_count += 1

        self._send_json(
            HTTPStatus.OK,
            {
                "kpis": {
                    "events_count": len(evs),
                    "registrations_count": total_regs,
                    "pending_approvals": pending_approvals,
                    "checked_in_count": checked_in_count,
                    "gross_revenue": gross_revenue,
                },
                "events": evs,
            },
        )

    def _organizer_checkin(self, conn, data: dict) -> None:
        user = self._require_role(conn, ("organizer", "owner", "admin"))
        if not user:
            return
        if not check_rate_limit("org_checkin", f"{self._client_ip()}:{user['id']}", 35, 600):
            self._send_error_json(HTTPStatus.TOO_MANY_REQUESTS, "Too many check-in attempts. Please wait a minute.")
            return
        raw_val = sanitize_text(data.get("booking_code") or data.get("code") or "", max_len=40).upper()
        match = re.search(r"\b(EV-\d{4,8}|TEAM-\d{1,6}|\d{3,6})\b", raw_val)
        token = match.group(1) if match else raw_val
        event_id = int(data["event_id"]) if str(data.get("event_id") or "").isdigit() else None
        if not token:
            self._send_error_json(HTTPStatus.BAD_REQUEST, "Enter Booking Code (EV-XXXXXX) or Bib / Team ID.")
            return

        reg = None
        if token.startswith("EV-"):
            reg = conn.execute("SELECT * FROM event_registrations WHERE UPPER(booking_code) = ?", (token,)).fetchone()
        elif event_id:
            reg = conn.execute(
                "SELECT * FROM event_registrations WHERE event_id = ? AND (UPPER(bib_number) = ? OR UPPER(booking_code) = ?)",
                (event_id, token, token),
            ).fetchone()
        else:
            reg = conn.execute(
                "SELECT * FROM event_registrations WHERE UPPER(bib_number) = ? OR UPPER(booking_code) = ? ORDER BY id DESC LIMIT 1",
                (token, token),
            ).fetchone()

        if not reg:
            self._send_error_json(HTTPStatus.NOT_FOUND, f"No participant pass found for {token}.")
            return
        if not self._organizer_owns_event(conn, user, reg["event_id"]):
            self._send_error_json(HTTPStatus.FORBIDDEN, "You can only check in participants for your own events.")
            return

        booking = None
        if reg["booking_id"]:
            booking = conn.execute("SELECT * FROM bookings WHERE id = ?", (reg["booking_id"],)).fetchone()
        else:
            booking = conn.execute("SELECT * FROM bookings WHERE booking_code = ?", (reg["booking_code"],)).fetchone()

        if booking and booking["status"] == "cancelled":
            self._send_error_json(HTTPStatus.BAD_REQUEST, f"Pass {reg['booking_code']} was cancelled.")
            return
        if booking and booking["status"] == "checked_in":
            self._send_json(HTTPStatus.OK, {"already_checked_in": True, "registration": dict(reg)})
            return

        if booking:
            conn.execute("UPDATE bookings SET status = 'checked_in', payment_status = 'paid' WHERE id = ?", (booking["id"],))
        conn.execute("UPDATE event_registrations SET payment_status = 'paid', approval_status = 'approved' WHERE id = ?", (reg["id"],))
        updated_reg = conn.execute("SELECT * FROM event_registrations WHERE id = ?", (reg["id"],)).fetchone()
        self._send_json(HTTPStatus.OK, {"already_checked_in": False, "registration": dict(updated_reg)})

    def _organizer_approve_registration(self, conn, reg_id: int, data: dict) -> None:
        user = self._require_role(conn, ("organizer", "owner", "admin"))
        if not user:
            return
        status = (data.get("status") or "approved").strip()
        if status not in ("approved", "rejected", "pending"):
            self._send_error_json(HTTPStatus.BAD_REQUEST, "Invalid approval status")
            return
        reg = conn.execute("SELECT * FROM event_registrations WHERE id = ?", (reg_id,)).fetchone()
        if not reg:
            self._send_error_json(HTTPStatus.NOT_FOUND, "Registration not found")
            return
        if not self._organizer_owns_event(conn, user, reg["event_id"]):
            self._send_error_json(HTTPStatus.FORBIDDEN, "You can only manage participants for your own events.")
            return
        conn.execute("UPDATE event_registrations SET approval_status = ? WHERE id = ?", (status, reg_id))
        log_notification(
            conn, "player", reg["phone"] or reg["participant_name"], "WhatsApp + Email",
            f"Team Status · {status.upper()}",
            f"Your entry ({reg['team_name'] or reg['participant_name']}, {reg['bib_number']}) has been {status} by the organizer.",
        )
        self._send_json(HTTPStatus.OK, {"registration_id": reg_id, "approval_status": status})

    def _organizer_update_fixtures(self, conn, event_id: int, data: dict) -> None:
        user = self._require_role(conn, ("organizer", "owner", "admin"))
        if not user:
            return
        if not self._organizer_owns_event(conn, user, event_id):
            self._send_error_json(HTTPStatus.FORBIDDEN, "You can only update fixtures for your own events.")
            return
        ev = conn.execute("SELECT * FROM events WHERE id = ?", (event_id,)).fetchone()
        if not ev:
            self._send_error_json(HTTPStatus.NOT_FOUND, "Event not found")
            return
        details = json.loads(ev["details"] or "{}")
        if "fixtures" in data and isinstance(data["fixtures"], list):
            clean_fixtures = []
            for idx, f in enumerate(data["fixtures"][:30]):
                if not isinstance(f, dict):
                    continue
                clean_fixtures.append({
                    "id": idx + 1,
                    "round": sanitize_text(f.get("round") or "Match", max_len=40),
                    "match": sanitize_text(f.get("match") or "", max_len=100),
                    "court": sanitize_text(f.get("court") or "Court 1", max_len=40),
                    "time": sanitize_text(f.get("time") or "07:00 PM", max_len=40),
                    "score": sanitize_text(f.get("score") or "Upcoming", max_len=40),
                })
            details["fixtures"] = clean_fixtures
        elif data.get("match"):
            fixtures = details.get("fixtures") or []
            if len(fixtures) < 30:
                fixtures.append({
                    "id": len(fixtures) + 1,
                    "round": sanitize_text(data.get("round") or "Match", max_len=40),
                    "match": sanitize_text(data.get("match") or "", max_len=100),
                    "court": sanitize_text(data.get("court") or "Court 1", max_len=40),
                    "time": sanitize_text(data.get("time") or "07:00 PM", max_len=40),
                    "score": sanitize_text(data.get("score") or "Upcoming", max_len=40),
                })
            details["fixtures"] = fixtures
        if "published_results" in data:
            details["published_results"] = sanitize_text(data["published_results"], max_len=400, multiline=True)
        conn.execute("UPDATE events SET details = ? WHERE id = ?", (json.dumps(details), event_id))
        self._send_json(HTTPStatus.OK, {"details": details})


def run() -> None:
    """Initialize SQLite DB and start the multi-threaded server."""
    init_db()
    port = int(os.environ.get("PORT", "8080"))
    server = ThreadingHTTPServer(("0.0.0.0", port), PlayPassHandler)
    print(f"PlayPass MVP running at http://localhost:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down PlayPass server.")
        server.server_close()


if __name__ == "__main__":
    run()
