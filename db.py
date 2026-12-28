"""SQLite database schema and seed data for PlayPass v1 closed-loop MVP."""

import json
import os
import sqlite3
from datetime import date, timedelta
from pathlib import Path

from integrations import hash_secret

DB_PATH = Path(os.environ.get("PLAYPASS_DB_PATH") or (Path(__file__).parent / "playpass.db"))

TIME_SLOTS = [
    f"{m // 60:02d}:{m % 60:02d} - {(m + 60) // 60:02d}:{(m + 60) % 60:02d}"
    for m in range(6 * 60, 23 * 60 + 30, 30)
]

PEAK_SLOTS = {
    f"{m // 60:02d}:{m % 60:02d} - {(m + 60) // 60:02d}:{(m + 60) % 60:02d}"
    for m in range(18 * 60, 22 * 60, 30)
}

SPORT_IMAGES = {
    "Football": "/static/images/football-turf.jpg",
    "Cricket": "/static/images/cricket-turf.jpg",
    "Pickleball": "/static/images/pickleball-club.jpg",
    "Padel": "/static/images/padel-courts.jpg",
    "Running": "/static/images/marathon-run.jpg",
    "Competition": "/static/images/sports-tournament.jpg",
}


def get_connection() -> sqlite3.Connection:
    """Return a SQLite connection configured with row factory and foreign keys."""
    conn = sqlite3.connect(DB_PATH, timeout=10.0, isolation_level=None)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA journal_mode = WAL;")
    return conn


def init_db() -> None:
    """Create or migrate tables to v1 closed-loop schema and seed MP venues/events."""
    conn = get_connection()
    try:
        cols = {row["name"] for row in conn.execute("PRAGMA table_info(venues)").fetchall()}
        b_cols = {row["name"] for row in conn.execute("PRAGMA table_info(bookings)").fetchall()}
        e_cols = {row["name"] for row in conn.execute("PRAGMA table_info(events)").fetchall()}
        if (cols and "specs" not in cols) or (b_cols and "duration_mins" not in b_cols) or (e_cols and "details" not in e_cols):
            conn.executescript(
                """
                DROP TABLE IF EXISTS event_registrations;
                DROP TABLE IF EXISTS event_categories;
                DROP TABLE IF EXISTS notifications;
                DROP TABLE IF EXISTS reviews;
                DROP TABLE IF EXISTS bookings;
                DROP TABLE IF EXISTS blocked_slots;
                DROP TABLE IF EXISTS open_games;
                DROP TABLE IF EXISTS events;
                DROP TABLE IF EXISTS courts;
                DROP TABLE IF EXISTS venues;
                DROP TABLE IF EXISTS otp_codes;
                DROP TABLE IF EXISTS users;
                """
            )

        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                phone TEXT UNIQUE NOT NULL,
                name TEXT NOT NULL,
                auth_provider TEXT NOT NULL DEFAULT 'phone_otp',
                role TEXT NOT NULL DEFAULT 'player',
                profile_json TEXT NOT NULL DEFAULT '{}',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS otp_codes (
                phone TEXT PRIMARY KEY,
                code TEXT NOT NULL,
                attempts INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS venues (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                city TEXT NOT NULL,
                area TEXT NOT NULL,
                sport TEXT NOT NULL,
                rating REAL NOT NULL DEFAULT 4.8,
                reviews_count INTEGER NOT NULL DEFAULT 0,
                price_per_hour INTEGER NOT NULL,
                peak_price_per_hour INTEGER NOT NULL,
                commission_pct REAL NOT NULL DEFAULT 10.0,
                amenities TEXT NOT NULL DEFAULT '[]',
                image_url TEXT NOT NULL,
                badge TEXT DEFAULT '',
                description TEXT NOT NULL,
                turf_size TEXT NOT NULL,
                surface_spec TEXT NOT NULL,
                lighting_spec TEXT NOT NULL,
                parking_info TEXT NOT NULL,
                cancellation_policy TEXT NOT NULL,
                open_hours TEXT NOT NULL DEFAULT '06:00 AM - 11:30 PM',
                owner_name TEXT NOT NULL DEFAULT 'Venue Partner',
                owner_phone TEXT NOT NULL DEFAULT '9826000000',
                owner_upi_id TEXT NOT NULL DEFAULT '',
                owner_pin TEXT NOT NULL DEFAULT '',
                approval_status TEXT NOT NULL DEFAULT 'approved',
                lat REAL NOT NULL DEFAULT 22.7196,
                lng REAL NOT NULL DEFAULT 75.8577,
                specs TEXT NOT NULL DEFAULT '{}'
            );

            CREATE TABLE IF NOT EXISTS courts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                venue_id INTEGER NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
                name TEXT NOT NULL,
                surface TEXT NOT NULL,
                max_players INTEGER NOT NULL DEFAULT 10,
                price_modifier REAL NOT NULL DEFAULT 1.0
            );

            CREATE TABLE IF NOT EXISTS events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                sport TEXT NOT NULL,
                category TEXT NOT NULL DEFAULT 'Competition',
                city TEXT NOT NULL,
                venue_name TEXT NOT NULL,
                event_date TEXT NOT NULL,
                event_time TEXT NOT NULL,
                price INTEGER NOT NULL,
                total_tickets INTEGER NOT NULL,
                tickets_sold INTEGER NOT NULL DEFAULT 0,
                badge TEXT DEFAULT '',
                highlights TEXT NOT NULL DEFAULT '[]',
                description TEXT NOT NULL,
                image_url TEXT NOT NULL,
                details TEXT NOT NULL DEFAULT '{}'
            );

            CREATE TABLE IF NOT EXISTS event_categories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
                name TEXT NOT NULL,
                price INTEGER NOT NULL,
                capacity INTEGER NOT NULL,
                sold INTEGER NOT NULL DEFAULT 0,
                age_rule TEXT NOT NULL DEFAULT '16+ yrs',
                cutoff TEXT NOT NULL DEFAULT '',
                bib_start INTEGER NOT NULL DEFAULT 1001
            );

            CREATE TABLE IF NOT EXISTS event_registrations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                booking_id INTEGER REFERENCES bookings(id) ON DELETE CASCADE,
                event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
                category_id INTEGER REFERENCES event_categories(id) ON DELETE SET NULL,
                booking_code TEXT NOT NULL,
                category_name TEXT NOT NULL,
                participant_name TEXT NOT NULL,
                age INTEGER DEFAULT 24,
                gender TEXT DEFAULT 'Prefer not to say',
                phone TEXT DEFAULT '',
                email TEXT DEFAULT '',
                emergency_contact TEXT DEFAULT '',
                blood_group TEXT DEFAULT 'O+',
                tshirt_size TEXT DEFAULT 'M',
                entry_type TEXT DEFAULT 'Solo',
                skill_level TEXT DEFAULT 'Open',
                team_name TEXT DEFAULT '',
                roster_count INTEGER DEFAULT 1,
                roster_members TEXT DEFAULT '',
                split_mode TEXT DEFAULT 'captain_pays',
                bib_number TEXT DEFAULT '',
                waiver_accepted INTEGER NOT NULL DEFAULT 1,
                waiver_signature TEXT NOT NULL DEFAULT '',
                waiver_timestamp TEXT NOT NULL,
                approval_status TEXT NOT NULL DEFAULT 'approved',
                payment_status TEXT NOT NULL DEFAULT 'paid',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS blocked_slots (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                court_id INTEGER NOT NULL REFERENCES courts(id) ON DELETE CASCADE,
                booking_date TEXT NOT NULL,
                slot_time TEXT NOT NULL,
                reason TEXT NOT NULL DEFAULT 'Maintenance'
            );

            CREATE TABLE IF NOT EXISTS bookings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                booking_code TEXT UNIQUE NOT NULL,
                kind TEXT NOT NULL DEFAULT 'venue',
                booking_source TEXT NOT NULL DEFAULT 'online',
                user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
                venue_id INTEGER REFERENCES venues(id) ON DELETE SET NULL,
                court_id INTEGER REFERENCES courts(id) ON DELETE SET NULL,
                event_id INTEGER REFERENCES events(id) ON DELETE SET NULL,
                booking_date TEXT NOT NULL,
                slot_time TEXT NOT NULL,
                customer_name TEXT NOT NULL,
                customer_phone TEXT DEFAULT '',
                spots_booked INTEGER NOT NULL DEFAULT 1,
                duration_mins INTEGER NOT NULL DEFAULT 60,
                players_count INTEGER NOT NULL DEFAULT 10,
                pay_mode TEXT NOT NULL DEFAULT 'full',
                amount_due_at_venue INTEGER NOT NULL DEFAULT 0,
                slot_amount INTEGER NOT NULL,
                convenience_fee INTEGER NOT NULL DEFAULT 0,
                total_amount INTEGER NOT NULL,
                commission_amount INTEGER NOT NULL DEFAULT 0,
                net_venue_payout INTEGER NOT NULL DEFAULT 0,
                payment_method TEXT NOT NULL DEFAULT 'UPI',
                payment_ref TEXT NOT NULL DEFAULT '',
                payment_status TEXT NOT NULL DEFAULT 'paid',
                payout_status TEXT NOT NULL DEFAULT 'pending',
                payout_ref TEXT DEFAULT '',
                refund_amount INTEGER NOT NULL DEFAULT 0,
                refund_status TEXT NOT NULL DEFAULT 'none',
                dispute_status TEXT NOT NULL DEFAULT 'none',
                dispute_note TEXT DEFAULT '',
                status TEXT NOT NULL DEFAULT 'confirmed',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS reviews (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                venue_id INTEGER NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
                booking_id INTEGER UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
                user_name TEXT NOT NULL,
                rating INTEGER NOT NULL,
                comment TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS notifications (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                recipient_role TEXT NOT NULL,
                recipient TEXT NOT NULL,
                channel TEXT NOT NULL,
                title TEXT NOT NULL,
                message TEXT NOT NULL,
                is_read INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS slot_holds (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                court_id INTEGER NOT NULL REFERENCES courts(id) ON DELETE CASCADE,
                booking_date TEXT NOT NULL,
                slot_time TEXT NOT NULL,
                session_id TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                created_at TEXT NOT NULL,
                UNIQUE(court_id, booking_date, slot_time)
            );

            CREATE TABLE IF NOT EXISTS booking_splits (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
                player_name TEXT NOT NULL,
                phone TEXT DEFAULT '',
                share_amount INTEGER NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending',
                created_at TEXT NOT NULL
            );
            """
        )

        # Safe additive migrations for existing databases
        u_cols = {row["name"] for row in conn.execute("PRAGMA table_info(users)").fetchall()}
        if "role" not in u_cols:
            conn.execute("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'player'")
        if "profile_json" not in u_cols:
            conn.execute("ALTER TABLE users ADD COLUMN profile_json TEXT NOT NULL DEFAULT '{}'")
        otp_cols = {row["name"] for row in conn.execute("PRAGMA table_info(otp_codes)").fetchall()}
        if "attempts" not in otp_cols:
            conn.execute("ALTER TABLE otp_codes ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0")
        b_cols_after = {row["name"] for row in conn.execute("PRAGMA table_info(bookings)").fetchall()}
        if "gateway_order_id" not in b_cols_after:
            conn.execute("ALTER TABLE bookings ADD COLUMN gateway_order_id TEXT DEFAULT ''")
        v_cols = {row["name"] for row in conn.execute("PRAGMA table_info(venues)").fetchall()}
        if "owner_upi_id" not in v_cols:
            conn.execute("ALTER TABLE venues ADD COLUMN owner_upi_id TEXT NOT NULL DEFAULT ''")
        if "owner_pin" not in v_cols:
            conn.execute("ALTER TABLE venues ADD COLUMN owner_pin TEXT NOT NULL DEFAULT ''")
        sh_cols = {row["name"] for row in conn.execute("PRAGMA table_info(slot_holds)").fetchall()}
        if "duration_mins" not in sh_cols:
            conn.execute("ALTER TABLE slot_holds ADD COLUMN duration_mins INTEGER NOT NULL DEFAULT 60")
        ev_cols = {row["name"] for row in conn.execute("PRAGMA table_info(events)").fetchall()}
        if "organizer_phone" not in ev_cols:
            conn.execute("ALTER TABLE events ADD COLUMN organizer_phone TEXT NOT NULL DEFAULT ''")
        if "organizer_pin" not in ev_cols:
            conn.execute("ALTER TABLE events ADD COLUMN organizer_pin TEXT NOT NULL DEFAULT ''")
        if "organizer_upi_id" not in ev_cols:
            conn.execute("ALTER TABLE events ADD COLUMN organizer_upi_id TEXT NOT NULL DEFAULT ''")
        if "approval_status" not in ev_cols:
            conn.execute("ALTER TABLE events ADD COLUMN approval_status TEXT NOT NULL DEFAULT 'approved'")
        conn.commit()

        if conn.execute("SELECT COUNT(*) FROM venues").fetchone()[0] == 0:
            _seed_data(conn)
        ensure_rich_demo_bookings(conn)

        conn.execute(
            "UPDATE venues SET owner_upi_id = owner_phone || '@upi' WHERE COALESCE(owner_upi_id, '') = '' AND owner_phone != ''"
        )
        missing_pins = conn.execute("SELECT id FROM venues WHERE COALESCE(owner_pin, '') = ''").fetchall()
        for row in missing_pins:
            pin = f"{100000 + ((row['id'] * 7919 + 42131) % 899999)}"
            conn.execute("UPDATE venues SET owner_pin = ? WHERE id = ?", (hash_secret(pin), row["id"]))

        # Upgrade any existing plaintext owner PINs to PBKDF2-HMAC-SHA256 hashes
        for vrow in conn.execute("SELECT id, owner_pin FROM venues WHERE owner_pin != ''").fetchall():
            vp = str(vrow["owner_pin"] or "")
            if not vp.startswith("pbkdf2_sha256$"):
                conn.execute("UPDATE venues SET owner_pin = ? WHERE id = ?", (hash_secret(vp), vrow["id"]))

        for erow in conn.execute("SELECT id, details, organizer_phone, organizer_pin, organizer_upi_id FROM events").fetchall():
            try:
                det = json.loads(erow["details"] or "{}")
            except Exception:
                det = {}
            oph = str(erow["organizer_phone"] or det.get("organizer_phone") or "9826088400").strip()
            oupi = str(erow["organizer_upi_id"] or det.get("organizer_upi_id") or (f"{oph}@upi" if oph else "")).strip()
            opin = str(erow["organizer_pin"] or "").strip() or f"{100000 + ((erow['id'] * 6553 + 27109) % 899999)}"
            hashed_opin = opin if opin.startswith("pbkdf2_sha256$") else hash_secret(opin)
            conn.execute(
                "UPDATE events SET organizer_phone = ?, organizer_upi_id = ?, organizer_pin = ? WHERE id = ?",
                (oph, oupi, hashed_opin, erow["id"]),
            )
        # Ensure primary Admin account is Baladitya (8103603036)
        conn.execute(
            "INSERT OR IGNORE INTO users (phone, name, auth_provider, role, created_at) VALUES ('8103603036', 'Baladitya', 'phone_otp', 'admin', ?)",
            (date.today().isoformat() + "T09:00:00",),
        )
        conn.execute(
            "UPDATE users SET name = 'Baladitya', role = 'admin' WHERE phone = '8103603036'"
        )
        conn.execute(
            "UPDATE users SET role = 'player' WHERE phone = '9826011223'"
        )
        conn.commit()
    finally:
        conn.close()


OLD_DEMO_VENUE_NAMES = (
    "TurfPark Pro Arena",
    "Malwa Strikers Box Cricket",
    "Indore Pickleball Social",
    "GlassHaus Padel Club",
    "KickOff Arena MR-10",
    "Holkar Box Cricket & Nets",
    "Narmada Turf Cricket Arena",
    "Super Corridor 7v7 Football Hub",
    "Palasia Rooftop Pickleball Club",
    "Apex Rooftop Turf (Pending Review)",
)


def _make_venue_specs(
    sport: str,
    best_for: list,
    landmark: str,
    popular_slots: str,
    last_booked: str,
    rain_policy: str,
    turf_size: str,
    surface_spec: str,
    lighting_spec: str,
    parking_info: str,
    max_players: int,
    extra_note: str = "",
) -> dict:
    """Build consistent sport_specs and 9-tile facilities metadata for a venue."""
    if sport == "Cricket":
        sport_specs = {
            "surface_type": surface_spec,
            "cricket_format": f"Box Cricket Enclosure · {turf_size}",
            "ball_type": "Tennis & Soft Tape Ball Allowed (No Leather Ball)",
            "bowling_machine": extra_note or "Manual bowling / Practice cage",
            "lighting_quality": lighting_spec,
            "fencing_netting": "Full 30ft High Netting Enclosure",
            "max_players": f"Up to {max_players} players per slot",
            "equipment": "Bats, stumps & tennis balls provided free",
        }
    elif sport in ("Pickleball", "Padel"):
        sport_specs = {
            "court_environment": f"{turf_size} · Pro Courts",
            "surface_wall_type": surface_spec,
            "racket_ball_rental": extra_note or "Paddles/rackets on rent · Balls available at desk",
            "coaching_sessions": "Beginner clinics & open-play sessions weekly",
            "hosts_events": "Hosts weekend ladders & social mixers",
            "lighting_quality": lighting_spec,
            "max_players": f"Up to {max_players} players per court (Singles / Doubles)",
        }
    else:
        sport_specs = {
            "surface_type": surface_spec,
            "pitch_formats": turf_size,
            "lighting_quality": lighting_spec,
            "fencing_netting": "Full High Perimeter Netting + Side Padding",
            "max_players": f"Up to {max_players} players per booking",
            "equipment": extra_note or "Match footballs, bibs & cones included free",
        }

    return {
        "best_for": best_for,
        "nearby_landmarks": landmark,
        "popular_slots": popular_slots,
        "last_booked_text": last_booked,
        "rain_policy": rain_policy,
        "sport_specs": sport_specs,
        "facilities": {
            "parking_2w_4w": parking_info,
            "washrooms_changing": "Clean Washrooms & Changing Area",
            "drinking_water": "Chilled RO Drinking Water (Free)",
            "seating_spectator": "Dugout & Spectator Seating",
            "cafe_canteen": "Refreshments & Hydration Counter",
            "first_aid": "First Aid Kit & Ice Packs at Desk",
            "power_backup": "Generator Backup (Uninterrupted Lights)",
            "ac_covered": "Shaded Waiting Lounge / Canopy",
            "accessibility": "Ground-Level / Easy Entry",
        },
    }


def _get_real_indore_venues() -> list:
    """Return Indore's Top 15 real Turfs (Football & Cricket) + Top 10 real Pickleball & Padel Courts."""
    # Tuple format:
    # (name, city, area, sport, rating, reviews_count, off_peak, peak, comm_pct, amenities_json,
    #  img, badge, desc, size, surface, lighting, parking, cancel_policy, open_hours, owner_name, owner_phone,
    #  approval_status, lat, lng, specs_dict, courts_list)
    M = _make_venue_specs
    def V(name, area, sport, rating, rc, p_off, p_pk, am, img, badge, desc, sz, surf, light, park, hrs, own, ph, lat, lng, lm, bf, rain, courts, extra=""):
        return (
            name, "Indore", area, sport, rating, rc, p_off, p_pk, 10.0, json.dumps(am), img, badge, desc, sz, surf, light, park,
            "100% refund 4+ hrs before slot · 50% refund 2–4 hrs before", hrs, own, ph, "approved", lat, lng,
            M(sport, bf, lm, "19:00 - 21:00 (Peak 6–10 PM)", "Recently booked", rain, sz, surf, light, park, max(c[2] for c in courts), extra),
            courts,
        )

    return [
        # ---------------- TOP 15 REAL INDORE TURFS ----------------
        V("Players Turf", "Nipania (Opp. Eicher Showroom)", "Football", 4.9, 42, 1000, 1300,
          ["Floodlights", "Parking", "Showers", "Equipment Included", "Drinking Water"],
          "/static/images/football-turf.jpg", "Top Turf · Nipania",
          "Popular floodlit Nipania sports turf opposite Eicher Showroom in Vrindavan Palace Colony, built for fast 5v5/6v6 football and box cricket.",
          "105 × 65 ft · 5v5 & 6v6", "FIFA-Grade Artificial Grass", "Bright Stadium LED Floodlights", "Free Car & 2W Parking (25+ Vehicles)",
          "06:00 AM - 12:00 AM", "Players Turf Partner", "9826010101", 22.7712, 75.9138,
          "Opposite Eicher Showroom, Vrindavan Palace Colony, Nipania", ["Evening Football", "Night Play", "Squad Matches"],
          "Quick-drain synthetic grass; 100% free reschedule if heavy rain stops play.",
          [("Pitch A · Main 6v6", "Artificial Grass", 12, 1.0), ("Pitch B · 5v5 Cage", "Artificial Grass", 10, 0.9)]),

        V("Dugout - Sports Turf & Cafe", "MR-9 Ring Road (Nandram Stones)", "Football", 4.8, 38, 1050, 1350,
          ["Floodlights", "Parking", "Showers", "Equipment Included", "Drinking Water"],
          "/static/images/football-turf-2.jpg", "Turf + Cafe",
          "Ring Road multi-sport turf and cafe behind Nandram Stones near City Bus Depot, ideal for 6v6 football, box cricket, and post-match hangouts.",
          "110 × 68 ft · 6v6", "Cushioned Artificial Turf", "Glare-Free LED Floodlights", "Dedicated 2W & 4W Parking",
          "06:00 AM - 12:00 AM", "Dugout Arena Desk", "9826010102", 22.7422, 75.8895,
          "Behind Nandram Stones, near City Bus Depot, MR-9 Ring Road", ["Turf & Cafe", "Weekend Games", "Corporate Teams"],
          "Cafe deck shelter + 100% rain reschedule guarantee.",
          [("Dugout Field 1 (6v6)", "Cushioned Artificial Turf", 14, 1.0), ("Dugout Box Pitch", "Synthetic Turf", 12, 0.95)]),

        V("24x7 Sports Club & Turf", "Nipania Main Road", "Cricket", 4.8, 31, 900, 1200,
          ["Floodlights", "Parking", "Equipment Included", "Drinking Water"],
          "/static/images/cricket-turf.jpg", "Open 24×7",
          "Round-the-clock Nipania box cricket and football turf operating 24 hours with bright overhead floodlights for midnight matches.",
          "95 × 55 ft · Box Cricket", "Even-Bounce Cricket Turf", "24×7 High-Mast Floodlights", "Free Open Parking (30 Cars)",
          "06:00 AM - 12:00 AM", "24x7 Turf Manager", "9826010103", 22.7695, 75.9172,
          "Nipania Main Road, near Apollo DB City Bypass", ["Late-Night Cricket", "Midnight Games", "All-Night Turf"],
          "Fast-drain surface + instant slot shift on heavy rain.",
          [("Night Cage 1 · Main", "Even-Bounce Cricket Turf", 16, 1.0), ("Cage 2 · Practice", "Cricket Turf", 12, 0.9)]),

        V("Powerplay Multi Sports Turf & Cafe", "Udyog Nagar, Palda", "Cricket", 4.8, 29, 850, 1150,
          ["Floodlights", "Parking", "Equipment Included", "Drinking Water"],
          "/static/images/cricket-turf-2.jpg", "Box Cricket Hit",
          "High-netted box cricket and football arena in Udyog Nagar, Palda with smooth batting turf, cafe refreshments, and solid boundary netting.",
          "95 × 55 ft · 8v8 Box", "Synthetic Box Cricket Turf", "Bright Overhead LED Lights", "Free 2W & Car Parking",
          "06:00 AM - 12:00 AM", "Powerplay Partner", "9826010104", 22.6852, 75.8891,
          "Udyog Nagar Main Road, Palda", ["Box Cricket", "Cafe Seating", "College Squads"],
          "Free reschedule if rain interrupts play.",
          [("Powerplay Box A", "Cricket Turf", 16, 1.0), ("Powerplay Box B", "Cricket Turf", 14, 0.95)]),

        V("The Legends Turf", "Teen Imli / Navlakha, Palda", "Cricket", 4.7, 24, 800, 1100,
          ["Floodlights", "Parking", "Equipment Included", "Drinking Water"],
          "/static/images/cricket-turf.jpg", "Central Access",
          "Centrally located box cricket and football turf near Teen Imli Underbridge, Palda — smooth high-friction turf built for rapid evening games.",
          "90 × 52 ft · Box Turf", "High-Durability Cricket Turf", "High-Mast Night Floodlights", "On-Site 2W & 4W Parking",
          "06:00 AM - 12:00 AM", "Legends Desk", "9826010105", 22.6942, 75.8848,
          "Near Teen Imli Underbridge, Shakti Tol Kanta, Palda", ["Central Location", "Budget Value", "Evening Cricket"],
          "100% reschedule credit if rain halts play.",
          [("Legends Arena 1", "Cricket Turf", 16, 1.0)]),

        V("GameOn Turf", "Rajendra Nagar", "Football", 4.8, 27, 900, 1200,
          ["Floodlights", "Parking", "Showers", "Equipment Included", "Drinking Water"],
          "/static/images/football-turf.jpg", "South Indore",
          "Top-rated Rajendra Nagar turf for 5v5 football and box cricket with clean perimeter netting, dugouts, and evening night lights.",
          "105 × 62 ft · 5v5 / Box", "Soft Artificial Turf", "Zero-Shadow LED Floodlights", "Free Ground-Level Parking",
          "06:00 AM - 12:00 AM", "GameOn Manager", "9826010106", 22.6718, 75.8442,
          "Rajendra Nagar Main Road, South Indore", ["5v5 Football", "Box Cricket", "Student Groups"],
          "Free weather reschedule 2+ hrs prior.",
          [("GameOn Pitch A", "Soft Artificial Turf", 12, 1.0), ("GameOn Pitch B", "Soft Artificial Turf", 10, 0.95)]),

        V("BackYard Arena Turf", "AB Road, Indore", "Cricket", 4.7, 22, 950, 1250,
          ["Floodlights", "Parking", "Equipment Included", "Drinking Water"],
          "/static/images/cricket-turf-2.jpg", "AB Road · 24 Hrs",
          "Conveniently accessible box cricket and football turf right off AB Road with flexible late-night hours and bright floodlighting.",
          "95 × 55 ft · Box & 5v5", "Synthetic Sports Turf", "Overhead White Floodlights", "Dedicated Parking Zone",
          "06:00 AM - 12:00 AM", "BackYard Host", "9826010107", 22.7315, 75.8912,
          "Off AB Road Corridor, Central-East Indore", ["Late-Night Slots", "Office Teams", "Quick Access"],
          "Free reschedule if downpour prevents play.",
          [("BackYard Turf 1", "Synthetic Sports Turf", 14, 1.0)]),

        V("Jai Malhar Sports Turf", "MR-10 Road", "Cricket", 4.7, 19, 800, 1050,
          ["Floodlights", "Parking", "Equipment Included", "Drinking Water"],
          "/static/images/cricket-turf.jpg", "Value Pick",
          "Spacious MR-10 box cricket and small-sided football turf favored by local teams for affordable evening & weekend matches.",
          "95 × 55 ft · Box Cricket", "Artificial Cricket Turf", "Bright Night Floodlights", "Free Open Parking (25+ Vehicles)",
          "06:00 AM - 12:00 AM", "Jai Malhar Partner", "9826010108", 22.7654, 75.8762,
          "Near MR-10 Road Junction, North Indore", ["Budget-Friendly", "Box Cricket", "Group Matches"],
          "Free slot shift in heavy rain.",
          [("Malhar Pitch A", "Artificial Cricket Turf", 16, 1.0)]),

        V("Reverso Turf (The Hub)", "Vijay Nagar", "Football", 4.9, 34, 1150, 1450,
          ["Floodlights", "Parking", "Showers", "Equipment Included", "Drinking Water"],
          "/static/images/football-turf-2.jpg", "Vijay Nagar",
          "Central Vijay Nagar football and box cricket hub featuring plush turf grass, tight safety nets, and lively weekend turf leagues.",
          "110 × 70 ft · 5v5 & 7v7", "Soft Cushioned Turf", "Bright LED Stadium Towers", "Basement & Street Parking",
          "06:00 AM - 12:00 AM", "Reverso Hub", "9826010109", 22.7538, 75.8942,
          "Scheme 54 / Vijay Nagar Commercial Hub", ["5v5 & 7v7", "Prime Location", "Corporate Cups"],
          "Instant free reschedule if rain interrupts play.",
          [("The Hub 5v5", "Soft Cushioned Turf", 12, 1.0), ("The Hub 7v7", "Soft Cushioned Turf", 16, 1.25)]),

        V("Skybox Turf", "Palasia", "Football", 4.8, 25, 1100, 1400,
          ["Floodlights", "Parking", "Showers", "Equipment Included", "Drinking Water"],
          "/static/images/football-turf.jpg", "Heart of City",
          "Central Palasia turf ideal for quick post-work 5v5 football and evening box cricket right in the heart of Indore.",
          "100 × 60 ft · 5v5 / Box", "Cushioned Artificial Grass", "Anti-Glare Rooftop Floodlights", "Building Basement Parking",
          "06:00 AM - 11:30 PM", "Skybox Host", "9826010110", 22.7252, 75.8825,
          "Near Palasia Square / Race Course Road", ["Central Indore", "Evening 5v5", "After-Work Games"],
          "100% credit refund if rain stops match.",
          [("Skybox Main Pitch", "Cushioned Grass", 12, 1.0)]),

        V("Pavilion Turf", "Nipania (Behind Eicher Showroom)", "Cricket", 4.8, 21, 900, 1200,
          ["Floodlights", "Parking", "Equipment Included", "Drinking Water"],
          "/static/images/cricket-turf-2.jpg", "Nipania Hub",
          "Well-maintained Nipania cricket and football turf behind Eicher Showroom with shaded player dugouts and crisp lighting.",
          "95 × 55 ft · Box & 5v5", "Synthetic Cricket Turf", "Overhead Stadium Lights", "Free Parking Bay",
          "06:00 AM - 12:00 AM", "Pavilion Owner", "9826010111", 22.7702, 75.9158,
          "TT Nagar, behind Eicher Showroom, Nipania", ["Cricket Nets", "Dugout Seating", "Night Play"],
          "100% free weather reschedule.",
          [("Pavilion Pitch 1", "Synthetic Turf", 16, 1.0)]),

        V("HB Turf", "Kumedi, MR-10 Road", "Football", 4.7, 16, 800, 1050,
          ["Floodlights", "Parking", "Equipment Included", "Drinking Water"],
          "/static/images/football-turf-2.jpg", "MR-10 North",
          "Wide artificial turf near New Era Public School in Kumedi on MR-10 Road — great value for evening 6v6 football & box cricket.",
          "105 × 65 ft · 6v6", "Artificial Turf Grass", "Bright Floodlights", "Spacious Open Parking",
          "06:00 AM - 11:30 PM", "HB Turf Manager", "9826010112", 22.7785, 75.8692,
          "Near New Era Public School, Kumedi, MR-10 Road", ["Budget Turf", "College Squads", "6v6 Play"],
          "Free rain reschedule guarantee.",
          [("HB Main Field", "Artificial Turf Grass", 14, 1.0)]),

        V("The Champion's Turf", "Toll Naka, MR-10 Road", "Cricket", 4.7, 18, 850, 1150,
          ["Floodlights", "Parking", "Equipment Included", "Drinking Water"],
          "/static/images/cricket-turf.jpg", "MR-10 Toll Naka",
          "Accessible turf at Tirupati Industrial Estate near MR-10 Toll Naka, built for weekend box cricket and evening football knockouts.",
          "95 × 55 ft · Box & 5v5", "Even-Bounce Synthetic Turf", "High-Mast Night Lights", "Free 2W & Car Parking",
          "06:00 AM - 12:00 AM", "Champion's Desk", "9826010113", 22.7662, 75.8718,
          "Tirupati Industrial Estate, MR-10 Toll Naka", ["Weekend Cups", "Box Cricket", "MR-10 Access"],
          "Free reschedule if storm interrupts play.",
          [("Champion Box 1", "Synthetic Turf", 16, 1.0)]),

        V("Sportzfy Turf & Cafe", "Rau Road (Siddhipuram Colony)", "Football", 4.8, 20, 850, 1100,
          ["Floodlights", "Parking", "Equipment Included", "Drinking Water"],
          "/static/images/football-turf.jpg", "Rau Corridor",
          "Popular southern corridor turf and cafe beside Saint Norbert School on Rau Road — favorite among university & residential squads.",
          "105 × 65 ft · 5v5 & Box", "Soft Cushion Turf", "White LED Floodlights", "Large On-Site Parking",
          "06:00 AM - 12:00 AM", "Sportzfy Host", "9826010114", 22.6392, 75.8145,
          "Beside Saint Norbert School, Siddhipuram Colony, Rau Road", ["Rau Campus Hub", "Turf + Cafe", "Evening Games"],
          "Cafe lounge cover + free rain reschedule.",
          [("Sportzfy Pitch A", "Soft Cushion Turf", 12, 1.0)]),

        V("Skyline Turf", "Tejaji Nagar", "Cricket", 4.7, 15, 750, 1000,
          ["Floodlights", "Parking", "Equipment Included", "Drinking Water"],
          "/static/images/cricket-turf-2.jpg", "Tejaji Nagar",
          "Fresh box cricket and 5v5 football turf along the Tejaji Nagar / Bypass belt with clean netting and budget-friendly hourly rates.",
          "90 × 52 ft · Box & 5v5", "Synthetic Green Turf", "Overhead Floodlights", "Free Ground Parking",
          "06:00 AM - 11:30 PM", "Skyline Desk", "9826010115", 22.6524, 75.8742,
          "Tejaji Nagar Square, South Bypass Corridor", ["Best Value", "Box Cricket", "Tejaji Nagar"],
          "Free weather reschedule 2+ hrs prior.",
          [("Skyline Cage 1", "Synthetic Green Turf", 14, 1.0)]),

        # ---------------- TOP 10 REAL INDORE PICKLEBALL & PADEL COURTS ----------------
        V("The Courtside Club", "Scheme No. 140", "Padel", 4.9, 36, 1400, 1800,
          ["Floodlights", "Parking", "Showers", "Equipment Included", "Drinking Water"],
          "/static/images/padel-courts.jpg", "Premier Padel",
          "Indore's premier racquet destination in Scheme No. 140 featuring panoramic glass-walled padel courts alongside pro pickleball courts.",
          "65 × 33 ft · Panoramic Padel", "Pro Blue Padel Turf + Glass Walls", "Curved Anti-Glare LED Lights", "Private Gated Parking (30 Cars)",
          "06:00 AM - 11:30 PM", "Courtside Club", "9826010116", 22.7192, 75.9065,
          "Scheme No. 140, near Bicholi Link Road", ["Panoramic Padel", "Premium Lounge", "Weekend Doubles"],
          "Fast-drain courts + 100% rain reschedule credit.",
          [("Padel Court 1 · Show", "Blue Padel Turf + Glass", 4, 1.0), ("Padel Court 2", "Blue Padel Turf + Glass", 4, 1.0)],
          "Padel rackets ₹150 rent · Head Padel balls available at desk"),

        V("Sync Pickleball Club & Cafe", "Scheme No. 140", "Pickleball", 4.9, 33, 650, 850,
          ["Floodlights", "Parking", "Showers", "Equipment Included", "Drinking Water"],
          "/static/images/pickleball-club.jpg", "Club + Cafe",
          "Premier Scheme 140 pickleball club blending pro cushioned courts with a social cafe, open-play mixers, and evening doubles ladders.",
          "44 × 20 ft · 4 Pro Courts", "Cushioned Multi-Layer Acrylic", "Glare-Free Court Lighting", "Free Valet & Lot Parking",
          "06:00 AM - 11:30 PM", "Sync Pickleball", "9826010117", 22.7178, 75.9082,
          "Scheme No. 140, Pipliyahana Extension", ["Cafe + Social", "Open Mixers", "Beginner Friendly"],
          "Covered cafe lounge + instant rain credit.",
          [("Sync Court 1", "Cushioned Acrylic", 4, 1.0), ("Sync Court 2", "Cushioned Acrylic", 4, 1.0), ("Sync Court 3", "Cushioned Acrylic", 4, 1.0)],
          "Carbon paddles ₹100 rent · Balls free with slot"),

        V("PIQLR – The Pickleball Club", "Central Indore (Race Course Rd)", "Pickleball", 4.9, 28, 700, 950,
          ["Floodlights", "Parking", "Showers", "Equipment Included", "Drinking Water"],
          "/static/images/pickleball-club-2.jpg", "Indoor AC",
          "Air-conditioned indoor pickleball facility in Central Indore with weather-proof pro courts for coaching, drills, and tournaments.",
          "44 × 20 ft · Indoor AC", "Indoor Cushioned Pro Court", "Zero-Glare Indoor LED Grid", "Covered Visitor Parking",
          "06:00 AM - 11:30 PM", "PIQLR Desk", "9826010118", 22.7248, 75.8788,
          "Central Indore / Race Course Road Vicinity", ["Indoor AC", "All-Weather", "Tournament Courts"],
          "100% indoor air-conditioned facility — zero rain cancellations.",
          [("AC Court 1 · Center", "Indoor Pro Court", 4, 1.0), ("AC Court 2", "Indoor Pro Court", 4, 1.0)],
          "Pro paddles ₹100 rent · Non-marking shoes recommended"),

        V("Pickl Haus", "Bicholi Mardana", "Pickleball", 4.8, 25, 600, 800,
          ["Floodlights", "Parking", "Equipment Included", "Drinking Water"],
          "/static/images/pickleball-club-3.jpg", "Community Hub",
          "Dedicated pickleball hub in Bicholi Mardana with multiple competition courts, social mixers, and weekend community tournaments.",
          "44 × 20 ft · 4 Courts", "Pro Cushioned Hard Court", "Bright Night Court Lights", "Dedicated 2W & Car Parking",
          "06:00 AM - 11:30 PM", "Pickl Haus Host", "9826010119", 22.6952, 75.9184,
          "Bicholi Mardana Main Road, near Bypass", ["Social Mixers", "Multiple Courts", "Weekend Cups"],
          "100% free reschedule if heavy rain stops play.",
          [("Haus Court 1", "Cushioned Hard Court", 4, 1.0), ("Haus Court 2", "Cushioned Hard Court", 4, 1.0)],
          "Demo paddles & balls provided at reception"),

        V("Orion Pickleball Club & Cafe", "Scheme No. 140", "Pickleball", 4.8, 22, 600, 800,
          ["Floodlights", "Parking", "Equipment Included", "Drinking Water"],
          "/static/images/pickleball-club.jpg", "Cafe Courts",
          "Vibrant Scheme 140 pickleball courts paired with specialty coffee & shakes, popular with evening doubles groups.",
          "44 × 20 ft · 3 Courts", "Pro Acrylic Sports Flooring", "Overhead LED Court Lights", "Free Parking Outside Club",
          "06:30 AM - 11:30 PM", "Orion Desk", "9826010120", 22.7164, 75.9102,
          "Scheme No. 140 Main Market Road", ["Coffee & Play", "Doubles Groups", "Evening Vibe"],
          "Free rain credit reschedule anytime.",
          [("Orion Court A", "Acrylic Sports Flooring", 4, 1.0), ("Orion Court B", "Acrylic Sports Flooring", 4, 1.0)],
          "Paddles ₹100 rent · Match balls included"),

        V("Optimus Pickleball Club & Cafe", "AB Road / RRCAT Road (Hukmakhedi)", "Pickleball", 4.8, 19, 550, 750,
          ["Floodlights", "Parking", "Equipment Included", "Drinking Water"],
          "/static/images/pickleball-club-2.jpg", "West / South",
          "Clean, accessible pickleball club and cafe near RRCAT Road & AB Road offering flexible morning and late-evening court slots.",
          "44 × 20 ft · 3 Courts", "Anti-Slip Pro Hard Court", "Bright LED Lighting", "Free On-Site Parking",
          "06:00 AM - 11:30 PM", "Optimus Partner", "9826010121", 22.6684, 75.8396,
          "Near RRCAT Road, Hukmakhedi / AB Road", ["South-West Indore", "Cafe Seating", "Flexible Slots"],
          "100% rain reschedule guarantee.",
          [("Optimus Court 1", "Anti-Slip Hard Court", 4, 1.0), ("Optimus Court 2", "Anti-Slip Hard Court", 4, 1.0)],
          "Rackets & balls available at counter"),

        V("Venus Sports Arena", "Palda", "Padel", 4.8, 27, 1200, 1550,
          ["Floodlights", "Parking", "Showers", "Equipment Included", "Drinking Water"],
          "/static/images/padel-courts-2.jpg", "Padel + Multi",
          "Large multi-sport complex in Palda featuring dedicated Padel & Pickleball courts alongside turfs. Non-marking shoes mandatory on courts.",
          "65 × 33 ft · Pro Padel", "Blue Padel Turf + Glass Arena", "High-Mast Stadium Lights", "Large Free Car & Bike Lot",
          "06:00 AM - 11:30 PM", "Venus Arena Desk", "9826010122", 22.6836, 75.8924,
          "Palda Sports Zone, Ring Road South", ["Pro Padel", "Large Parking", "All-Round Club"],
          "Covered court canopy options + rain reschedule credit.",
          [("Venus Padel 1", "Blue Padel Turf", 4, 1.0), ("Venus Pickleball 1", "Cushioned Acrylic", 4, 0.55)],
          "Non-marking shoes compulsory · Padel rackets ₹150 rent"),

        V("The Courtside Club · Bicholi", "Bicholi Mardana", "Padel", 4.9, 24, 1350, 1750,
          ["Floodlights", "Parking", "Showers", "Equipment Included", "Drinking Water"],
          "/static/images/padel-courts.jpg", "Canopy Padel",
          "Canopy-covered outdoor padel courts in Bicholi Mardana with restaurant lounge, locker rooms, and weather-protected glass courts.",
          "65 × 33 ft · Covered Canopy", "World-Padel Blue Turf", "Glare-Free Canopy Lights", "Private Gated Parking",
          "06:00 AM - 11:30 PM", "Courtside Bicholi", "9826010123", 22.6978, 75.9212,
          "Bicholi Mardana Bypass Access Road", ["Monsoon Canopy", "Restaurant + Locker", "Luxury Padel"],
          "Overhead canopy protects against drizzle; full credit in storms.",
          [("Canopy Padel 1", "World-Padel Turf", 4, 1.0), ("Canopy Padel 2", "World-Padel Turf", 4, 1.0)],
          "Padel bats ₹150 rent · Locker showers included"),

        V("Sayaji Club Padel Courts", "Vijay Nagar (Sayaji Premises)", "Padel", 4.8, 21, 1450, 1850,
          ["Floodlights", "Parking", "Showers", "Equipment Included", "Drinking Water"],
          "/static/images/padel-courts-2.jpg", "Vijay Nagar",
          "Upscale club padel & pickleball courts inside Sayaji Hotel premises in Vijay Nagar with premium hospitality and valet parking.",
          "65 × 33 ft · Club Padel", "Blue Padel Turf + Glass Walls", "Premium Club Floodlights", "Valet & Club Parking",
          "06:30 AM - 11:00 PM", "Sayaji Sports Desk", "9826010124", 22.7524, 75.8878,
          "Sayaji Hotel Campus, H-1 Scheme No. 54, Vijay Nagar", ["Hotel Hospitality", "Valet Parking", "Vijay Nagar"],
          "100% weather credit reschedule.",
          [("Sayaji Padel 1", "Blue Padel Turf", 4, 1.0), ("Sayaji Pickleball 1", "Pro Court", 4, 0.5)],
          "Club rackets & fresh balls available at desk"),

        V("Softserve Pickleball Courts", "Scheme No. 140 / Vijay Nagar", "Pickleball", 4.7, 17, 550, 750,
          ["Floodlights", "Parking", "Equipment Included", "Drinking Water"],
          "/static/images/pickleball-club-3.jpg", "Open Play",
          "Dedicated synthetic pickleball courts designed for fast open-play doubles rotations, coaching clinics, and evening community ladders.",
          "44 × 20 ft · 2 Courts", "Specialized Synthetic Court", "Bright Overhead Lights", "Free Curbside & Lot Parking",
          "06:00 AM - 11:00 PM", "Softserve Host", "9826010125", 22.7582, 75.8968,
          "Scheme No. 78 / Vijay Nagar Side Road", ["Open Play", "Coaching Clinics", "Budget Pickleball"],
          "Free rain credit reschedule.",
          [("Softserve Court 1", "Synthetic Court", 4, 1.0), ("Softserve Court 2", "Synthetic Court", 4, 1.0)],
          "Beginner paddles included free with slot"),
    ]


def ensure_rich_demo_bookings(conn: sqlite3.Connection) -> None:
    """Populate Indore's Top 15 Real Turfs + Top 10 Pickleball/Padel Courts, events & starter bookings."""
    today = date.today()
    d0 = today.isoformat()
    d1 = (today + timedelta(days=1)).isoformat()
    d2 = (today + timedelta(days=2)).isoformat()
    d3 = (today + timedelta(days=3)).isoformat()
    d7 = (today + timedelta(days=7)).isoformat()

    # Cleanly remove earlier fictional demo venues so live Indore catalog stays 100% real
    placeholders = ",".join("?" for _ in OLD_DEMO_VENUE_NAMES)
    conn.execute(
        f"DELETE FROM bookings WHERE venue_id IN (SELECT id FROM venues WHERE name IN ({placeholders}))",
        OLD_DEMO_VENUE_NAMES,
    )
    conn.execute(f"DELETE FROM venues WHERE name IN ({placeholders})", OLD_DEMO_VENUE_NAMES)

    for v_data in _get_real_indore_venues():
        if not conn.execute("SELECT 1 FROM venues WHERE name = ?", (v_data[0],)).fetchone():
            courts = v_data[-1]
            v_specs = json.dumps(v_data[-2])
            cur = conn.execute(
                """
                INSERT INTO venues (
                    name, city, area, sport, rating, reviews_count, price_per_hour, peak_price_per_hour,
                    commission_pct, amenities, image_url, badge, description, turf_size, surface_spec,
                    lighting_spec, parking_info, cancellation_policy, open_hours, owner_name, owner_phone,
                    approval_status, lat, lng, specs
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                v_data[:-2] + (v_specs,),
            )
            vid = cur.lastrowid
            for c_name, surface, max_p, mod in courts:
                conn.execute(
                    "INSERT INTO courts (venue_id, name, surface, max_players, price_modifier) VALUES (?, ?, ?, ?, ?)",
                    (vid, c_name, surface, max_p, mod),
                )

    # Refresh older fictional event names/descriptions if upgrading existing DB
    conn.execute(
        "UPDATE events SET venue_name = 'Players Turf, Nipania' WHERE venue_name LIKE 'TurfPark Pro Arena%'"
    )
    conn.execute(
        "UPDATE events SET venue_name = 'Sync Pickleball Club & Cafe, Scheme 140' WHERE venue_name LIKE 'Indore Pickleball Social%'"
    )
    conn.execute(
        "UPDATE events SET title = 'Indore Padel Night Doubles Open', venue_name = 'The Courtside Club, Scheme 140' WHERE title = 'GlassHaus Padel Night Doubles Open'"
    )
    conn.execute(
        "UPDATE events SET venue_name = 'Powerplay Multi Sports Turf & Cafe, Palda' WHERE venue_name LIKE 'Holkar Box Cricket%'"
    )

    if not conn.execute("SELECT 1 FROM events WHERE title = ?", ("Indore Midnight Box Cricket Championship",)).fetchone():
        ev_det = json.dumps({
            "organizer_name": "Powerplay Multi Sports Turf",
            "organizer_verified": True,
            "organizer_phone": "9826010104",
            "organizer_email": "cricket@playpass.in",
            "reporting_time": "07:30 PM",
            "end_time": "12:00 AM",
            "registration_closes": d1,
            "start_finish": "Powerplay Multi Sports Turf & Cafe, Palda",
            "parking_info": "Free On-Site Parking",
            "eligibility": "15+ yrs · 7 players per squad",
            "kit_contents": ["Match Balls", "Team Hydration", "Trophies"],
            "prizes": ["₹18,000 Winner + MVP Trophy"],
            "cutoff_times": "15 min walkover rule",
            "hydration_medical": "Cold water & First Aid kit",
            "refund_policy": "100% refund 24 hrs prior.",
            "rain_policy": "Covered cage keeps play going.",
            "settlement_policy": "Settled post finals.",
            "permissions_confirmed": True,
            "medical_insurance": "First Aid on-site",
            "past_events": ["Winter Box Smash 2025"],
            "sponsors": ["Powerplay Palda", "PlayPass"],
            "tournament_format": {
                "format": "6-Over Knockout",
                "match_duration": "25 mins per match",
                "referees": "UMP Certified Umpires",
                "ball_standard": "Vicky Heavy Tennis Ball",
                "entry_types": ["Solo", "Squad"],
            },
            "fixtures": [{"id": 1, "round": "Quarter-Final 1", "match": "Palda XI vs Vijay Nagar Blasters", "court": "Powerplay Box A", "time": "08:00 PM", "score": "Upcoming"}],
            "published_results": "Live scorecard updated match by match.",
        })
        cur = conn.execute(
            """
            INSERT INTO events (
                title, sport, category, city, venue_name, event_date, event_time,
                price, total_tickets, tickets_sold, badge, highlights, description, image_url, details
            ) VALUES (?, 'Cricket', 'Competition', 'Indore', 'Powerplay Multi Sports Turf & Cafe, Palda', ?, '08:00 PM - 12:00 AM', 599, 48, 34, '₹18,000 Prize', ?, ?, ?, ?)
            """,
            (
                "Indore Midnight Box Cricket Championship",
                d2,
                json.dumps(["12 Teams", "6-Over Knockout", "Cash Prize"]),
                "High-energy evening box cricket cup under LED floodlights in Udyog Nagar, Palda.",
                SPORT_IMAGES["Cricket"],
                ev_det,
            ),
        )
        conn.execute(
            "INSERT INTO event_categories (event_id, name, price, capacity, sold, age_rule, cutoff, bib_start) VALUES (?, '7v7 Squad Entry', 599, 48, 34, '15+ yrs · Squad', '15 min report', 401)",
            (cur.lastrowid,),
        )

    venues = {r["name"]: r["id"] for r in conn.execute("SELECT id, name FROM venues").fetchall()}
    courts_by_v = {}
    for c in conn.execute("SELECT id, venue_id FROM courts ORDER BY id ASC").fetchall():
        courts_by_v.setdefault(c["venue_id"], []).append(c["id"])
    event_rows = {r["title"]: dict(r) for r in conn.execute("SELECT * FROM events").fetchall()}
    cats_by_e = {}
    for c in conn.execute("SELECT * FROM event_categories ORDER BY id ASC").fetchall():
        cats_by_e.setdefault(c["event_id"], []).append(dict(c))

    def first_court(v_name, idx=0):
        vid = venues.get(v_name)
        cs = courts_by_v.get(vid, [])
        if not cs:
            return vid, None
        return vid, cs[min(idx, len(cs) - 1)]

    pl_id, pl_c0 = first_court("Players Turf", 0)
    _, pl_c1 = first_court("Players Turf", 1)
    pp_id, pp_c0 = first_court("Powerplay Multi Sports Turf & Cafe", 0)
    _, pp_c1 = first_court("Powerplay Multi Sports Turf & Cafe", 1)
    sy_id, sy_c0 = first_court("Sync Pickleball Club & Cafe", 0)
    _, sy_c1 = first_court("Sync Pickleball Club & Cafe", 1)
    cs_id, cs_c0 = first_court("The Courtside Club", 0)
    _, cs_c1 = first_court("The Courtside Club", 1)
    go_id, go_c0 = first_court("GameOn Turf", 0)

    if os.environ.get("PLAYPASS_CLEAN_PILOT") == "1":
        return

    extra_venue_bookings = [
        ("PP-401920", "venue", "online", 1, pl_id, pl_c0, None, d0, "18:00 - 19:00", "Rohan Joshi", "9826011223", 1, 60, 12, "full", 0, 1300, 29, 1329, 130, 1170, "GPay (UPI Intent)", "RZP_UPI_991021", "paid", "pending", "", "confirmed", d0 + "T10:15:00"),
        ("WK-204110", "venue", "walkin", None, pl_id, pl_c0, None, d0, "19:00 - 20:00", "Walk-In: Aman Verma", "9826044110", 1, 60, 10, "full", 0, 1300, 0, 1300, 0, 1300, "Cash at Venue", "WALKIN", "paid", "direct", "AT_VENUE", "confirmed", d0 + "T11:30:00"),
        ("PP-612401", "venue", "online", None, pp_id, pp_c0, None, d0, "17:00 - 18:00", "Aarav Patidar", "9826011901", 1, 60, 12, "full", 0, 850, 29, 879, 85, 765, "GPay (UPI Intent)", "RZP_CRK_612401", "paid", "pending", "", "confirmed", d0 + "T11:20:00"),
        ("WK-612402", "venue", "walkin", None, pp_id, pp_c1, None, d0, "21:00 - 22:00", "Counter: Box Strikers", "9826055441", 1, 60, 10, "full", 0, 1150, 0, 1150, 0, 1150, "Direct UPI at Counter", "WALKIN", "paid", "direct", "AT_VENUE", "confirmed", d0 + "T12:00:00"),
        ("PP-612403", "venue", "online", None, pp_id, pp_c0, None, d1, "20:00 - 21:00", "Vikramaditya Sen", "9826088321", 1, 90, 14, "advance", 1150, 1550, 29, 429, 155, 1395, "PhonePe (UPI)", "RZP_CRK_612403", "paid", "pending", "", "confirmed", d0 + "T12:15:00"),
        ("PP-623101", "venue", "online", None, sy_id, sy_c0, None, d0, "18:00 - 19:00", "Tanvi Mehta", "9826033110", 1, 60, 4, "full", 0, 850, 29, 879, 85, 765, "GPay (UPI Intent)", "RZP_PKL_623101", "paid", "pending", "", "confirmed", d0 + "T12:30:00"),
        ("PP-623102", "venue", "online", None, sy_id, sy_c1, None, d1, "08:00 - 09:00", "Meera Khandelwal", "9826033219", 1, 60, 4, "full", 0, 650, 29, 679, 65, 585, "Paytm (UPI)", "CF_PKL_623102", "paid", "settled", "UTR-PKL623102", "confirmed", d0 + "T13:00:00"),
        ("WK-623103", "venue", "walkin", None, sy_id, sy_c0, None, d1, "19:00 - 20:00", "Scheme 140 Mixers", "9826077890", 1, 60, 4, "full", 0, 850, 0, 850, 0, 850, "Cash at Venue", "WALKIN", "paid", "direct", "AT_VENUE", "confirmed", d0 + "T13:15:00"),
        ("PP-634201", "venue", "online", None, cs_id, cs_c0, None, d0, "19:00 - 20:00", "Aditya Sharma", "9826044812", 1, 60, 4, "advance", 1350, 1800, 29, 479, 180, 1620, "GPay (UPI Intent)", "RZP_PDL_634201", "paid", "pending", "", "confirmed", d0 + "T13:30:00"),
        ("WK-634202", "venue", "walkin", None, cs_id, cs_c1, None, d0, "20:00 - 21:00", "Nipania Padel Quartet", "9826099114", 1, 60, 4, "full", 0, 1800, 0, 1800, 0, 1800, "Direct UPI at Counter", "WALKIN", "paid", "direct", "AT_VENUE", "confirmed", d0 + "T13:45:00"),
        ("PP-645501", "venue", "online", None, pl_id, pl_c1, None, d1, "19:00 - 20:00", "Nikhil Joshi", "9826051234", 1, 60, 10, "advance", 880, 1170, 29, 319, 117, 1053, "GPay (UPI Intent)", "RZP_FTB_645501", "paid", "pending", "", "confirmed", d0 + "T14:15:00"),
        ("PP-645502", "venue", "online", None, go_id, go_c0, None, d1, "20:00 - 21:00", "Devansh & Squad", "9826045120", 1, 60, 12, "full", 0, 1200, 29, 1229, 120, 1080, "PhonePe (UPI)", "RZP_FTB_645502", "paid", "settled", "UTR-FTB645502", "confirmed", d0 + "T14:30:00"),
    ]

    for b in extra_venue_bookings:
        if not b[4] or not b[5]:
            continue
        conn.execute(
            """
            INSERT OR IGNORE INTO bookings (
                booking_code, kind, booking_source, user_id, venue_id, court_id, event_id,
                booking_date, slot_time, customer_name, customer_phone, spots_booked,
                duration_mins, players_count, pay_mode, amount_due_at_venue,
                slot_amount, convenience_fee, total_amount, commission_amount, net_venue_payout,
                payment_method, payment_ref, payment_status, payout_status, payout_ref,
                status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            b,
        )

    conn.execute(
        "UPDATE bookings SET user_id = NULL WHERE booking_code IN ('PP-612401', 'PP-623101', 'PP-634201', 'PP-645501', 'PP-645503', 'EV-940102')"
    )

    # Event Bookings linked into bookings + event_registrations
    ev_seed_entries = [
        ("EV-820410", "Indore Sunrise Run Club · 5K Pace", 1, "Rohan Joshi", "9826011223", "rohan@indore.in", 1, 199, "L", "O+", "Solo", "Intermediate", "", 1, "5102"),
        ("EV-830515", "Indore Open Pickleball & Padel Smash Cup", None, "Riya Kapoor", "9826071234", "riya@indore.in", 1, 699, "M", "A+", "Doubles", "Intermediate", "Saket Aces", 2, "202"),
        ("EV-940102", "Indore Padel Night Doubles Open", None, "Kabir Malhotra", "9826066111", "kabir@indore.in", 0, 799, "L", "O+", "Doubles", "Intermediate", "Team Palasia", 2, "102"),
    ]
    for code, ev_title, uid, cname, cphone, cemail, cat_idx, fee, tsz, bg, etype, skill, tname, rcount, bib in ev_seed_entries:
        ev = event_rows.get(ev_title)
        if not ev:
            continue
        eid = ev["id"]
        cats = cats_by_e.get(eid, [])
        cat = cats[min(cat_idx, len(cats) - 1)] if cats else None
        existing_b = conn.execute("SELECT id FROM bookings WHERE booking_code = ?", (code,)).fetchone()
        if not existing_b:
            comm = int(round(fee * 0.1))
            cur = conn.execute(
                """
                INSERT INTO bookings (
                    booking_code, kind, booking_source, user_id, event_id,
                    booking_date, slot_time, customer_name, customer_phone, spots_booked,
                    slot_amount, convenience_fee, total_amount, commission_amount, net_venue_payout,
                    payment_method, payment_ref, payment_status, payout_status, status, created_at
                ) VALUES (?, 'event', 'online', ?, ?, ?, ?, ?, ?, 1, ?, 29, ?, ?, ?, 'GPay (UPI Intent)', ?, 'paid', 'pending', 'confirmed', ?)
                """,
                (code, uid, eid, ev["event_date"], ev["event_time"], cname, cphone, fee, fee + 29, comm, fee - comm, f"RZP_{code}", d0 + "T15:00:00"),
            )
            bid = cur.lastrowid
            if not conn.execute("SELECT 1 FROM event_registrations WHERE booking_code = ?", (code,)).fetchone():
                conn.execute(
                    """
                    INSERT INTO event_registrations (
                        booking_id, event_id, category_id, booking_code, category_name,
                        participant_name, age, gender, phone, email, emergency_contact,
                        blood_group, tshirt_size, entry_type, skill_level, team_name, roster_count,
                        bib_number, waiver_accepted, waiver_signature, waiver_timestamp,
                        approval_status, payment_status, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, 26, 'Prefer not to say', ?, ?, '9826011000', ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 'approved', 'paid', ?)
                    """,
                    (
                        bid, eid, cat["id"] if cat else None, code, cat["name"] if cat else "Open",
                        cname, cphone, cemail, bg, tsz, etype, skill, tname, rcount, bib,
                        cname, d0 + "T15:00:00", d0 + "T15:00:00",
                    ),
                )

    # Verified player reviews on top real Indore turfs & courts (idempotent)
    if conn.execute("SELECT COUNT(*) FROM reviews").fetchone()[0] == 0:
        for v_nm, u_nm, rat, cmt in [
            ("Players Turf", "Aditya Sharma", 5, "Smooth artificial grass and bright night floodlights in Nipania. Easy parking right outside."),
            ("Dugout - Sports Turf & Cafe", "Karan Patel", 5, "Awesome Ring Road turf with great post-match shakes & coffee at the cafe."),
            ("Powerplay Multi Sports Turf & Cafe", "Samarth Gupta", 5, "Clean Palda box cricket enclosure, great batting bounce and bright lights."),
            ("The Courtside Club", "Kabir Jain", 5, "Top-class glass-walled padel courts in Scheme 140 with a great clubhouse vibe."),
            ("Sync Pickleball Club & Cafe", "Tanvi Mehta", 5, "Best cushioned pickleball courts in Scheme 140 and really welcoming weekend mixers."),
            ("PIQLR – The Pickleball Club", "Meera Khandelwal", 5, "AC indoor courts make afternoon pickleball comfortable year-round."),
        ]:
            vid_row = venues.get(v_nm)
            if vid_row:
                conn.execute(
                    "INSERT INTO reviews (venue_id, booking_id, user_name, rating, comment, created_at) VALUES (?, NULL, ?, ?, ?, ?)",
                    (vid_row, u_nm, rat, cmt, d0 + "T10:00:00"),
                )

    # Sample squad split records for PP-401920 so Split Cost opens populated
    pp_row = conn.execute("SELECT id FROM bookings WHERE booking_code = 'PP-401920'").fetchone()
    if pp_row and conn.execute("SELECT COUNT(*) FROM booking_splits WHERE booking_id = ?", (pp_row["id"],)).fetchone()[0] == 0:
        for nm, ph, amt, st in [
            ("Rohan Joshi", "9826011223", 140, "paid"),
            ("Kabir Verma", "9826022334", 140, "paid"),
            ("Siddharth Nair", "9826033445", 140, "pending"),
            ("Aman Patidar", "9826044556", 140, "pending"),
        ]:
            conn.execute(
                "INSERT INTO booking_splits (booking_id, player_name, phone, share_amount, status, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                (pp_row["id"], nm, ph, amt, st, d0 + "T15:10:00"),
            )


def _seed_data(conn: sqlite3.Connection) -> None:
    """Seed realistic Indore, Bhopal & Dewas venues, events, bookings, reviews, and payouts."""
    today = date.today()
    d0 = today.isoformat()
    d1 = (today + timedelta(days=1)).isoformat()
    d2 = (today + timedelta(days=2)).isoformat()
    d3 = (today + timedelta(days=3)).isoformat()
    d5 = (today + timedelta(days=5)).isoformat()
    d7 = (today + timedelta(days=7)).isoformat()

    # Demo player account & primary admin account
    conn.execute(
        "INSERT OR IGNORE INTO users (phone, name, auth_provider, role, created_at) VALUES (?, ?, 'phone_otp', 'player', ?)",
        ("9826011223", "Rohan Joshi", d0 + "T09:00:00"),
    )
    conn.execute(
        "INSERT OR IGNORE INTO users (phone, name, auth_provider, role, created_at) VALUES (?, ?, 'phone_otp', 'admin', ?)",
        ("8103603036", "Baladitya", d0 + "T09:00:00"),
    )

    venues_seed = [
        (
            "LakeView Football Turf",
            "Bhopal",
            "Arera Colony E-4",
            "Football",
            4.8,
            0,
            1000,
            1300,
            10.0,
            json.dumps(["Floodlights", "Parking", "Showers", "Drinking Water"]),
            SPORT_IMAGES["Football"],
            "Coming Soon",
            "Coming soon to Bhopal! Arera Colony FIFA-grade turf onboarding shortly.",
            "115 × 72 ft · 5v5 & 6v6",
            "Artificial Turf (Soft)",
            "Bright Night Floodlights",
            "Free Courtyard Parking (20 Cars)",
            "100% refund 4+ hrs before slot · 50% refund 2–4 hrs before",
            "06:00 AM - 11:30 PM",
            "Farhan Khan",
            "9893055201",
            "coming_soon",
            23.2156,
            77.4305,
            [
                ("Pitch A · Arera North", "Artificial Turf", 10, 1.0),
            ],
        ),
        (
            "Dewas Sports Hub Turf",
            "Dewas",
            "AB Road, Vikas Nagar",
            "Football",
            4.8,
            0,
            800,
            1000,
            10.0,
            json.dumps(["Floodlights", "Parking", "Equipment Included", "Drinking Water"]),
            SPORT_IMAGES["Football"],
            "Coming Soon",
            "Coming soon to Dewas! AB Road multi-zone artificial turf onboarding shortly.",
            "105 × 65 ft · 5v5 & 6v6",
            "Artificial Turf (Soft)",
            "Bright Night Floodlights",
            "Free On-Site Parking (20 Cars)",
            "100% refund 4+ hrs before slot · 50% refund 2–4 hrs before",
            "06:00 AM - 11:30 PM",
            "Harshvardhan Solanki",
            "9827055301",
            "coming_soon",
            22.9676,
            76.0534,
            [
                ("AB Road Pitch A", "FIFA Quality Turf", 10, 1.0),
            ],
        ),
    ]

    default_specs = {
        "best_for": ["Verified Turf", "Night Play"],
        "nearby_landmarks": "Main Road Access",
        "popular_slots": "19:00 - 21:00 (Peak 6–10 PM)",
        "last_booked_text": "Recently booked",
        "rain_policy": "100% free reschedule if rain interrupts play.",
        "sport_specs": {
            "surface_type": "Artificial Turf (Soft)",
            "pitch_formats": "105 × 65 ft · 5v5",
            "lighting_quality": "Bright Night Floodlights",
            "fencing_netting": "Full High Perimeter Netting",
            "max_players": "10 players",
            "equipment": "Balls & bibs provided free",
        },
        "facilities": {
            "parking_2w_4w": "2-Wheeler & 4-Wheeler Free Parking",
            "washrooms_changing": "Washrooms & Changing Area",
            "drinking_water": "Drinking Water (Free)",
            "seating_spectator": "Covered Spectator Benches",
            "cafe_canteen": "Refreshments Counter",
            "first_aid": "First Aid Kit Available",
            "power_backup": "Power Backup Available",
            "ac_covered": "Shaded Waiting Lounge",
            "accessibility": "Ground-Floor Entry",
        },
    }

    venue_court_map = {}
    for v in venues_seed:
        courts = v[-1]
        v_specs = json.dumps(default_specs)
        cur = conn.execute(
            """
            INSERT INTO venues (
                name, city, area, sport, rating, reviews_count, price_per_hour, peak_price_per_hour,
                commission_pct, amenities, image_url, badge, description, turf_size, surface_spec,
                lighting_spec, parking_info, cancellation_policy, open_hours, owner_name, owner_phone,
                approval_status, lat, lng, specs
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            v[:-1] + (v_specs,),
        )
        vid = cur.lastrowid
        venue_court_map[v[0]] = (vid, [])
        for c_name, surface, max_p, mod in courts:
            c_cur = conn.execute(
                "INSERT INTO courts (venue_id, name, surface, max_players, price_modifier) VALUES (?, ?, ?, ?, ?)",
                (vid, c_name, surface, max_p, mod),
            )
            venue_court_map[v[0]][1].append(c_cur.lastrowid)

    events_seed = [
        (
            "Indore Night 5v5 Football Knockout",
            "Football",
            "Competition",
            "Indore",
            "Players Turf, Nipania",
            d2,
            "07:30 PM - 11:30 PM",
            499,
            80,
            58,
            "₹30,000 Prize",
            json.dumps(["16-Team Knockout", "Referees Included", "Hydration Kits"]),
            "Floodlit 5v5 knockout competition in Nipania. Enter solo or register your squad.",
            SPORT_IMAGES["Competition"],
            {
                "organizer_name": "Indore Turf League",
                "organizer_verified": True,
                "organizer_phone": "9826010101",
                "organizer_email": "events@indoreturfleague.in",
                "reporting_time": "06:45 PM",
                "end_time": "11:30 PM",
                "registration_closes": d1,
                "start_finish": "Players Turf, Nipania (Pitch A & B)",
                "parking_info": "Free Parking (25 Cars / 60 Bikes)",
                "eligibility": "Min age 16 yrs · Max squad 8 players (5 on pitch + 3 subs)",
                "early_bird_note": "Save ₹200 per squad before tomorrow 6 PM",
                "kit_contents": ["Team Jersey Bibs", "Hydration Drinks", "Match Stats", "Winner Trophies"],
                "prizes": ["₹20,000 Winner + Trophy", "₹10,000 Runner-Up", "Golden Boot & Best Keeper"],
                "cutoff_times": "Walkover if team reports 15+ mins late",
                "hydration_medical": "Chilled electrolyte bar + First Aid medic on pitch",
                "refund_policy": "100% refund up to 48 hrs before kickoff; free squad player swap anytime.",
                "rain_policy": "Rescheduled to next weekend if heavy storm stops play.",
                "settlement_policy": "Organizer payout settled within 24 hrs after finals.",
                "permissions_confirmed": True,
                "medical_insurance": "On-site first aid medic & sports injury cover",
                "past_events": ["Monsoon 5v5 Cup (16 teams)", "Summer Floodlight Cup"],
                "sponsors": ["Players Turf Nipania", "HydrateMP", "PlayPass"],
                "tournament_format": {
                    "format": "Group Stage + Knockout (4 groups of 4)",
                    "match_duration": "20 mins (10 min halves)",
                    "referees": "AIFF-certified match referees",
                    "ball_standard": "Official Size-5 Match Ball",
                    "entry_types": ["Solo", "Squad"],
                },
                "fixtures": [
                    {"id": 1, "round": "Group A · M1", "match": "Vijay Nagar FC vs Palasia Strikers", "court": "Pitch A", "time": "07:30 PM", "score": "Upcoming"},
                    {"id": 2, "round": "Group A · M2", "match": "Saket United vs MR-10 Rovers", "court": "Pitch B", "time": "08:00 PM", "score": "Upcoming"},
                    {"id": 3, "round": "Semi-Final 1", "match": "Winner Grp A vs Runner-Up Grp B", "court": "Pitch A", "time": "10:15 PM", "score": "TBD"},
                ],
                "published_results": "Fixtures live — Knockout results will be published immediately after Semi-Finals.",
            },
            [
                ("Open 5v5 Squad", 1999, 16, 11, "16+ yrs · Max 8 players", "15 min walkover", 101),
                ("Beginner / Solo Draft", 499, 64, 47, "16+ yrs · Matched into teams", "15 min walkover", 501),
            ],
        ),
        (
            "Indore Heritage 10K & Half Marathon",
            "Running",
            "Marathon",
            "Indore",
            "Rajwada to Lal Bagh Promenade",
            d5,
            "05:30 AM - 09:00 AM",
            699,
            300,
            218,
            "Timed Run",
            json.dumps(["Live Race Timing", "Finisher Medal", "Poha & Jalebi Breakfast"]),
            "Scenic sunrise marathon across Indore landmarks with official pacers, hydration points, and finisher medals.",
            SPORT_IMAGES["Running"],
            {
                "organizer_name": "Malwa Runners Collective",
                "organizer_verified": True,
                "organizer_phone": "9826088400",
                "organizer_email": "run@malwarunners.in",
                "reporting_time": "05:00 AM",
                "end_time": "09:15 AM",
                "registration_closes": d3,
                "start_finish": "Start: Rajwada Gate · Finish: Lal Bagh Palace Grounds",
                "parking_info": "Dedicated parking at Lal Bagh Gate 2 + Shuttle from Rajwada",
                "eligibility": "3K: 8+ yrs · 5K: 12+ yrs · 10K: 15+ yrs · 21K: 18+ yrs",
                "early_bird_note": "10% group discount for 5+ runners from same club/office",
                "kit_contents": ["Dry-Fit Event T-Shirt", "Timed Race Bib", "Finisher Medal", "E-Certificate", "Breakfast"],
                "prizes": ["Top 3 Male & Female per timed category", "Age-Group Podium Trophies"],
                "cutoff_times": "21K: 3h 15m · 10K: 1h 45m · 5K: 60 mins",
                "hydration_medical": "Water & electrolyte stations every 2 km + 2 ambulances on route",
                "refund_policy": "Non-refundable within 7 days; free bib transfer to another runner up to 48 hrs prior.",
                "rain_policy": "Rain or shine run; delayed by 30 mins only in severe lightning.",
                "settlement_policy": "90% payout settled to organizer after event completion.",
                "bib_collection": {
                    "date": d3 + " & " + d5[:-2] + str(int(d5[-2:]) - 1).zfill(2) if int(d5[-2:]) > 1 else d3,
                    "time": "10:00 AM - 07:00 PM",
                    "location": "Decathlon / Treasure Island Atrium, MG Road, Indore",
                    "carry": "Government Photo ID + PlayPass Confirmation QR",
                },
                "permissions_confirmed": True,
                "medical_insurance": "Indore Traffic Police + Municipal NOC + Event Medical Cover",
                "past_events": ["Indore Monsoon 10K (1,200 finishers)", "Holkar Heritage Run 2025"],
                "sponsors": ["Indore Runners", "FreshSip Electrolytes", "PlayPass"],
            },
            [
                ("3K Fun Run (Untimed)", 399, 80, 62, "8+ yrs · All fitness levels", "45 mins", 3001),
                ("5K Timed Run", 499, 100, 74, "12+ yrs · Beginner friendly", "60 mins", 5001),
                ("10K Timed Challenge", 699, 80, 56, "15+ yrs · Intermediate", "1 hr 45 mins", 1001),
                ("21.1K Half Marathon", 999, 40, 26, "18+ yrs · Experienced", "3 hrs 15 mins", 2101),
            ],
        ),
        (
            "Indore Sunrise Run Club · 5K Pace",
            "Running",
            "Run Club",
            "Indore",
            "Regional Park Boulevard, Indore",
            d1,
            "06:00 AM - 07:45 AM",
            199,
            120,
            92,
            "Community Run",
            json.dumps(["All Pace Groups", "Guided Warmup", "Cold Brew"]),
            "Weekend social 5K run club for beginners and regulars, ending with coffee and mobility cooldown.",
            SPORT_IMAGES["Running"],
            {
                "organizer_name": "Indore Stride Club",
                "organizer_verified": True,
                "organizer_phone": "9826077112",
                "organizer_email": "hello@indorestride.club",
                "reporting_time": "05:45 AM",
                "end_time": "07:45 AM",
                "registration_closes": d0,
                "start_finish": "Regional Park Main Gate Loop (Start & Finish)",
                "parking_info": "Free Parking at Regional Park Gate 1",
                "eligibility": "12+ yrs · Walkers, beginners & sub-25 runners welcome",
                "early_bird_note": "Bring a friend & save ₹50 on 2 passes",
                "kit_contents": ["Club Bib", "Electrolytes", "Cold Brew Coffee", "Photo Drop"],
                "prizes": ["Consistency Badges & Monthly Club Merch"],
                "cutoff_times": "No strict cutoff — sweep pacer stays with final group",
                "hydration_medical": "Mid-loop water station + First Aid kit at base camp",
                "refund_policy": "100% credit refund up to 12 hrs before start.",
                "rain_policy": "Moves to covered warm-up pavilion if heavy rain.",
                "settlement_policy": "Weekly settlement after Sunday session.",
                "bib_collection": {
                    "date": "Race Morning (" + d1 + ")",
                    "time": "05:30 AM - 05:55 AM",
                    "location": "Regional Park Gate 1 Check-In Desk",
                    "carry": "PlayPass Confirmation QR",
                },
                "permissions_confirmed": True,
                "medical_insurance": "Park entry permit + First Aid trained pacers",
                "past_events": ["48 Weekend Social Runs", "Chhappan Night 5K"],
                "sponsors": ["Roast & Run Indore", "PlayPass"],
            },
            [
                ("3K Walk / Easy Jog", 149, 50, 38, "12+ yrs · Beginner", "50 mins", 3101),
                ("5K Social Pace", 199, 70, 54, "14+ yrs · All Paces", "60 mins", 5101),
            ],
        ),
        (
            "Indore Open Pickleball & Padel Smash Cup",
            "Pickleball",
            "Competition",
            "Indore",
            "Sync Pickleball Club & Cafe, Scheme 140",
            d3,
            "04:00 PM - 09:30 PM",
            599,
            64,
            46,
            "18 Spots Left",
            json.dumps(["Doubles Entry", "4 Guaranteed Matches", "Trophies"]),
            "Open doubles pickleball competition under evening lights in Scheme 140.",
            SPORT_IMAGES["Pickleball"],
            {
                "organizer_name": "Sync Pickleball Club",
                "organizer_verified": True,
                "organizer_phone": "9826010117",
                "organizer_email": "cup@indorepickleball.in",
                "reporting_time": "03:30 PM",
                "end_time": "09:30 PM",
                "registration_closes": d2,
                "start_finish": "Sync Pickleball Club & Cafe, Scheme No. 140 (Courts 1–3)",
                "parking_info": "Valet & Club Parking at Scheme 140",
                "eligibility": "14+ yrs · Solo (partner matched) or Doubles Pair",
                "early_bird_note": "Includes 4 guaranteed pool matches",
                "kit_contents": ["Tournament Tee", "Event Balls", "Cold Brew", "Medals"],
                "prizes": ["₹15,000 Total Purse + Winner Trophies per Division"],
                "cutoff_times": "10 min late arrival = match forfeit",
                "hydration_medical": "Alkaline water + Ice packs & ankle wraps",
                "refund_policy": "100% refund up to 24 hrs before draw release.",
                "rain_policy": "Covered lounge & fast-dry courts.",
                "settlement_policy": "Settled to club within 24 hrs of tournament end.",
                "permissions_confirmed": True,
                "medical_insurance": "Club First Aid & sports trainer on-site",
                "past_events": ["Scheme 140 Summer Open", "Winter Ladder Series"],
                "sponsors": ["Sync Pickleball", "PlayPass"],
                "tournament_format": {
                    "format": "Round-Robin Pool + Knockout Finals",
                    "match_duration": "1 set to 15 pts (Finals Best of 3 to 11)",
                    "referees": "Line judges for Semis & Finals",
                    "ball_standard": "Franklin X-40 Tournament Ball",
                    "entry_types": ["Solo", "Doubles"],
                },
                "fixtures": [
                    {"id": 1, "round": "Beginner Pool A", "match": "Saket Smashers vs Palasia Dinkers", "court": "Court 1", "time": "04:00 PM", "score": "Upcoming"},
                    {"id": 2, "round": "Open Doubles", "match": "Riya/Karan vs Neha/Dev", "court": "Court 2", "time": "05:15 PM", "score": "Upcoming"},
                ],
                "published_results": "Live standings update after each pool round.",
            },
            [
                ("Beginner Doubles", 599, 24, 18, "14+ yrs · Beginner", "10 min check-in", 101),
                ("Intermediate Doubles", 699, 24, 16, "14+ yrs · Intermediate", "10 min check-in", 201),
                ("Open Championship", 899, 16, 12, "16+ yrs · Open Skill", "10 min check-in", 301),
            ],
        ),
        (
            "Indore Padel Night Doubles Open",
            "Padel",
            "Competition",
            "Indore",
            "The Courtside Club, Scheme 140",
            d7,
            "06:00 PM - 10:30 PM",
            799,
            32,
            20,
            "12 Spots Left",
            json.dumps(["Glass Courts", "Winner Purse", "Athlete Lounge"]),
            "Evening padel competition under bright stadium lights. Register solo or as a doubles pair.",
            SPORT_IMAGES["Padel"],
            {
                "organizer_name": "The Courtside Club",
                "organizer_verified": True,
                "organizer_phone": "9826010116",
                "organizer_email": "tournaments@courtsideindore.in",
                "reporting_time": "05:30 PM",
                "end_time": "10:30 PM",
                "registration_closes": d5,
                "start_finish": "The Courtside Club, Scheme No. 140 (Padel Courts 1 & 2)",
                "parking_info": "Private Gated Parking (30 Cars / 50 Bikes)",
                "eligibility": "16+ yrs · Intermediate & Open Padel Players",
                "early_bird_note": "Racket rental discounted ₹100 for participants",
                "kit_contents": ["New Match Balls", "Refreshments", "Lounge Access"],
                "prizes": ["₹20,000 Cash Prize + Glass Trophies"],
                "cutoff_times": "10 min grace period per fixture",
                "hydration_medical": "Mineral water, espresso bar & first aid station",
                "refund_policy": "100% refund up to 48 hrs before event.",
                "rain_policy": "Fast-drain courts; rescheduled if heavy downpour.",
                "settlement_policy": "Settled 24 hrs post-tournament.",
                "permissions_confirmed": True,
                "medical_insurance": "On-site first aid & staff trainer",
                "past_events": ["Courtside Inaugural Cup", "Sunday Americano"],
                "sponsors": ["The Courtside Club", "PlayPass"],
                "tournament_format": {
                    "format": "Group Stage + Knockouts",
                    "match_duration": "1 Pro Set to 6 Games (Tiebreak at 6-6)",
                    "referees": "Certified Padel Umpire",
                    "ball_standard": "Head Padel Pro Balls",
                    "entry_types": ["Solo", "Doubles"],
                },
                "fixtures": [
                    {"id": 1, "round": "Group 1", "match": "Kabir/Aryan vs Rohan/Siddharth", "court": "Glass Court 1", "time": "06:00 PM", "score": "Upcoming"},
                    {"id": 2, "round": "Group 2", "match": "Team Nipania vs Team Vijay Nagar", "court": "Glass Court 2", "time": "06:45 PM", "score": "Upcoming"},
                ],
                "published_results": "Draws & match scores published live.",
            },
            [
                ("Intermediate Doubles", 799, 16, 10, "16+ yrs · Intermediate", "10 min grace", 101),
                ("Open Pro Doubles", 999, 16, 10, "16+ yrs · Open", "10 min grace", 201),
            ],
        ),
    ]

    event_cat_map = {}
    for ev in events_seed:
        cats = ev[-1]
        details_json = json.dumps(ev[-2])
        cur = conn.execute(
            """
            INSERT INTO events (
                title, sport, category, city, venue_name, event_date, event_time,
                price, total_tickets, tickets_sold, badge, highlights, description, image_url, details
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            ev[:-2] + (details_json,),
        )
        eid = cur.lastrowid
        event_cat_map[ev[0]] = (eid, [])
        for c_name, c_price, c_cap, c_sold, c_age, c_cut, c_bib in cats:
            c_cur = conn.execute(
                """
                INSERT INTO event_categories (event_id, name, price, capacity, sold, age_rule, cutoff, bib_start)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (eid, c_name, c_price, c_cap, c_sold, c_age, c_cut, c_bib),
            )
            event_cat_map[ev[0]][1].append((c_cur.lastrowid, c_name, c_bib))

    # Seed sample event registrations for organizer dashboard & CSV export
    mar_id, mar_cats = event_cat_map["Indore Heritage 10K & Half Marathon"]
    fb_id, fb_cats = event_cat_map["Indore Night 5v5 Football Knockout"]
    conn.execute(
        """
        INSERT INTO event_registrations (
            event_id, category_id, booking_code, category_name, participant_name, age, gender,
            phone, email, emergency_contact, blood_group, tshirt_size, entry_type, skill_level,
            bib_number, waiver_accepted, waiver_signature, waiver_timestamp, approval_status, payment_status, created_at
        ) VALUES (?, ?, 'EV-810201', ?, 'Ananya Sharma', 26, 'Female', '9826044321', 'ananya@indore.in',
                  '9826011000', 'B+', 'M', 'Solo', 'Intermediate', '5001', 1, 'Ananya Sharma', ?, 'approved', 'paid', ?)
        """,
        (mar_id, mar_cats[1][0], mar_cats[1][1], d0 + "T09:15:00", d0 + "T09:15:00"),
    )
    conn.execute(
        """
        INSERT INTO event_registrations (
            event_id, category_id, booking_code, category_name, participant_name, age, gender,
            phone, email, emergency_contact, blood_group, tshirt_size, entry_type, skill_level,
            bib_number, waiver_accepted, waiver_signature, waiver_timestamp, approval_status, payment_status, created_at
        ) VALUES (?, ?, 'EV-810202', ?, 'Devansh Tiwari', 29, 'Male', '9826055999', 'devansh@indore.in',
                  '9826022000', 'O+', 'L', 'Solo', 'Intermediate', '1001', 1, 'Devansh Tiwari', ?, 'approved', 'paid', ?)
        """,
        (mar_id, mar_cats[2][0], mar_cats[2][1], d0 + "T09:30:00", d0 + "T09:30:00"),
    )
    conn.execute(
        """
        INSERT INTO event_registrations (
            event_id, category_id, booking_code, category_name, participant_name, age, gender,
            phone, email, emergency_contact, blood_group, tshirt_size, entry_type, skill_level,
            team_name, roster_count, roster_members, split_mode, bib_number,
            waiver_accepted, waiver_signature, waiver_timestamp, approval_status, payment_status, created_at
        ) VALUES (?, ?, 'EV-910305', ?, 'Harsh Vardhan', 24, 'Male', '9826077333', 'harsh@fcindore.in',
                  '9826011999', 'A+', 'L', 'Squad', 'Open', 'Vijay Nagar FC', 7,
                  'Harsh, Aman, Kabir, Rohan, Siddharth, Dev, Neil', 'captain_pays', 'TEAM-101',
                  1, 'Harsh Vardhan', ?, 'pending', 'paid', ?)
        """,
        (fb_id, fb_cats[0][0], fb_cats[0][1], d0 + "T10:05:00", d0 + "T10:05:00"),
    )

    # Starter notifications seeded in ensure_rich_demo_bookings after Indore venues are created
