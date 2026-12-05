"""SQLite database schema and seed data for PlayPass v1 closed-loop MVP."""

import json
import os
import sqlite3
from datetime import date, timedelta
from pathlib import Path

DB_PATH = Path(os.environ.get("PLAYPASS_DB_PATH") or (Path(__file__).parent / "playpass.db"))

TIME_SLOTS = [
    f"{h:02d}:00 - {h + 1:02d}:00" for h in range(6, 24)
]

PEAK_SLOTS = {"18:00 - 19:00", "19:00 - 20:00", "20:00 - 21:00", "21:00 - 22:00"}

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
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS otp_codes (
                phone TEXT PRIMARY KEY,
                code TEXT NOT NULL,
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
        b_cols_after = {row["name"] for row in conn.execute("PRAGMA table_info(bookings)").fetchall()}
        if "gateway_order_id" not in b_cols_after:
            conn.execute("ALTER TABLE bookings ADD COLUMN gateway_order_id TEXT DEFAULT ''")
        v_cols = {row["name"] for row in conn.execute("PRAGMA table_info(venues)").fetchall()}
        if "owner_upi_id" not in v_cols:
            conn.execute("ALTER TABLE venues ADD COLUMN owner_upi_id TEXT NOT NULL DEFAULT ''")
        if "owner_pin" not in v_cols:
            conn.execute("ALTER TABLE venues ADD COLUMN owner_pin TEXT NOT NULL DEFAULT ''")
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
            conn.execute("UPDATE venues SET owner_pin = ? WHERE id = ?", (pin, row["id"]))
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


def ensure_rich_demo_bookings(conn: sqlite3.Connection) -> None:
    """Populate rich Indore venues, courts, events & bookings idempotently."""
    today = date.today()
    d0 = today.isoformat()
    d1 = (today + timedelta(days=1)).isoformat()
    d2 = (today + timedelta(days=2)).isoformat()
    d3 = (today + timedelta(days=3)).isoformat()
    d7 = (today + timedelta(days=7)).isoformat()

    extra_venues = [
        (
            "Holkar Box Cricket & Nets",
            "Indore",
            "AB Road, Vijay Nagar",
            "Cricket",
            4.8,
            19,
            850,
            1150,
            10.0,
            json.dumps(["Floodlights", "Parking", "Drinking Water", "Equipment Included"]),
            SPORT_IMAGES["Cricket"],
            "Bowling Machine",
            "Two covered box cricket cages with high nets, LED floodlights, and speed gun bowling practice near C21 Mall.",
            "75 × 50 ft Box Cage",
            "Synthetic Cricket Turf",
            "Bright Overhead LED Lights",
            "Free 2W & Basement Car Parking",
            "Free reschedule up to 4 hrs before slot",
            "06:00 AM - 12:00 AM",
            "Pranav Holkar",
            "9826061101",
            "approved",
            22.7485,
            75.8931,
            {
                "best_for": ["Night Cricket", "Office Teams", "Bowling Machine"],
                "last_booked_text": "Booked 22 mins ago",
                "popular_slots": "19:00 - 22:00",
                "nearby_landmarks": "2 min walk from C21 Mall, AB Road",
                "rain_policy": "Covered cage & instant free rain reschedule.",
                "sport_specs": {
                    "cricket_format": "Box Cricket (7v7) + 2 Net Practice Lanes",
                    "ball_type": "Soft & Heavy Tennis Ball (Season in practice lane)",
                    "bowling_machine": "Yes (Available for solo net sessions)",
                    "lighting_quality": "Glare-free LED lights for night play",
                    "fencing_netting": "30ft nylon cage roof & walls",
                    "max_players": "Up to 16 players per booking",
                    "equipment": "Bats, stumps & new tennis balls included",
                },
                "facilities": {
                    "parking_2w_4w": "Free 2W & Car Parking",
                    "washrooms_changing": "Clean Restrooms",
                    "drinking_water": "Chilled Free RO",
                    "seating_spectator": "Dugout Bench Seating",
                    "cafe_canteen": "Chai, Coffee & Cold Drinks",
                    "first_aid": "First Aid Kit Available",
                    "power_backup": "Zero Power Cuts",
                    "ac_covered": "Covered Net Roof",
                    "accessibility": "Ground Floor Entry",
                },
            },
            [("Box Cage A", "Synthetic Cricket Turf", 16, 1.0), ("Bowling Machine Lane", "Practice Turf", 8, 0.85)],
        ),
        (
            "Narmada Turf Cricket Arena",
            "Indore",
            "Pipliyahana Square",
            "Cricket",
            4.7,
            14,
            800,
            1100,
            10.0,
            json.dumps(["Floodlights", "Parking", "Showers", "Equipment Included"]),
            SPORT_IMAGES["Cricket"],
            "Night Favorite",
            "Spacious evening box cricket arena with digital score display, high netting, and easy Ring Road access.",
            "80 × 55 ft Box Ground",
            "Cushioned Cricket Grass",
            "High-Mast Floodlights",
            "Open Ground 2W & 4W Parking",
            "100% refund up to 6 hrs before slot",
            "06:00 AM - 12:00 AM",
            "Mayank Dubey",
            "9826061102",
            "approved",
            22.7095,
            75.9012,
            {
                "best_for": ["Evening Matches", "Weekend Tournaments", "All Ages"],
                "last_booked_text": "Booked 40 mins ago",
                "popular_slots": "18:00 - 21:00",
                "nearby_landmarks": "Near Pipliyahana Ring Road Circle",
                "rain_policy": "Free reschedule if rain stops play.",
                "sport_specs": {
                    "cricket_format": "Box Cricket (6v6 / 8v8)",
                    "ball_type": "Tennis Ball & Rubber Practice Ball",
                    "bowling_machine": "No (Manual bowling only)",
                    "lighting_quality": "Stadium LED Towers",
                    "fencing_netting": "Full Net Cage Enclosure",
                    "max_players": "Up to 18 players",
                    "equipment": "Free Bats, Stumps & Scoreboard",
                },
                "facilities": {
                    "parking_2w_4w": "Spacious Free Parking",
                    "washrooms_changing": "Showers & Changing Rooms",
                    "drinking_water": "Chilled Water Cooler",
                    "seating_spectator": "Shaded Spectator Deck",
                    "cafe_canteen": "Snacks & Hydration Counter",
                    "first_aid": "First Aid & Ice",
                    "power_backup": "Full Backup Generator",
                    "ac_covered": "Shaded Dugout",
                    "accessibility": "Ground Floor Entry",
                },
            },
            [("Main Cricket Box", "Cushioned Grass", 18, 1.0)],
        ),
        (
            "Super Corridor 7v7 Football Hub",
            "Indore",
            "Super Corridor, near Airport Road",
            "Football",
            4.8,
            17,
            1200,
            1550,
            10.0,
            json.dumps(["Floodlights", "Parking", "Showers", "Equipment Included"]),
            SPORT_IMAGES["Football"],
            "FIFA Size",
            "Wide 7v7 lush artificial football field with corner flags, crisp markings, and covered dugouts.",
            "7v7 Full (Splits to 5v5)",
            "Soft Cushion Artificial Turf",
            "Bright White Floodlights",
            "Free Car & Bike Parking (50+ vehicles)",
            "Free reschedule 6 hrs prior",
            "06:00 AM - 12:00 AM",
            "Yashwant Rathore",
            "9826061103",
            "approved",
            22.7621,
            75.8184,
            {
                "best_for": ["7v7 Matches", "Corporate Cups", "Tournament-Ready"],
                "last_booked_text": "Booked 19 mins ago",
                "popular_slots": "19:00 - 21:00",
                "nearby_landmarks": "5 min from TCS / Infosys Super Corridor",
                "rain_policy": "Quick-drain turf + rain reschedule guarantee.",
                "sport_specs": {
                    "surface_type": "Soft Cushioned Football Turf",
                    "pitch_formats": "7v7 (can split into two 5v5 pitches)",
                    "lighting_quality": "Zero-glare stadium floodlights",
                    "fencing_netting": "25ft top net & padded fencing",
                    "max_players": "Up to 18 players",
                    "equipment": "Match balls & bibs included",
                },
                "facilities": {
                    "parking_2w_4w": "Large Free Parking Lot",
                    "washrooms_changing": "Showers & Lockers",
                    "drinking_water": "RO Cold Water",
                    "seating_spectator": "Team Bench Pavilion",
                    "cafe_canteen": "Energy Drinks & Cafe",
                    "first_aid": "First Aid Kit",
                    "power_backup": "Generator Backup",
                    "ac_covered": "Covered Team Dugout",
                    "accessibility": "Wheelchair Friendly Ramp",
                },
            },
            [("7v7 Pro Field", "Artificial Turf", 18, 1.0), ("5v5 South Half", "Artificial Turf", 12, 0.85)],
        ),
        (
            "Palasia Rooftop Pickleball Club",
            "Indore",
            "New Palasia, Race Course Road",
            "Pickleball",
            4.8,
            12,
            550,
            800,
            10.0,
            json.dumps(["Floodlights", "Parking", "Drinking Water", "Equipment Included"]),
            SPORT_IMAGES["Pickleball"],
            "3 Rooftop Courts",
            "Breezy evening rooftop pickleball courts in New Palasia with paddle rentals, coffee bar, and open mixers.",
            "3 Tournament Courts",
            "Cushioned Pro Acrylic Surface",
            "Overhead Cool LED Lighting",
            "Dedicated Lift + Basement Parking",
            "Free reschedule 3 hrs prior",
            "06:00 AM - 11:30 PM",
            "Neha Agrawal",
            "9826061104",
            "approved",
            22.7258,
            75.8794,
            {
                "best_for": ["Beginners", "Evening Mixers", "Doubles"],
                "last_booked_text": "Booked 11 mins ago",
                "popular_slots": "18:00 - 21:00",
                "nearby_landmarks": "Near Apollo Tower, New Palasia",
                "rain_policy": "Free rain reschedule credit.",
                "sport_specs": {
                    "court_environment": "Outdoor Rooftop · 3 Pro Courts",
                    "surface_wall_type": "Anti-Slip Pro Acrylic Courts",
                    "racket_ball_rental": "Carbon paddles ₹100 / balls free",
                    "coaching_sessions": "Daily beginner clinic 7–8 AM",
                    "hosts_events": "Friday Social Mixers & Ladders",
                    "max_players": "4–6 players per court",
                },
                "facilities": {
                    "parking_2w_4w": "Basement Parking",
                    "washrooms_changing": "Clean Restrooms",
                    "drinking_water": "RO Chilled Water",
                    "seating_spectator": "Rooftop Cafe Deck",
                    "cafe_canteen": "Iced Coffee & Smoothies",
                    "first_aid": "Ice Packs & First Aid",
                    "power_backup": "Full Backup",
                    "ac_covered": "Shaded Cafe Zone",
                    "accessibility": "Lift Access",
                },
            },
            [("Rooftop Court 1", "Cushioned Acrylic", 6, 1.0), ("Rooftop Court 2", "Cushioned Acrylic", 6, 1.0)],
        ),
    ]

    for ev_data in extra_venues:
        if not conn.execute("SELECT 1 FROM venues WHERE name = ?", (ev_data[0],)).fetchone():
            courts = ev_data[-1]
            v_specs = json.dumps(ev_data[-2])
            cur = conn.execute(
                """
                INSERT INTO venues (
                    name, city, area, sport, rating, reviews_count, price_per_hour, peak_price_per_hour,
                    commission_pct, amenities, image_url, badge, description, turf_size, surface_spec,
                    lighting_spec, parking_info, cancellation_policy, open_hours, owner_name, owner_phone,
                    approval_status, lat, lng, specs
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                ev_data[:-2] + (v_specs,),
            )
            vid = cur.lastrowid
            for c_name, surface, max_p, mod in courts:
                conn.execute(
                    "INSERT INTO courts (venue_id, name, surface, max_players, price_modifier) VALUES (?, ?, ?, ?, ?)",
                    (vid, c_name, surface, max_p, mod),
                )

    # Ensure extra cricket tournament event exists
    if not conn.execute("SELECT 1 FROM events WHERE title = ?", ("Indore Midnight Box Cricket Championship",)).fetchone():
        ev_det = json.dumps({
            "organizer_name": "Holkar Box Cricket",
            "organizer_verified": True,
            "organizer_phone": "9826061101",
            "organizer_email": "cricket@playpass.in",
            "reporting_time": "07:30 PM",
            "end_time": "12:00 AM",
            "registration_closes": d1,
            "start_finish": "Holkar Box Cricket & Nets, Vijay Nagar",
            "parking_info": "Free Basement Parking",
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
            "sponsors": ["Holkar Sports", "PlayPass"],
            "tournament_format": {
                "format": "6-Over Knockout",
                "match_duration": "25 mins per match",
                "referees": "UMP Certified Umpires",
                "ball_standard": "Vicky Heavy Tennis Ball",
                "entry_types": ["Solo", "Squad"],
            },
            "fixtures": [{"id": 1, "round": "Quarter-Final 1", "match": "Vijay Nagar XI vs Bhawarkua Blasters", "court": "Box Cage A", "time": "08:00 PM", "score": "Upcoming"}],
            "published_results": "Live scorecard updated match by match.",
        })
        cur = conn.execute(
            """
            INSERT INTO events (
                title, sport, category, city, venue_name, event_date, event_time,
                price, total_tickets, tickets_sold, badge, highlights, description, image_url, details
            ) VALUES (?, 'Cricket', 'Competition', 'Indore', 'Holkar Box Cricket & Nets, Vijay Nagar', ?, '08:00 PM - 12:00 AM', 599, 48, 34, '₹18,000 Prize', ?, ?, ?, ?)
            """,
            (
                "Indore Midnight Box Cricket Championship",
                d2,
                json.dumps(["12 Teams", "6-Over Knockout", "Cash Prize"]),
                "High-energy evening box cricket cup under LED floodlights near C21 Mall.",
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
    events = {r["title"]: r["id"] for r in conn.execute("SELECT id, title, event_date, event_time FROM events").fetchall()}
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

    tp_id, tp_c0 = first_court("TurfPark Pro Arena", 0)
    _, tp_c1 = first_court("TurfPark Pro Arena", 1)
    mb_id, mb_c0 = first_court("Malwa Strikers Box Cricket", 0)
    _, mb_c1 = first_court("Malwa Strikers Box Cricket", 1)
    ips_id, ips_c0 = first_court("Indore Pickleball Social", 0)
    _, ips_c1 = first_court("Indore Pickleball Social", 1)
    gh_id, gh_c0 = first_court("GlassHaus Padel Club", 0)
    _, gh_c1 = first_court("GlassHaus Padel Club", 1)
    ko_id, ko_c0 = first_court("KickOff Arena MR-10", 0)

    if os.environ.get("PLAYPASS_CLEAN_PILOT") == "1":
        return

    extra_venue_bookings = [
        # Cricket
        ("PP-612401", "venue", "online", None, mb_id, mb_c0, None, d0, "17:00 - 18:00", "Aarav Patidar", "9826011901", 1, 60, 12, "full", 0, 900, 29, 929, 90, 810, "GPay (UPI Intent)", "RZP_CRK_612401", "paid", "pending", "", "confirmed", d0 + "T11:20:00"),
        ("WK-612402", "venue", "walkin", None, mb_id, mb_c1, None, d0, "21:00 - 22:00", "Counter: Box Strikers", "9826055441", 1, 60, 10, "full", 0, 1200, 0, 1200, 0, 1200, "Direct UPI at Counter", "WALKIN", "paid", "direct", "AT_VENUE", "confirmed", d0 + "T12:00:00"),
        ("PP-612403", "venue", "online", None, mb_id, mb_c0, None, d1, "20:00 - 21:00", "Vikramaditya Sen", "9826088321", 1, 90, 14, "advance", 1200, 1650, 29, 479, 165, 1485, "PhonePe (UPI)", "RZP_CRK_612403", "paid", "pending", "", "confirmed", d0 + "T12:15:00"),
        # Pickleball
        ("PP-623101", "venue", "online", None, ips_id, ips_c0, None, d0, "18:00 - 19:00", "Tanvi Mehta", "9826033110", 1, 60, 4, "full", 0, 750, 29, 779, 75, 675, "GPay (UPI Intent)", "RZP_PKL_623101", "paid", "pending", "", "confirmed", d0 + "T12:30:00"),
        ("PP-623102", "venue", "online", None, ips_id, ips_c1, None, d1, "08:00 - 09:00", "Meera Khandelwal", "9826033219", 1, 60, 4, "full", 0, 500, 29, 529, 50, 450, "Paytm (UPI)", "CF_PKL_623102", "paid", "settled", "UTR-PKL623102", "confirmed", d0 + "T13:00:00"),
        ("WK-623103", "venue", "walkin", None, ips_id, ips_c0, None, d1, "19:00 - 20:00", "Saket Ladies Club", "9826077890", 1, 60, 6, "full", 0, 750, 0, 750, 0, 750, "Cash at Venue", "WALKIN", "paid", "direct", "AT_VENUE", "confirmed", d0 + "T13:15:00"),
        # Padel
        ("PP-634201", "venue", "online", None, gh_id, gh_c0, None, d0, "19:00 - 20:00", "Aditya Sharma", "9826044812", 1, 60, 4, "advance", 1200, 1600, 29, 429, 160, 1440, "GPay (UPI Intent)", "RZP_PDL_634201", "paid", "pending", "", "confirmed", d0 + "T13:30:00"),
        ("WK-634202", "venue", "walkin", None, gh_id, gh_c1, None, d0, "20:00 - 21:00", "Nipania Padel Quartet", "9826099114", 1, 60, 4, "full", 0, 1600, 0, 1600, 0, 1600, "Direct UPI at Counter", "WALKIN", "paid", "direct", "AT_VENUE", "confirmed", d0 + "T13:45:00"),
        ("PP-634203", "venue", "online", None, gh_id, gh_c0, None, d2, "18:00 - 19:00", "Kabir & Aryan", "9826066512", 1, 90, 4, "full", 0, 2400, 29, 2429, 240, 2160, "Card / Netbanking", "RZP_PDL_634203", "paid", "pending", "", "confirmed", d0 + "T14:00:00"),
        # Additional Football
        ("PP-645501", "venue", "online", None, tp_id, tp_c1, None, d1, "19:00 - 20:00", "Nikhil Joshi", "9826051234", 1, 60, 14, "advance", 1230, 1640, 29, 439, 164, 1476, "GPay (UPI Intent)", "RZP_FTB_645501", "paid", "pending", "", "confirmed", d0 + "T14:15:00"),
        ("PP-645502", "venue", "online", None, ko_id, ko_c0, None, d1, "20:00 - 21:00", "Devansh & Squad", "9826045120", 1, 60, 12, "full", 0, 1250, 29, 1279, 125, 1125, "PhonePe (UPI)", "RZP_FTB_645502", "paid", "settled", "UTR-FTB645502", "confirmed", d0 + "T14:30:00"),
        ("PP-645503", "venue", "online", None, tp_id, tp_c0, None, d2, "07:00 - 08:00", "Priya Verma", "9826029876", 1, 60, 10, "full", 0, 1100, 29, 1129, 110, 990, "GPay (UPI Intent)", "RZP_FTB_645503", "paid", "pending", "", "confirmed", d0 + "T14:45:00"),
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
        ("EV-940102", "GlassHaus Padel Night Doubles Open", None, "Kabir Malhotra", "9826066111", "kabir@indore.in", 0, 799, "L", "O+", "Doubles", "Intermediate", "Team Palasia", 2, "102"),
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
            "TurfPark Pro Arena",
            "Indore",
            "Vijay Nagar",
            "Football",
            4.9,
            2,
            1100,
            1400,
            10.0,
            json.dumps(["Floodlights", "Parking", "Showers", "Equipment Included", "Drinking Water"]),
            SPORT_IMAGES["Football"],
            "Top Rated · Indore",
            "Floodlit 5v5 & 7v7 rooftop artificial turf with soft cushioned ground, dugout seating, and a cold drinks bar.",
            "110 × 70 ft · 5v5 & 7v7",
            "Artificial Turf (Soft & Cushioned)",
            "Bright Night Floodlights",
            "Free Basement Parking (25 Cars)",
            "100% refund 4+ hrs before slot · 50% refund 2–4 hrs before",
            "06:00 AM - 12:00 AM",
            "Vikram Malhotra",
            "9826055101",
            "approved",
            22.7533,
            75.8937,
            [
                ("Pitch A · 5v5 North", "Artificial Turf (Soft)", 10, 1.0),
                ("Pitch B · 7v7 Main", "Artificial Turf (Soft)", 14, 1.4),
            ],
        ),
        (
            "Malwa Strikers Box Cricket",
            "Indore",
            "Ring Road, Bhawarkua",
            "Cricket",
            4.8,
            1,
            900,
            1200,
            10.0,
            json.dumps(["Floodlights", "Parking", "Equipment Included", "Drinking Water"]),
            SPORT_IMAGES["Cricket"],
            "Night Lights",
            "High-netted box cricket arena with even-bounce turf, digital scoreboard, and speed-gun practice nets.",
            "95 × 55 ft · Box Cricket",
            "Artificial Cricket Turf (Even Bounce)",
            "Bright Overhead Floodlights",
            "Roadside Parking (15 Cars)",
            "100% refund 4+ hrs before slot · 50% refund 2–4 hrs before",
            "06:00 AM - 12:00 AM",
            "Ankit Patidar",
            "9826055102",
            "approved",
            22.6926,
            75.8676,
            [
                ("Box Arena 1 · Main", "Artificial Cricket Turf", 16, 1.0),
                ("Practice Net + Bowling Machine", "Turf + Bowling Machine", 4, 0.6),
            ],
        ),
        (
            "Indore Pickleball Social",
            "Indore",
            "Saket Nagar",
            "Pickleball",
            4.9,
            1,
            600,
            750,
            10.0,
            json.dumps(["Floodlights", "Equipment Included", "Showers", "Drinking Water"]),
            SPORT_IMAGES["Pickleball"],
            "Trending",
            "3-court pickleball social club with knee-friendly cushioned hard courts, free demo paddles, and evening mixers.",
            "44 × 20 ft · Singles & Doubles",
            "Cushioned Hard Court",
            "Glare-Free Night Lights",
            "Valet & Street Parking",
            "100% refund 4+ hrs before slot · 50% refund 2–4 hrs before",
            "06:00 AM - 11:00 PM",
            "Riya Kulkarni",
            "9826055103",
            "approved",
            22.7244,
            75.8898,
            [
                ("Court 1 · Center Show", "Cushioned Hard Court", 4, 1.15),
                ("Court 2 · Social", "Cushioned Hard Court", 4, 1.0),
                ("Court 3 · Social", "Cushioned Hard Court", 4, 1.0),
            ],
        ),
        (
            "GlassHaus Padel Club",
            "Indore",
            "Nipania Bypass",
            "Padel",
            4.9,
            0,
            1400,
            1750,
            10.0,
            json.dumps(["Floodlights", "Parking", "Showers", "Equipment Included"]),
            SPORT_IMAGES["Padel"],
            "Luxury Courts",
            "Glass-walled padel club with pro blue turf courts, racket rentals, and an air-conditioned post-match lounge.",
            "65 × 33 ft · Doubles (2v2)",
            "Blue Padel Turf + Glass Walls",
            "Bright Curved Floodlights",
            "Private Gated Parking (30 Cars)",
            "100% refund 6+ hrs before slot · 50% refund 2–6 hrs before",
            "06:30 AM - 11:30 PM",
            "Kabir Jain",
            "9826055104",
            "approved",
            22.7689,
            75.9154,
            [
                ("Glass Court 1", "Blue Padel Turf", 4, 1.0),
                ("Glass Court 2", "Blue Padel Turf", 4, 1.0),
            ],
        ),
        (
            "KickOff Arena MR-10",
            "Indore",
            "MR-10 Road, Sukhlia",
            "Football",
            4.8,
            1,
            950,
            1250,
            10.0,
            json.dumps(["Floodlights", "Parking", "Drinking Water", "Equipment Included"]),
            SPORT_IMAGES["Football"],
            "Best Value · Indore",
            "Spacious MR-10 turf built for fast 5v5 and 6v6 evening games with soft artificial grass and free bibs.",
            "105 × 65 ft · 5v5 & 6v6",
            "Artificial Grass (New 2024)",
            "Bright Night Floodlights",
            "Free Open Parking (30 Cars)",
            "100% refund 4+ hrs before slot · 50% refund 2–4 hrs before",
            "06:00 AM - 12:00 AM",
            "Devendra Chauhan",
            "9826055105",
            "approved",
            22.7641,
            75.8755,
            [
                ("MR-10 Pitch A", "Artificial Grass", 10, 1.0),
                ("MR-10 Pitch B", "Artificial Grass", 12, 1.1),
            ],
        ),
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
        (
            "Apex Rooftop Turf (Pending Review)",
            "Indore",
            "Palasia Square",
            "Football",
            5.0,
            0,
            1150,
            1450,
            10.0,
            json.dumps(["Floodlights", "Parking", "Showers"]),
            SPORT_IMAGES["Football"],
            "New Partner",
            "Newly onboarded rooftop turf in Palasia awaiting final admin approval before going live to players.",
            "105 × 65 ft · 5v5",
            "Artificial Turf (Soft)",
            "Bright Night Floodlights",
            "Mall Basement Parking",
            "100% refund 4+ hrs before slot · 50% refund 2–4 hrs before",
            "06:00 AM - 11:30 PM",
            "Nitin Agrawal",
            "9826099887",
            "pending",
            22.7248,
            75.8842,
            [
                ("Palasia Pitch 1", "Artificial Turf", 10, 1.0),
            ],
        ),
    ]

    specs_by_venue = {
        "TurfPark Pro Arena": {
            "best_for": ["Tournament-Ready", "Corporate Events", "Night Play"],
            "nearby_landmarks": "200m from C21 Mall & Brilliant Convention Centre, Vijay Nagar",
            "popular_slots": "19:00 - 21:00 (Peak 6–10 PM)",
            "last_booked_text": "Last booked 18 mins ago",
            "rain_policy": "100% free reschedule or instant PlayPass wallet credit if rain stops play mid-slot.",
            "sport_specs": {
                "surface_type": "Artificial Turf (Soft & Cushioned · Installed 2025)",
                "pitch_formats": "110 × 70 ft · 5v5 & 7v7 (Can split into 2× 5v5)",
                "lighting_quality": "Bright Night Floodlights (Clear visibility across pitch)",
                "fencing_netting": "Full High Perimeter Netting + Padded Side Boards",
                "max_players": "Up to 14 players per booking (7v7)",
                "equipment": "Football, bibs & cones included free · Turf shoes ₹100 rent",
            },
            "facilities": {
                "parking_2w_4w": "2-Wheeler (60) & 4-Wheeler (25) Free Basement Parking",
                "washrooms_changing": "Separate Men's & Women's Washrooms + Changing Rooms & Showers",
                "drinking_water": "Chilled RO Drinking Water (Free)",
                "seating_spectator": "Shaded Dugout + 30-Seat Spectator Gallery",
                "cafe_canteen": "In-house Cold Drinks & Protein Snacks Cafe",
                "first_aid": "First Aid Kit, Ice Packs & Spray at Reception",
                "power_backup": "Full Generator Backup (No light cuts)",
                "ac_covered": "AC Reception Lounge + Open-Air Rooftop Breeze",
                "accessibility": "Lift Access to Rooftop + Ground-Level Restroom",
            },
        },
        "Malwa Strikers Box Cricket": {
            "best_for": ["Squad Matches", "Late-Night Cricket", "Corporate Events"],
            "nearby_landmarks": "Opposite Bhanwarkuan Square BRTS Stop, Ring Road",
            "popular_slots": "20:00 - 22:00 (Peak 6–10 PM)",
            "last_booked_text": "Last booked 32 mins ago",
            "rain_policy": "Covered roof canopy keeps play going in light rain; 100% reschedule if heavy storm halts play.",
            "sport_specs": {
                "surface_type": "Artificial Cricket Turf (Even Bounce · Installed 2025)",
                "cricket_format": "Box Cricket (Full Net Enclosure) · 95 × 55 ft",
                "ball_type": "Tennis & Soft Tape Ball Allowed (No Leather Ball)",
                "bowling_machine": "Available in Practice Net (Up to 140 km/h)",
                "lighting_quality": "Bright Overhead Floodlights (Zero pitch shadows)",
                "fencing_netting": "35 ft High Cricket Netting + Padded Poles",
                "max_players": "Up to 16 players per booking (8v8)",
                "equipment": "Tennis balls, bats & stumps included free · Extra bats ₹80",
            },
            "facilities": {
                "parking_2w_4w": "2-Wheeler (40) & 4-Wheeler (15) Dedicated Parking",
                "washrooms_changing": "Clean Washrooms & Changing Area",
                "drinking_water": "Chilled Water Dispenser (Free)",
                "seating_spectator": "Covered Dugout Benches + Digital Scoreboard View",
                "cafe_canteen": "Tea, Cold Coffee, Electrolytes & Quick Snacks Canteen",
                "first_aid": "First Aid Kit & Ice Packs Available",
                "power_backup": "Full Power Backup for Lights & Bowling Machine",
                "ac_covered": "Shaded Monsoon-Protected Overhead Canopy",
                "accessibility": "Ground-Floor Direct Walk-In Entry (Step-Free)",
            },
        },
        "Indore Pickleball Social": {
            "best_for": ["Good for Beginners", "Social Mixers", "Monsoon-Safe"],
            "nearby_landmarks": "150m from Saket Square, near Greater Kailash Road",
            "popular_slots": "18:00 - 20:00 (Peak 6–10 PM)",
            "last_booked_text": "Last booked 12 mins ago",
            "rain_policy": "Covered courts resist drizzle; instant free slot shift if heavy rain enters.",
            "sport_specs": {
                "court_environment": "Covered Outdoor · 3 Courts",
                "surface_wall_type": "Cushioned Hard Court (Knee-friendly · Open Fence)",
                "racket_ball_rental": "Paddles & balls free with slot · Pro paddles ₹150 rent / balls for sale",
                "coaching_sessions": "Beginner clinics & 1-on-1 coaching (Mon–Fri 7–9 AM & 5–6 PM)",
                "hosts_events": "Hosts Friday Night Open Play Mixers & City Tournaments",
                "lighting_quality": "Glare-Free Night Floodlights",
                "max_players": "Up to 4 players per court (Singles / Doubles)",
            },
            "facilities": {
                "parking_2w_4w": "2-Wheeler & 4-Wheeler Valet + Street Parking",
                "washrooms_changing": "Separate Washrooms & AC Changing Rooms with Showers",
                "drinking_water": "Chilled RO & Mineral Water Station",
                "seating_spectator": "Shaded Pergola Lounge & Courtside Benches",
                "cafe_canteen": "Cold Brew, Smoothies & Energy Bars Cafe",
                "first_aid": "Sports First Aid & Ice Packs",
                "power_backup": "Full Silent Generator Backup",
                "ac_covered": "Covered Monsoon Canopy + AC Clubhouse Lounge",
                "accessibility": "Ground-Floor Wheelchair-Friendly Court Access",
            },
        },
        "GlassHaus Padel Club": {
            "best_for": ["Tournament-Ready", "Premium Experience", "Weekend Doubles"],
            "nearby_landmarks": "Near Apollo DB City & Nipania Main Bypass",
            "popular_slots": "19:00 - 21:00 (Peak 6–10 PM)",
            "last_booked_text": "Last booked 41 mins ago",
            "rain_policy": "Fast-drain turf dries in 15 mins; 100% credit refund if rain stops play.",
            "sport_specs": {
                "court_environment": "Semi-Covered Outdoor · 2 Glass Courts",
                "surface_wall_type": "Blue Padel Turf + Glass Walls",
                "racket_ball_rental": "Padel rackets ₹200/match rent · Balls included or ₹450/can to buy",
                "coaching_sessions": "Beginner & intermediate padel coaching daily",
                "hosts_events": "Hosts Sunday Open Socials & Padel Championships",
                "lighting_quality": "Bright Curved Stadium Floodlights",
                "max_players": "4 players per court (Doubles · 2v2)",
            },
            "facilities": {
                "parking_2w_4w": "Private Gated Parking (30 Cars + 50 Bikes)",
                "washrooms_changing": "Premium Locker Rooms, Hot/Cold Showers & Towels",
                "drinking_water": "Chilled Mineral & RO Water",
                "seating_spectator": "Elevated Glass-Side Viewing Deck",
                "cafe_canteen": "Air-Conditioned Lounge & Coffee Bar",
                "first_aid": "Trained Staff + Full First Aid Station",
                "power_backup": "Full Power Backup",
                "ac_covered": "AC Clubhouse & Changing Rooms + Shade Canopy",
                "accessibility": "Ground-Floor Step-Free Entry to Courts & Cafe",
            },
        },
        "KickOff Arena MR-10": {
            "best_for": ["Budget-Friendly", "College Groups", "5v5 & 6v6"],
            "nearby_landmarks": "300m from MR-10 Toll Naka / Best Price Junction",
            "popular_slots": "18:00 - 20:00 (Peak 6–10 PM)",
            "last_booked_text": "Last booked 25 mins ago",
            "rain_policy": "Fast-drain ground handles light showers; free reschedule if unplayable.",
            "sport_specs": {
                "surface_type": "Artificial Grass (New Late 2024)",
                "pitch_formats": "105 × 65 ft · 5v5 & 6v6 (2 pitches, combinable for 8v8)",
                "lighting_quality": "Bright Stadium Floodlights",
                "fencing_netting": "Full High Perimeter Netting + Padded Poles",
                "max_players": "Up to 12 players per booking (6v6)",
                "equipment": "Footballs, bibs & cones free · Turf shoes ₹80 rent",
            },
            "facilities": {
                "parking_2w_4w": "Free Open Parking (30 Cars + 80 Bikes)",
                "washrooms_changing": "Washrooms & Changing Room Available",
                "drinking_water": "Free Filtered Drinking Water",
                "seating_spectator": "Covered Players Dugout & Spectator Bench",
                "cafe_canteen": "Snacks, Chai & Cold Drinks Counter",
                "first_aid": "First Aid Box at Desk",
                "power_backup": "Full Backup for Floodlights",
                "ac_covered": "Open-Air Pitch with Shaded Side Dugouts",
                "accessibility": "Ground-Floor Flat Entry from Parking",
            },
        },
    }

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
        v_specs = json.dumps(specs_by_venue.get(v[0], default_specs))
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
            "TurfPark Pro Arena, Vijay Nagar",
            d2,
            "07:30 PM - 11:30 PM",
            499,
            80,
            58,
            "₹30,000 Prize",
            json.dumps(["16-Team Knockout", "Referees Included", "Hydration Kits"]),
            "Floodlit 5v5 knockout competition in Vijay Nagar. Enter solo or register your squad.",
            SPORT_IMAGES["Competition"],
            {
                "organizer_name": "Indore Turf League",
                "organizer_verified": True,
                "organizer_phone": "9826055101",
                "organizer_email": "events@indoreturfleague.in",
                "reporting_time": "06:45 PM",
                "end_time": "11:30 PM",
                "registration_closes": d1,
                "start_finish": "TurfPark Pro Arena, Vijay Nagar (Pitch A & B)",
                "parking_info": "Free Basement Parking (25 Cars / 60 Bikes)",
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
                "sponsors": ["TurfPark Indore", "HydrateMP", "PlayPass"],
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
            "Indore Pickleball Social, Saket",
            d3,
            "04:00 PM - 09:30 PM",
            599,
            64,
            46,
            "18 Spots Left",
            json.dumps(["Doubles Entry", "4 Guaranteed Matches", "Trophies"]),
            "Open doubles pickleball competition under evening lights in Saket Nagar.",
            SPORT_IMAGES["Pickleball"],
            {
                "organizer_name": "Indore Pickleball Social",
                "organizer_verified": True,
                "organizer_phone": "9826055103",
                "organizer_email": "cup@indorepickleball.in",
                "reporting_time": "03:30 PM",
                "end_time": "09:30 PM",
                "registration_closes": d2,
                "start_finish": "Indore Pickleball Social, Saket Nagar (Courts 1–3)",
                "parking_info": "Valet & Street Parking at Saket Square",
                "eligibility": "14+ yrs · Solo (partner matched) or Doubles Pair",
                "early_bird_note": "Includes 4 guaranteed pool matches",
                "kit_contents": ["Tournament Tee", "Event Balls", "Cold Brew", "Medals"],
                "prizes": ["₹15,000 Total Purse + Winner Trophies per Division"],
                "cutoff_times": "10 min late arrival = match forfeit",
                "hydration_medical": "Alkaline water + Ice packs & ankle wraps",
                "refund_policy": "100% refund up to 24 hrs before draw release.",
                "rain_policy": "Covered courts keep matches running even in drizzle.",
                "settlement_policy": "Settled to club within 24 hrs of tournament end.",
                "permissions_confirmed": True,
                "medical_insurance": "Club First Aid & sports trainer on-site",
                "past_events": ["Saket Summer Open", "Winter Ladder Series"],
                "sponsors": ["Indore Pickleball Social", "PlayPass"],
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
            "GlassHaus Padel Night Doubles Open",
            "Padel",
            "Competition",
            "Indore",
            "GlassHaus Padel Club, Nipania",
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
                "organizer_name": "GlassHaus Padel Club",
                "organizer_verified": True,
                "organizer_phone": "9826055104",
                "organizer_email": "tournaments@glasshauspadel.in",
                "reporting_time": "05:30 PM",
                "end_time": "10:30 PM",
                "registration_closes": d5,
                "start_finish": "GlassHaus Padel Club, Nipania Bypass (Glass Courts 1 & 2)",
                "parking_info": "Private Gated Parking (30 Cars / 50 Bikes)",
                "eligibility": "16+ yrs · Intermediate & Open Padel Players",
                "early_bird_note": "Racket rental discounted ₹100 for participants",
                "kit_contents": ["New Match Balls", "Refreshments", "AC Lounge Access"],
                "prizes": ["₹20,000 Cash Prize + Glass Trophies"],
                "cutoff_times": "10 min grace period per fixture",
                "hydration_medical": "Mineral water, espresso bar & first aid station",
                "refund_policy": "100% refund up to 48 hrs before event.",
                "rain_policy": "Fast-drain courts; rescheduled if heavy downpour.",
                "settlement_policy": "Settled 24 hrs post-tournament.",
                "permissions_confirmed": True,
                "medical_insurance": "On-site first aid & staff trainer",
                "past_events": ["GlassHaus Inaugural Cup", "Sunday Americano"],
                "sponsors": ["GlassHaus Indore", "PlayPass"],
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

    # Seed realistic Indore bookings across online, walk-in, checked-in, settled, and pending payouts
    tp_id, tp_courts = venue_court_map["TurfPark Pro Arena"]
    mb_id, mb_courts = venue_court_map["Malwa Strikers Box Cricket"]
    ips_id, ips_courts = venue_court_map["Indore Pickleball Social"]
    ko_id, ko_courts = venue_court_map["KickOff Arena MR-10"]

    bookings_seed = [
        # 1. Online confirmed peak booking for tonight (pending payout)
        (
            "PP-401920", "venue", "online", 1, tp_id, tp_courts[0], None,
            d0, "18:00 - 19:00", "Rohan Joshi", "9826011223", 1,
            1400, 29, 1429, 140, 1260, "UPI (GPay)", "RZP_UPI_991021", "paid",
            "pending", "", 0, "none", "none", "", "confirmed", d0 + "T10:15:00"
        ),
        # 2. Walk-in booking entered by venue owner (0% commission, protects calendar sync)
        (
            "WK-204110", "venue", "walkin", None, tp_id, tp_courts[0], None,
            d0, "19:00 - 20:00", "Walk-In: Aman Verma", "9826044110", 1,
            1400, 0, 1400, 0, 1400, "Cash at Venue", "WALKIN", "paid",
            "direct", "AT_VENUE", 0, "none", "none", "", "confirmed", d0 + "T11:30:00"
        ),
        # 3. Completed (checked_in) & Settled booking for TurfPark (with review)
        (
            "PP-318845", "venue", "online", 1, tp_id, tp_courts[1], None,
            d0, "07:00 - 08:00", "Rohan Joshi", "9826011223", 1,
            1540, 29, 1569, 154, 1386, "Card (Visa)", "RZP_CRD_774120", "paid",
            "settled", "UTR-MP884120", 0, "none", "none", "", "checked_in", d0 + "T06:40:00"
        ),
        # 4. Completed (checked_in) booking at Malwa Strikers awaiting player review
        (
            "PP-782311", "venue", "online", 1, mb_id, mb_courts[0], None,
            d0, "08:00 - 09:00", "Rohan Joshi", "9826011223", 1,
            900, 29, 929, 90, 810, "UPI (PhonePe)", "CF_UPI_661092", "paid",
            "pending", "", 0, "none", "none", "", "checked_in", d0 + "T07:45:00"
        ),
        # 5. Completed booking at KickOff MR-10
        (
            "PP-559012", "venue", "online", None, ko_id, ko_courts[0], None,
            d0, "06:00 - 07:00", "Karan Patel", "9826012345", 1,
            950, 29, 979, 95, 855, "UPI (Paytm)", "RZP_UPI_559012", "paid",
            "settled", "UTR-IN559012", 0, "none", "none", "", "checked_in", d0 + "T05:45:00"
        ),
    ]

    for b in bookings_seed:
        conn.execute(
            """
            INSERT INTO bookings (
                booking_code, kind, booking_source, user_id, venue_id, court_id, event_id,
                booking_date, slot_time, customer_name, customer_phone, spots_booked,
                slot_amount, convenience_fee, total_amount, commission_amount, net_venue_payout,
                payment_method, payment_ref, payment_status, payout_status, payout_ref,
                refund_amount, refund_status, dispute_status, dispute_note, status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            b,
        )

    # Seed verified player reviews (Indore)
    reviews_seed = [
        (tp_id, 3, "Rohan Joshi", 5, "Super smooth artificial turf, zero bounce issues and bright night floodlights.", d0 + "T08:30:00"),
        (tp_id, None, "Aditya Sharma", 5, "Best 5v5 pitch in Vijay Nagar. Basement parking and clean washrooms make it effortless.", d0 + "T09:10:00"),
        (mb_id, None, "Samarth Gupta", 5, "High ceiling net and great bowling machine net. Digital scoreboard was fun!", d0 + "T09:45:00"),
        (ips_id, None, "Tanvi Mehta", 5, "Courts have great grip and paddles were provided cleanly. Loved the evening vibe.", d0 + "T10:00:00"),
        (ko_id, 5, "Karan Patel", 5, "Great MR-10 pitch with zero mud and bright floodlights.", d0 + "T07:30:00"),
    ]
    for r in reviews_seed:
        conn.execute(
            "INSERT INTO reviews (venue_id, booking_id, user_name, rating, comment, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            r,
        )

    # Seed initial player & owner notifications
    notifs_seed = [
        ("player", "9826011223", "WhatsApp", "Booking Confirmed · PP-401920", "TurfPark Pro Arena (Pitch A) confirmed for Today 18:00 - 19:00. Paid ₹1,429 via UPI. Reminder set 1 hr prior.", d0 + "T10:15:02"),
        ("owner", "TurfPark Pro Arena", "WhatsApp + Dashboard", "New Online Booking · PP-401920", "Rohan Joshi booked Pitch A (Today 18:00 - 19:00). Net payout ₹1,260 queued.", d0 + "T10:15:03"),
        ("owner", "TurfPark Pro Arena", "SMS", "Payout Settled · UTR-MP884120", "₹1,386 settled to your bank account for PP-318845.", d0 + "T09:00:00"),
    ]
    for n in notifs_seed:
        conn.execute(
            "INSERT INTO notifications (recipient_role, recipient, channel, title, message, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            n,
        )
