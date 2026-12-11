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


def _secret_key() -> bytes:
    return (os.environ.get("PLAYPASS_SESSION_SECRET") or "playpass-dev-secret-change-in-prod").encode("utf-8")


def razorpay_enabled() -> bool:
    return bool(os.environ.get("RAZORPAY_KEY_ID") and os.environ.get("RAZORPAY_KEY_SECRET"))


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
        "razorpay_key_id": os.environ.get("RAZORPAY_KEY_ID", "") if rzp_on else "",
        "convenience_fee_inr": get_convenience_fee(),
        "gateway_fee_pct": get_gateway_fee_pct(),
        "sms_enabled": sms_on,
        "sms_provider": "Fast2SMS" if os.environ.get("FAST2SMS_API_KEY") else ("Twilio" if os.environ.get("TWILIO_ACCOUNT_SID") else "QuickVerify"),
        "whatsapp_enabled": wa_on,
        "google_client_id": os.environ.get("GOOGLE_CLIENT_ID", ""),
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


def create_razorpay_order(amount_inr: int, receipt: str, notes: dict) -> dict:
    """Create a real Razorpay Order via REST API (amount in paise)."""
    key_id = os.environ["RAZORPAY_KEY_ID"]
    key_secret = os.environ["RAZORPAY_KEY_SECRET"]
    auth = base64.b64encode(f"{key_id}:{key_secret}".encode("utf-8")).decode("ascii")
    payload = json.dumps(
        {
            "amount": int(amount_inr) * 100,
            "currency": "INR",
            "receipt": receipt[:40],
            "notes": notes,
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        "https://api.razorpay.com/v1/orders",
        data=payload,
        headers={
            "Authorization": f"Basic {auth}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=12) as resp:
        return json.loads(resp.read().decode("utf-8"))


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
