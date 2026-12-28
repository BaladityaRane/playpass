"""Production integrations layer for PlayPass (Zero external dependencies).

Automatically reads `.env` / environment variables and switches seamlessly between:
- Live mode (Razorpay Orders + HMAC verification, Fast2SMS / Twilio OTP, Meta WhatsApp Cloud API)
- Local Sandbox mode (deterministic testing with zero credentials required)
"""

import base64
import hashlib
import hmac
import json
import os
import secrets
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT_DIR = Path(__file__).parent


def load_env_file() -> None:
    """Load key=value pairs from `.env` if present without overriding real environment variables."""
    env_path = ROOT_DIR / ".env"
    if not env_path.exists():
        return
    for raw in env_path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k = k.strip()
        v = v.strip().strip('"').strip("'")
        if k and k not in os.environ:
            os.environ[k] = v


load_env_file()


_EPHEMERAL_FALLBACK_SECRET = os.urandom(32)


def _secret_key() -> bytes:
    env_secret = os.environ.get("PLAYPASS_SESSION_SECRET", "").strip()
    if env_secret:
        return env_secret.encode("utf-8")
    return _EPHEMERAL_FALLBACK_SECRET


_PBKDF2_PREFIX = "pbkdf2_sha256"
_PBKDF2_ITERS = 210_000


def hash_secret(raw_secret: str, iterations: int = _PBKDF2_ITERS) -> str:
    """Hash a password, PIN, or OTP using PBKDF2-HMAC-SHA256 with a random 16-byte salt."""
    val = str(raw_secret or "")
    salt = os.urandom(16)
    dk = hashlib.pbkdf2_hmac("sha256", val.encode("utf-8"), salt, iterations)
    return f"{_PBKDF2_PREFIX}${iterations}${salt.hex()}${dk.hex()}"


def verify_secret(raw_secret: str, stored_value: str) -> bool:
    """Constant-time verification against a PBKDF2 hash (or legacy env plaintext)."""
    candidate = str(raw_secret or "")
    stored = str(stored_value or "")
    if not candidate or not stored:
        return False
    if stored.startswith(f"{_PBKDF2_PREFIX}$"):
        try:
            _, iters_s, salt_hex, hash_hex = stored.split("$", 3)
            iters = max(100_000, int(iters_s))
            salt = bytes.fromhex(salt_hex)
            expected = bytes.fromhex(hash_hex)
            actual = hashlib.pbkdf2_hmac("sha256", candidate.encode("utf-8"), salt, iters)
            return hmac.compare_digest(actual, expected)
        except Exception:
            return False
    return hmac.compare_digest(candidate, stored)


def csprng_digits(length: int = 6) -> str:
    """Generate cryptographically random numeric OTP/PIN strings using secrets."""
    n = max(4, min(12, int(length)))
    low = 10 ** (n - 1)
    span = 9 * low
    return str(low + secrets.randbelow(span))


def razorpay_enabled() -> bool:
    return bool(os.environ.get("RAZORPAY_KEY_ID") and os.environ.get("RAZORPAY_KEY_SECRET"))


def razorpay_is_live_mode() -> bool:
    return razorpay_enabled() and os.environ.get("RAZORPAY_KEY_ID", "").strip().startswith("rzp_live_")


def https_configured() -> bool:
    return os.environ.get("PLAYPASS_BASE_URL", "").strip().lower().startswith("https://")


def get_payment_mode() -> str:
    if razorpay_enabled():
        return "razorpay"
    mode = (os.environ.get("PLAYPASS_PAYMENT_MODE") or "razorpay_sandbox").strip().lower()
    return "pilot" if mode == "pilot" else "razorpay_sandbox"


def get_convenience_fee() -> int:
    try:
        return max(0, int(os.environ.get("PLAYPASS_CONVENIENCE_FEE", "0") or 0))
    except ValueError:
        return 0


def get_gateway_fee_pct() -> float:
    try:
        return max(0.0, float(os.environ.get("PLAYPASS_GATEWAY_FEE_PCT", "2.36") or 2.36))
    except ValueError:
        return 2.36


def sms_enabled() -> bool:
    return bool(
        os.environ.get("FAST2SMS_API_KEY")
        or (os.environ.get("TWILIO_ACCOUNT_SID") and os.environ.get("TWILIO_AUTH_TOKEN") and os.environ.get("TWILIO_FROM"))
    )


def whatsapp_enabled() -> bool:
    return bool(os.environ.get("WHATSAPP_TOKEN") and os.environ.get("WHATSAPP_PHONE_ID"))


def get_public_config() -> dict:
    """Return non-secret runtime capability flags for the SPA frontend & Admin checklist."""
    rzp_on = razorpay_enabled()
    pay_mode = get_payment_mode()
    sms_on = sms_enabled()
    wa_on = whatsapp_enabled()
    return {
        "mode": "live" if (rzp_on and sms_on) else ("hybrid" if (rzp_on or sms_on or wa_on) else "sandbox"),
        "payment_mode": pay_mode,
        "pilot_mode": pay_mode == "pilot",
        "is_pilot": pay_mode == "pilot",
        "razorpay_enabled": rzp_on,
        "is_live_gateway": razorpay_is_live_mode(),
        "razorpay_key_id": os.environ.get("RAZORPAY_KEY_ID", "") if rzp_on else "",
        "convenience_fee_inr": get_convenience_fee(),
        "gateway_fee_pct": get_gateway_fee_pct(),
        "sms_enabled": sms_on,
        "sms_provider": "Fast2SMS" if os.environ.get("FAST2SMS_API_KEY") else ("Twilio" if os.environ.get("TWILIO_ACCOUNT_SID") else "QuickVerify"),
        "whatsapp_enabled": wa_on,
        "google_client_id": os.environ.get("GOOGLE_CLIENT_ID", ""),
        "google_signin_enabled": bool(os.environ.get("GOOGLE_CLIENT_ID", "").strip()),
        "base_url": os.environ.get("PLAYPASS_BASE_URL", "http://localhost:8080"),
    }


def create_session_token(user: dict, ttl_seconds: int = 86400 * 14) -> str:
    """Sign a compact HMAC-SHA256 bearer/cookie session token."""
    payload = {
        "uid": user["id"],
        "phone": user["phone"],
        "role": user.get("role") or "player",
        "exp": int(time.time()) + ttl_seconds,
    }
    raw = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    b64 = base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")
    sig = hmac.new(_secret_key(), b64.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{b64}.{sig}"


def verify_session_token(token: str):
    """Verify HMAC token signature and expiry; returns payload dict or None."""
    if not token or "." not in token:
        return None
    try:
        b64, sig = token.split(".", 1)
        expected = hmac.new(_secret_key(), b64.encode("ascii"), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected):
            return None
        pad = "=" * (-len(b64) % 4)
        payload = json.loads(base64.urlsafe_b64decode(b64 + pad).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        return payload
    except Exception:
        return None


def create_guest_pass_token(booking_code: str, ttl_seconds: int = 86400 * 60) -> str:
    """Sign a compact HMAC-SHA256 guest pass token bound to a single booking_code."""
    clean_code = str(booking_code or "").strip().upper()
    payload = {"bc": clean_code, "exp": int(time.time()) + ttl_seconds}
    raw = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    b64 = base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")
    sig = hmac.new(_secret_key(), b64.encode("ascii"), hashlib.sha256).hexdigest()
    return f"{b64}.{sig}"


def verify_guest_pass_token(token: str):
    """Verify guest booking pass token; returns booking_code or None."""
    if not token or "." not in token:
        return None
    try:
        b64, sig = token.strip().split(".", 1)
        expected = hmac.new(_secret_key(), b64.encode("ascii"), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected):
            return None
        pad = "=" * (-len(b64) % 4)
        payload = json.loads(base64.urlsafe_b64decode(b64 + pad).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        bc = str(payload.get("bc") or "").strip().upper()
        return bc or None
    except Exception:
        return None


_RATE_LOCK = threading.Lock()
_RATE_BUCKETS: dict = {}


def check_rate_limit(bucket: str, key: str, max_hits: int, window_seconds: int) -> bool:
    """Thread-safe sliding-window rate limiter. Returns True if allowed, False if throttled."""
    now = time.time()
    cutoff = now - window_seconds
    composite = f"{bucket}:{key}"
    with _RATE_LOCK:
        hits = [t for t in _RATE_BUCKETS.get(composite, []) if t > cutoff]
        if len(hits) >= max_hits:
            _RATE_BUCKETS[composite] = hits
            return False
        hits.append(now)
        _RATE_BUCKETS[composite] = hits
        if len(_RATE_BUCKETS) > 5000:
            stale_keys = [k for k, vals in _RATE_BUCKETS.items() if not vals or vals[-1] <= cutoff]
            for k in stale_keys[:2500]:
                _RATE_BUCKETS.pop(k, None)
        return True


def _razorpay_request(method: str, api_path: str, payload_dict=None) -> dict:
    """Execute authenticated Razorpay REST API call using server-side Key ID & Secret."""
    key_id = os.environ["RAZORPAY_KEY_ID"]
    key_secret = os.environ["RAZORPAY_KEY_SECRET"]
    auth = base64.b64encode(f"{key_id}:{key_secret}".encode("utf-8")).decode("ascii")
    body_bytes = json.dumps(payload_dict).encode("utf-8") if payload_dict is not None else None
    headers = {"Authorization": f"Basic {auth}"}
    if body_bytes is not None:
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(
        f"https://api.razorpay.com{api_path}",
        data=body_bytes,
        headers=headers,
        method=method.upper(),
    )
    with urllib.request.urlopen(req, timeout=12) as resp:
        return json.loads(resp.read().decode("utf-8"))


def create_razorpay_order(amount_inr: int, receipt: str, notes: dict) -> dict:
    """Create a real Razorpay Order via REST API (amount in paise)."""
    return _razorpay_request(
        "POST",
        "/v1/orders",
        {
            "amount": int(amount_inr) * 100,
            "currency": "INR",
            "receipt": receipt[:40],
            "notes": notes,
        },
    )


def fetch_razorpay_order(order_id: str) -> dict:
    """Fetch authoritative Razorpay Order state from api.razorpay.com."""
    safe_id = urllib.parse.quote(str(order_id or "").strip(), safe="")
    return _razorpay_request("GET", f"/v1/orders/{safe_id}")


def fetch_razorpay_payment(payment_id: str) -> dict:
    """Fetch authoritative Razorpay Payment state & amount from api.razorpay.com."""
    safe_id = urllib.parse.quote(str(payment_id or "").strip(), safe="")
    return _razorpay_request("GET", f"/v1/payments/{safe_id}")


def refund_razorpay_payment(payment_id: str, amount_inr: int, notes: dict = None) -> dict:
    """Issue a real refund via Razorpay Refunds API (amount in paise)."""
    safe_id = urllib.parse.quote(str(payment_id or "").strip(), safe="")
    payload = {"amount": int(amount_inr) * 100}
    if notes:
        payload["notes"] = notes
    return _razorpay_request("POST", f"/v1/payments/{safe_id}/refund", payload)


def verify_google_id_token(id_token: str):
    """Verify Google Sign-In ID token via Google tokeninfo and check aud against GOOGLE_CLIENT_ID."""
    client_id = os.environ.get("GOOGLE_CLIENT_ID", "").strip()
    tok = str(id_token or "").strip()
    if not client_id or not tok:
        return None
    try:
        url = f"https://oauth2.googleapis.com/tokeninfo?id_token={urllib.parse.quote(tok)}"
        req = urllib.request.Request(url, method="GET")
        with urllib.request.urlopen(req, timeout=8) as resp:
            info = json.loads(resp.read().decode("utf-8"))
        if info.get("aud") != client_id:
            return None
        if str(info.get("email_verified")).lower() != "true":
            return None
        return info
    except Exception:
        return None


def verify_razorpay_signature(order_id: str, payment_id: str, signature: str) -> bool:
    """Verify Razorpay checkout payment signature using HMAC-SHA256."""
    secret = os.environ.get("RAZORPAY_KEY_SECRET", "").encode("utf-8")
    if not secret or not order_id or not payment_id or not signature:
        return False
    msg = f"{order_id}|{payment_id}".encode("utf-8")
    expected = hmac.new(secret, msg, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


def verify_webhook_signature(raw_body: bytes, header_sig: str) -> bool:
    """Verify Razorpay webhook HMAC-SHA256 signature."""
    secret = os.environ.get("RAZORPAY_WEBHOOK_SECRET", "").encode("utf-8")
    if not secret or not header_sig:
        return False
    expected = hmac.new(secret, raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, header_sig)


def send_sms_otp(phone10: str, code: str) -> tuple:
    """Dispatch OTP via Fast2SMS or Twilio if configured; returns (delivered_live, status_note)."""
    fast_key = os.environ.get("FAST2SMS_API_KEY", "").strip()
    if fast_key:
        try:
            params = urllib.parse.urlencode(
                {
                    "authorization": fast_key,
                    "route": "otp",
                    "variables_values": code,
                    "numbers": phone10,
                }
            )
            req = urllib.request.Request(f"https://www.fast2sms.com/dev/bulkV2?{params}", method="GET")
            with urllib.request.urlopen(req, timeout=10) as resp:
                body = json.loads(resp.read().decode("utf-8"))
                if body.get("return"):
                    return True, "Sent via Fast2SMS"
                return False, f"Fast2SMS error: {body.get('message')}"
        except Exception as exc:
            return False, f"Fast2SMS failed: {exc}"

    tw_sid = os.environ.get("TWILIO_ACCOUNT_SID", "").strip()
    tw_tok = os.environ.get("TWILIO_AUTH_TOKEN", "").strip()
    tw_from = os.environ.get("TWILIO_FROM", "").strip()
    if tw_sid and tw_tok and tw_from:
        try:
            auth = base64.b64encode(f"{tw_sid}:{tw_tok}".encode("utf-8")).decode("ascii")
            form = urllib.parse.urlencode(
                {
                    "To": f"+91{phone10}",
                    "From": tw_from,
                    "Body": f"Your PlayPass verification code is {code}. Valid for 10 minutes.",
                }
            ).encode("utf-8")
            req = urllib.request.Request(
                f"https://api.twilio.com/2010-04-01/Accounts/{tw_sid}/Messages.json",
                data=form,
                headers={"Authorization": f"Basic {auth}"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=10) as resp:
                if 200 <= resp.status < 300:
                    return True, "Sent via Twilio SMS"
        except Exception as exc:
            return False, f"Twilio SMS failed: {exc}"

    return False, "Sandbox OTP (configure FAST2SMS_API_KEY or TWILIO_* in .env for real SMS)"


def send_whatsapp_message(phone10: str, message_text: str) -> tuple:
    """Dispatch confirmation via Meta WhatsApp Cloud API if configured."""
    token = os.environ.get("WHATSAPP_TOKEN", "").strip()
    phone_id = os.environ.get("WHATSAPP_PHONE_ID", "").strip()
    if not token or not phone_id or len(phone10) != 10:
        return False, "Sandbox logged"
    try:
        payload = json.dumps(
            {
                "messaging_product": "whatsapp",
                "to": f"91{phone10}",
                "type": "text",
                "text": {"body": message_text},
            }
        ).encode("utf-8")
        req = urllib.request.Request(
            f"https://graph.facebook.com/v20.0/{phone_id}/messages",
            data=payload,
            headers={
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=10) as resp:
            if 200 <= resp.status < 300:
                return True, "Sent via WhatsApp Cloud API"
    except Exception as exc:
        return False, f"WhatsApp API error: {exc}"
    return False, "WhatsApp dispatch skipped"
