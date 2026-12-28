# PlayPass — Sports Turfs, Courts & Events Platform

Full-stack web app & PWA for booking Football, Cricket, Pickleball, and Padel turfs/courts as well as registering for Marathons, Run Clubs, and Tournaments — launching live in Indore with Bhopal & Dewas onboarding next.

Built with zero external package dependencies (`python3 server.py` + SQLite WAL + vanilla JS/CSS PWA), ready to run locally in **Sandbox mode** or switch to **Live production** via `.env`.

## Quick Start (Local ₹0 Pilot Mode)

```bash
python3 server.py
```

Open `http://localhost:8080`. Without `.env`, PlayPass runs in **₹0 Pilot Mode** (Pay at Venue + Direct Owner UPI + Click-to-WhatsApp `wa.me` confirmations).

## Put It Online for ₹0 (2 Options)

### Option A — Instant Live HTTPS URL from Your Mac (For Pitching Turf Owners Today)
With `python3 server.py` running locally, run this in another Terminal tab (uses built-in macOS `ssh`, zero installs, zero cost, keeps your local `playpass.db` intact):

```bash
ssh -R 80:localhost:8080 nokey@localhost.run
```

Copy the `https://....lhr.life` link printed in Terminal and open it on your phone or a turf owner's phone.

### Option B — 24/7 Free Public Website (GitHub + Render)
1. Push this folder to a free GitHub repository (`.gitignore` excludes local `.env` and `playpass.db`).
2. Create a free **Web Service** on Render (connected to your GitHub repo) — `render.yaml` and `Dockerfile` are already included.
3. Set `ADMIN_PASSCODE` when Render prompts you (`ADMIN_PHONE_NUMBERS` is pre-set to `8103603036`).
4. Note: Render's free tier sleeps when idle and resets local container files on redeploy. When ready for permanent 24/7 data, upgrade to a persistent disk or external database.

## Role Logins (Separated Player, Owner & Admin)
- **Players:** Browse freely as guests, or sign in with Phone + Quick Verify.
- **Turf Owners:** Tap **Turf Owner Login →** in the footer or Profile, enter their registered `owner_phone` + their **6-digit Owner PIN** (stored as salted PBKDF2-HMAC-SHA256 hashes; Admin can rotate PINs anytime inside `/admin`).
- **Admin (`8103603036` — Baladitya):** Sign in with `8103603036` + your `ADMIN_PASSCODE` configured in `.env` or your Render environment variables.

## Going Live in Production (`.env`)

Copy `.env.example` to `.env` and add real credentials — PlayPass automatically switches each channel to Live mode:

```bash
cp .env.example .env
```

- **Payments (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`)**: Opens official Razorpay UPI/Card Checkout (`POST /api/payments/create-order`) and verifies HMAC-SHA256 signatures (`POST /api/payments/verify`, `POST /api/webhooks/razorpay`).
- **SMS OTP (`FAST2SMS_API_KEY` or `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_FROM`)**: Dispatches live 6-digit verification OTPs (PBKDF2-hashed with 5-attempt lockout).
- **WhatsApp Confirmations (`WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`)**: Dispatches booking & QR pass alerts via Meta WhatsApp Cloud API.
- **Deploy anywhere**: Includes `Procfile`, `Dockerfile`, `PORT`, `PLAYPASS_DB_PATH`, and `PLAYPASS_SESSION_SECRET`.

## Key Features Implemented

- **Player Booking (< 4 taps)**: Forgiving search (`"futbal near vijay nagar"`), List & interactive Map view, Available Now / Tonight filters, real-time 5-minute slot holds (`slot_holds`), 60/90-min durations, squad count & 25% advance/full payment, UPI-first checkout, `.ics` calendar export, Google Maps directions, 1-tap Next-Week Rebook, and Group Split payment tracking (`booking_splits`).
- **Marathon & Tournament Engine**: Per-category pricing/capacity locks, auto Bib allotment, T-shirt sizing totals, health declaration & e-signature waiver, team approvals, live fixtures & CSV participant export.
- **Venue Owner & Admin Consoles**: One-hand Owner Day Slot Board, counter walk-in (`Reserved by venue`) sync, peak/off-peak rates, slot/date blocking, QR check-in verification, payout settlements (`UTR`), dispute resolution, and Go-Live Integrations status monitor.
- **Accessibility & PWA**: Light & Dark theme switcher, English & Hindi (`EN / हिं`) UI toggle, `>= 44px` mobile tap targets, bottom filter sheet, skeleton loading, and offline-capable Service Worker (`static/sw.js`).
