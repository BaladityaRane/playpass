/* PlayPass v1 Closed-Loop MVP — Player, Owner & Admin */

const TIME_SLOTS = Array.from({ length: 35 }, (_, i) => {
  const startMin = 6 * 60 + i * 30;
  const endMin = startMin + 60;
  const fmt = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  return `${fmt(startMin)} - ${fmt(endMin)}`;
});

function parseHmToMin(hm) {
  const [h, m] = String(hm || "0:0").trim().split(":");
  return parseInt(h || "0", 10) * 60 + parseInt(m || "0", 10);
}

function formatSlotRangeJS(slotTime, durationMins = 60) {
  const startPart = String(slotTime || "").split("-")[0].trim();
  const sMin = parseHmToMin(startPart);
  const eMin = sMin + Number(durationMins || 60);
  const fmt = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  return `${fmt(sMin)} - ${fmt(eMin)}`;
}

function slotBookingOverlaps(b, candidateSlotTime) {
  const bParts = String(b.slot_time || "").split("-");
  const bStart = parseHmToMin(bParts[0]);
  const bEnd = Math.max(bParts[1] ? parseHmToMin(bParts[1]) : bStart + 60, bStart + Number(b.duration_mins || 60));
  const cParts = String(candidateSlotTime || "").split("-");
  const cStart = parseHmToMin(cParts[0]);
  const cEnd = cParts[1] ? parseHmToMin(cParts[1]) : cStart + 60;
  return cStart < bEnd && cEnd > bStart;
}

const SPORT_ICONS = {
  Football: "⚽",
  Cricket: "🏏",
  Pickleball: "🏓",
  Padel: "🎾",
  Running: "🏃",
};

const I18N = {
  en: {
    brand_tag: "TURFS · COURTS · EVENTS",
    nav_discover: "Discover",
    nav_explore: "Explore",
    nav_events: "Events",
    nav_bookings: "My Bookings",
    nav_list_venue: "List Your Venue",
    nav_profile: "Profile",
    nav_owner: "Owner Panel",
    nav_organizer: "Organizer Studio",
    nav_admin: "Admin",
    tab_venues: "Turfs & Courts",
    tab_events: "Events & Cups",
    mob_discover: "Turfs",
    mob_explore: "Explore",
    mob_bookings: "Bookings",
    mob_events: "Events",
    mob_list_venue: "List Venue",
    mob_profile: "Profile",
    hero_pill: "LIVE IN INDORE · INSTANT QR BOOKING",
    hero_title: "Book your next game in seconds.",
    hero_title_1: "Book your",
    hero_title_accent: "next game",
    hero_title_2: "in seconds.",
    hero_sub: "Live turf & court availability across Indore, local tournaments & runs, and instant Razorpay QR passes.",
    hero_search_btn: "Find Slots",
    quick_now: "⚡ Next 2 Hrs",
    quick_tonight: "🌙 Tonight 6–10 PM",
    city_indore_live: "Indore (Live)",
    city_bhopal_soon: "Bhopal (Coming Soon)",
    city_dewas_soon: "Dewas (Coming Soon)",
    search_placeholder: "Search turfs, courts, Vijay Nagar, football, marathon...",
    clear: "Clear",
    verified_turfs: "Verified Turfs & Courts",
    runs_cups: "Runs & Cups",
    qcity_indore: "Indore · Live",
    qcity_bhopal: "Bhopal · Soon",
    qcity_dewas: "Dewas · Soon",
    sport_all: "All Sports",
    sport_turfs: "Turfs",
    sport_courts: "Courts",
    sport_football: "Football",
    sport_cricket: "Box Cricket",
    sport_pickleball: "Pickleball",
    sport_padel: "Padel",
    ev_all: "All Events",
    ev_marathon: "Marathons",
    ev_runclub: "Run Clubs",
    ev_football: "Football Cups",
    ev_racket: "Pickleball & Padel",
    swipe_hint: "‹ Scroll ›",
    verified_badge: "Verified Venue",
    verified_tooltip: "PlayPass Verified: On-site inspection for floodlights, surface quality, clean washrooms, QR check-in desk, and Razorpay refund protection.",
    filters_btn: "More filters",
    filter_sheet_title: "More filters",
    apply: "Apply",
    select_date: "PLAY DATE",
    time_window: "TIME WINDOW",
    month: "Month",
    time_any: "Any Time",
    time_now: "Next 2 Hrs",
    time_morning: "Morning",
    time_evening: "Evening",
    time_tonight: "Late Night",
    budget_label: "BUDGET",
    budget_any: "Any",
    amenities_label: "AMENITIES",
    fac_cafe: "Cafe",
    fac_lights: "Floodlights",
    fac_changing: "Changing Rooms",
    fac_parking: "Parking",
    fac_showers: "Washrooms",
    fac_gear: "Rental Gear",
    reset_filters: "Clear filters",
    area_label: "Area",
    use_gps: "Use GPS",
    sort_label: "Sort",
    sort_rec: "Recommended",
    sort_dist: "Nearest First",
    sort_rating: "Top Rated",
    sort_low: "Price: Low-High",
    sort_high: "Price: High-Low",
    sort_slots: "Most Open Slots",
    view_list: "List",
    view_map: "Map",
    empty_discover_title: "No turfs or events matched",
    empty_discover_sub: "Try clearing filters or selecting All Areas.",
    bookings_kicker: "YOUR TICKETS & SLOTS",
    book_another: "+ Book Another",
    passes_empty_title: "No active bookings or passes yet",
    passes_empty_sub: "Pick a turf, court, or event in Discover to lock your slot and get an instant QR pass.",
    footer_brand: "PlayPass India · Instant Turf, Court & Event Bookings",
    footer_sub: "Secure UPI, Cards & Netbanking via Razorpay · Instant QR entry passes",
    policy_refund: "Refund & Cancellation",
    policy_privacy: "Privacy Policy",
    policy_terms: "Terms of Use",
    policy_contact: "Contact Support",
    footer_list_turf: "+ List Your Turf",
    footer_host_event: "+ Host an Event",
    footer_owner_login: "Turf Owner Login →",
    footer_org_login: "Event Organizer Login →",
    book_cta: "Book Slot",
    onwards_hr: "onwards / hr",
    reviews_word: "reviews",
    reserved_venue: "Reserved",
    available: "Available",
    booked: "Booked",
    held: "Held",
    tab_book_slot: "Book Slot",
    tab_details: "Details",
    step_venue: "Venue",
    step_date: "Date",
    step_pitch: "Choose pitch",
    step_time: "Time Slot",
    step_duration: "Duration",
    step_review: "Review",
    step_pay: "Payment",
    step_confirmed: "Confirmed",
    choose_time_cta: "Choose a time",
    review_booking_cta: "Review booking",
    continue_payment_cta: "Continue to Payment",
    edit_slot_btn: "← Edit Slot & Duration",
    pay_razorpay_cta: "Pay securely with Razorpay",
    refund_deadline_label: "Refund deadline",
    support_title: "PlayPass Help & Support",
    support_sla: "WhatsApp & Helpline: Under 15 mins (6 AM – 11:30 PM IST) · Email & Help Form: Under 4 hrs",
    today: "Today",
    tomorrow: "Tom",
    featured_turf: "FEATURED TURF",
    featured_turfs_courts: "FEATURED TURFS & COURTS",
    featured_event: "FEATURED EVENT & CUP",
    spot_turf: "Turf",
    spot_court: "Court",
    view_enter_cta: "View & Enter",
    slots_open_word: "slots open",
    off_peak_word: "off-peak",
    peak_word: "peak",
    view_book_cta: "View & Book",
    hr_peak: "/hr · Peak",
    next_slot_prefix: "Next",
    check_tomorrow: "Check tomorrow",
    full_today: "Full today",
    left_suffix: "left",
    open_suffix: "open",
    coming_soon_word: "COMING SOON",
    launching_soon_prefix: "Launching PlayPass in",
    launching_soon_end: "soon!",
    launching_soon_desc_1: "We are currently live in",
    launching_soon_desc_2: "and onboarding Football, Cricket, Pickleball, and Padel turfs next in",
    explore_live_indore: "Explore Live Indore Turfs",
    own_turf_cta: "List Your Turf",
    soon_spot_title_bhopal: "Bhopal Turfs, Courts & Cups",
    soon_spot_title_dewas: "Dewas Turfs, Courts & Cups",
    soon_spot_areas_bhopal: "Onboarding Arera Colony, Kolar & MP Nagar arenas",
    soon_spot_areas_dewas: "Onboarding AB Road, Civil Lines & Station Road arenas",
    soon_spot_sub: "Verified Venues · Instant QR Passes",
    soon_chip_1: "5v5 Football & Box Cricket",
    soon_chip_2: "Pickleball & Padel Courts",
    soon_chip_3: "Marathons, Run Clubs & Cups",
    soon_chip_4: "Instant UPI, Cards & QR Passes",
    host_event_city_cta: "Host an Event",
    no_slots_tonight: "No slots open tonight for these filters.",
    no_slots_now: "No slots open right now for this sport or area.",
    no_turfs_matched: "No turfs or courts matched your filters.",
    no_events_matched: "No events matched your category filter.",
    try_empty_sub: "Try tomorrow morning/evening, clear the time window, or widen your budget.",
    try_tomorrow: "Try Tomorrow",
    show_any_time: "Show Any Time",
    showing_of: "Showing",
    of_word: "of",
    show_more_prefix: "Show",
    show_more_suffix: "More",
    show_all: "Show All",
    noun_turf: "turf",
    noun_turfs: "turfs",
    noun_court: "court",
    noun_courts: "courts",
    noun_venue: "venue",
    noun_venues: "venues",
    noun_event: "event",
    noun_events: "events",
    in_indore: "in Indore",
    date_label: "Date",
    time_label: "Time",
    sold_out: "Sold Out",
    spots_left: "spots left",
    filled_label: "filled",
    entry_pass_unit: "/ entry pass",
    book_entry: "Book Entry",
    map_next_open: "Next open:",
    map_directions: "Directions",
    map_fit_all: "Fit All",
    map_near_me: "Near Me",
    map_you: "You",
    sign_in: "Sign In",
    logout_word: "Logout",
    role_admin: " · Admin",
    role_owner: " · Owner",
    role_organizer: " · Organizer",
    signed_out_toast: "Signed out.",
    profile_kicker: "PROFILE & PREFERENCES",
    guest_player: "Guest Player",
    guest_sub: "Browse freely anytime — verify your phone only at checkout.",
    mobile_word: "Mobile",
    role_word: "Role",
    sign_out_switch: "Sign Out / Switch Account",
    theme_word: "Theme",
    language_word: "Language",
    theme_dark: "Dark",
    theme_light: "Light",
    partner_portals: "Partner & Management Portals:",
    for_owners_orgs: "For Turf Owners & Event Organizers:",
    owner_dash_btn: "Owner Dashboard",
    admin_console_btn: "Admin Console",
    my_bookings_empty_line: "Your booked turf passes & event tickets will appear here.",
    status_awaiting_owner: "awaiting turf confirm",
    status_confirmed: "confirmed",
    status_checked_in: "checked in",
    status_cancelled: "cancelled",
    paid_word: "Paid",
    due_at_venue: "Due at venue",
    pay_at_venue: "Pay at venue",
    refund_word: "Refund",
    dispute_word: "Dispute",
    rated_word: "Rated",
    rate_venue: "★ Rate Venue",
    send_to_owner: "💬 Send to Owner",
    rebook_next_week: "↻ Same Slot Next Week",
    split_btn: "👥 Split",
    team_share: "💬 Team Share",
    receipt_btn: "🧾 Receipt",
    support_btn: "Support",
    cancel_btn: "Cancel",
    completed_word: "Completed",
    cancelled_word: "Cancelled",
    players_word: "players",
    min_word: "min",
    team_word: "Team",
    bib_id_word: "Bib/ID",
    theme_switched_dark: "Switched to Dark theme.",
    theme_switched_light: "Switched to Light theme.",
  },
  hi: {
    brand_tag: "टर्फ · कोर्ट · इवेंट्स",
    nav_discover: "खोजें",
    nav_explore: "खोजें",
    nav_events: "इवेंट्स",
    nav_bookings: "मेरी बुकिंग",
    nav_list_venue: "वेन्यू जोड़ें",
    nav_profile: "प्रोफ़ाइल",
    nav_owner: "ओनर पैनल",
    nav_organizer: "ऑर्गनाइज़र स्टूडियो",
    nav_admin: "एडमिन",
    tab_venues: "टर्फ और कोर्ट",
    tab_events: "इवेंट्स और कप",
    mob_discover: "टर्फ",
    mob_explore: "खोजें",
    mob_bookings: "बुकिंग",
    mob_events: "इवेंट्स",
    mob_list_venue: "जोड़ें",
    mob_profile: "प्रोफ़ाइल",
    hero_pill: "इंदौर में लाइव · तुरंत QR बुकिंग",
    hero_title: "अपना अगला मैच सेकंडों में बुक करें।",
    hero_title_1: "अपना",
    hero_title_accent: "अगला मैच",
    hero_title_2: "सेकंडों में बुक करें।",
    hero_sub: "इंदौर के टर्फ और कोर्ट की लाइव उपलब्धता, लोकल टूर्नामेंट और तुरंत Razorpay QR पास।",
    hero_search_btn: "स्लॉट खोजें",
    quick_now: "⚡ अगले 2 घंटे",
    quick_tonight: "🌙 आज रात 6–10 बजे",
    city_indore_live: "इंदौर (लाइव)",
    city_bhopal_soon: "भोपाल (जल्द आ रहा है)",
    city_dewas_soon: "देवास (जल्द आ रहा है)",
    search_placeholder: "टर्फ, कोर्ट, विजय नगर, फ़ुटबॉल, मैराथन खोजें...",
    clear: "साफ़ करें",
    verified_turfs: "सत्यापित टर्फ और कोर्ट",
    runs_cups: "रन और टूर्नामेंट",
    qcity_indore: "इंदौर · लाइव",
    qcity_bhopal: "भोपाल · जल्द",
    qcity_dewas: "देवास · जल्द",
    sport_all: "सभी खेल",
    sport_turfs: "टर्फ",
    sport_courts: "कोर्ट",
    sport_football: "फ़ुटबॉल",
    sport_cricket: "बॉक्स क्रिकेट",
    sport_pickleball: "पिकलबॉल",
    sport_padel: "पैडल",
    ev_all: "सभी इवेंट्स",
    ev_marathon: "मैराथन",
    ev_runclub: "रन क्लब्स",
    ev_football: "फ़ुटबॉल कप",
    ev_racket: "पिकलबॉल और पैडल",
    swipe_hint: "‹ स्क्रॉल ›",
    verified_badge: "सत्यापित वेन्यू",
    verified_tooltip: "PlayPass सत्यापित: फ्लडलाइट्स, पिच की गुणवत्ता, स्वच्छ वॉशरूम, QR चेक-इन डेस्क और Razorpay रिफंड सुरक्षा की ऑन-साइट जांच पूर्ण।",
    filters_btn: "अधिक फ़िल्टर",
    filter_sheet_title: "अधिक फ़िल्टर",
    apply: "लागू करें",
    select_date: "तारीख चुनें",
    time_window: "समय चुनें",
    month: "महीना",
    time_any: "कोई भी समय",
    time_now: "अगले 2 घंटे",
    time_morning: "सुबह",
    time_evening: "शाम",
    time_tonight: "देर रात",
    budget_label: "बजट",
    budget_any: "कोई भी",
    amenities_label: "सुविधाएं",
    fac_cafe: "कैफ़े",
    fac_lights: "फ्लडलाइट्स",
    fac_changing: "चेंजिंग रूम",
    fac_parking: "पार्किंग",
    fac_showers: "वॉशरूम",
    fac_gear: "रेंटल गियर",
    reset_filters: "फ़िल्टर साफ़ करें",
    area_label: "इलाका",
    use_gps: "GPS उपयोग करें",
    sort_label: "क्रम",
    sort_rec: "सुझावित",
    sort_dist: "सबसे नज़दीक",
    sort_rating: "शीर्ष रेटेड",
    sort_low: "कीमत: कम से ज़्यादा",
    sort_high: "कीमत: ज़्यादा से कम",
    sort_slots: "सबसे ज़्यादा खाली स्लॉट",
    view_list: "लिस्ट",
    view_map: "मैप",
    empty_discover_title: "कोई टर्फ या इवेंट नहीं मिला",
    empty_discover_sub: "फ़िल्टर साफ़ करें या सभी इलाके चुनें।",
    bookings_kicker: "आपके टिकट और स्लॉट",
    book_another: "+ और बुक करें",
    passes_empty_title: "अभी कोई सक्रिय बुकिंग या पास नहीं है",
    passes_empty_sub: "स्लॉट लॉक करने और तुरंत QR पास पाने के लिए खोजें से कोई टर्फ, कोर्ट या इवेंट चुनें।",
    footer_brand: "PlayPass इंडिया · तुरंत टर्फ, कोर्ट और इवेंट बुकिंग",
    footer_sub: "Razorpay द्वारा सुरक्षित UPI, कार्ड और नेटबैंकिंग · तुरंत QR एंट्री पास",
    policy_refund: "रिफंड और रद्दीकरण",
    policy_privacy: "गोपनीयता नीति",
    policy_terms: "नियम और शर्तें",
    policy_contact: "सहायता संपर्क",
    footer_list_turf: "+ अपना टर्फ लिस्ट करें",
    footer_host_event: "+ इवेंट होस्ट करें",
    footer_owner_login: "टर्फ ओनर लॉगिन →",
    footer_org_login: "इवेंट ऑर्गनाइज़र लॉगिन →",
    book_cta: "स्लॉट बुक करें",
    onwards_hr: "से / घंटा",
    reviews_word: "समीक्षाएं",
    reserved_venue: "आरक्षित",
    available: "उपलब्ध",
    booked: "बुक है",
    held: "होल्ड पर",
    tab_book_slot: "स्लॉट बुक करें",
    tab_details: "विवरण",
    step_venue: "वेन्यू",
    step_date: "तारीख",
    step_pitch: "पिच चुनें",
    step_time: "समय स्लॉट",
    step_duration: "अवधि",
    step_review: "समीक्षा",
    step_pay: "भुगतान",
    step_confirmed: "पुष्टि",
    choose_time_cta: "समय चुनें",
    review_booking_cta: "बुकिंग की समीक्षा करें",
    continue_payment_cta: "भुगतान पर जाएं",
    edit_slot_btn: "← समय और अवधि बदलें",
    pay_razorpay_cta: "Razorpay से सुरक्षित भुगतान करें",
    refund_deadline_label: "रिफंड समय-सीमा",
    support_title: "PlayPass सहायता केंद्र",
    support_sla: "WhatsApp और हेल्पलाइन: 15 मिनट से कम (सुबह 6 – रात 11:30) · ईमेल और फ़ॉर्म: 4 घंटे से कम",
    today: "आज",
    tomorrow: "कल",
    featured_turf: "प्रमुख टर्फ",
    featured_turfs_courts: "प्रमुख टर्फ और कोर्ट",
    featured_event: "प्रमुख इवेंट और टूर्नामेंट",
    spot_turf: "टर्फ",
    spot_court: "कोर्ट",
    view_enter_cta: "देखें और जुड़ें",
    slots_open_word: "स्लॉट खाली",
    off_peak_word: "ऑफ-पीक",
    peak_word: "पीक",
    view_book_cta: "देखें और बुक करें",
    hr_peak: "/घंटा · पीक",
    next_slot_prefix: "अगला",
    check_tomorrow: "कल देखें",
    full_today: "आज फुल है",
    left_suffix: "बाकी",
    open_suffix: "खाली",
    coming_soon_word: "जल्द आ रहा है",
    launching_soon_prefix: "PlayPass जल्द ही शुरू हो रहा है:",
    launching_soon_end: "",
    launching_soon_desc_1: "हम अभी लाइव हैं:",
    launching_soon_desc_2: "और जल्द ही फ़ुटबॉल, क्रिकेट, पिकलबॉल और पैडल टर्फ जोड़ रहे हैं:",
    explore_live_indore: "लाइव इंदौर टर्फ देखें",
    own_turf_cta: "अपना टर्फ लिस्ट करें",
    soon_spot_title_bhopal: "भोपाल टर्फ, कोर्ट और टूर्नामेंट",
    soon_spot_title_dewas: "देवास टर्फ, कोर्ट और टूर्नामेंट",
    soon_spot_areas_bhopal: "अरेरा कॉलोनी, कोलार और MP नगर एरिना जोड़े जा रहे हैं",
    soon_spot_areas_dewas: "AB रोड, सिविल लाइंस और स्टेशन रोड एरिना जोड़े जा रहे हैं",
    soon_spot_sub: "सत्यापित वेन्यू · तुरंत QR पास",
    soon_chip_1: "5v5 फ़ुटबॉल और बॉक्स क्रिकेट",
    soon_chip_2: "पिकलबॉल और पैडल कोर्ट",
    soon_chip_3: "मैराथन, रन क्लब और कप",
    soon_chip_4: "तुरंत UPI, कार्ड और QR पास",
    host_event_city_cta: "इवेंट होस्ट करें",
    no_slots_tonight: "इन फ़िल्टर के लिए आज रात कोई स्लॉट खाली नहीं है।",
    no_slots_now: "इस खेल या इलाके के लिए अभी कोई स्लॉट खाली नहीं है।",
    no_turfs_matched: "आपके फ़िल्टर से कोई टर्फ या कोर्ट मेल नहीं खाया।",
    no_events_matched: "इस श्रेणी में कोई इवेंट नहीं मिला।",
    try_empty_sub: "कल सुबह/शाम आज़माएं, समय फ़िल्टर हटाएं या बजट बढ़ाएं।",
    try_tomorrow: "कल का समय देखें",
    show_any_time: "कोई भी समय दिखाएं",
    showing_of: "दिखा रहे हैं",
    of_word: "में से",
    show_more_prefix: "और देखें",
    show_more_suffix: "",
    show_all: "सभी देखें",
    noun_turf: "टर्फ",
    noun_turfs: "टर्फ",
    noun_court: "कोर्ट",
    noun_courts: "कोर्ट",
    noun_venue: "वेन्यू",
    noun_venues: "वेन्यू",
    noun_event: "इवेंट",
    noun_events: "इवेंट्स",
    in_indore: "इंदौर में",
    date_label: "तारीख",
    time_label: "समय",
    sold_out: "बिक चुके",
    spots_left: "स्थान शेष",
    filled_label: "भरे",
    entry_pass_unit: "/ एंट्री पास",
    book_entry: "एंट्री बुक करें",
    map_next_open: "अगला खाली:",
    map_directions: "रास्ता देखें",
    map_fit_all: "सभी दिखाएं",
    map_near_me: "मेरे पास",
    map_you: "आप",
    sign_in: "साइन इन",
    logout_word: "लॉगआउट",
    role_admin: " · एडमिन",
    role_owner: " · ओनर",
    role_organizer: " · ऑर्गनाइज़र",
    signed_out_toast: "साइन आउट हो गया।",
    profile_kicker: "प्रोफ़ाइल और प्राथमिकताएं",
    guest_player: "गेस्ट खिलाड़ी",
    guest_sub: "बेझिझक ब्राउज़ करें — केवल बुकिंग के समय फोन सत्यापित करें।",
    mobile_word: "मोबाइल",
    role_word: "भूमिका",
    sign_out_switch: "साइन आउट / खाता बदलें",
    theme_word: "थीम",
    language_word: "भाषा",
    theme_dark: "डार्क",
    theme_light: "लाइट",
    partner_portals: "पार्टनर और मैनेजमेंट पोर्टल:",
    for_owners_orgs: "टर्फ मालिकों और इवेंट ऑर्गनाइज़र्स के लिए:",
    owner_dash_btn: "ओनर डैशबोर्ड",
    admin_console_btn: "एडमिन कंसोल",
    my_bookings_empty_line: "आपके बुक किए गए टर्फ पास और इवेंट टिकट यहां दिखेंगे।",
    status_awaiting_owner: "ओनर की पुष्टि बाकी",
    status_confirmed: "पक्का (Confirmed)",
    status_checked_in: "चेक-इन पूरा",
    status_cancelled: "रद्द (Cancelled)",
    paid_word: "भुगतान हुआ",
    due_at_venue: "वेन्यू पर देय",
    pay_at_venue: "वेन्यू पर भुगतान",
    refund_word: "रिफंड",
    dispute_word: "सहायता",
    rated_word: "रेटिंग",
    rate_venue: "★ वेन्यू रेट करें",
    send_to_owner: "💬 ओनर को भेजें",
    rebook_next_week: "↻ अगले हफ्ते यही स्लॉट",
    split_btn: "👥 खर्च बांटें",
    team_share: "💬 टीम शेयर",
    receipt_btn: "🧾 रसीद",
    support_btn: "सहायता",
    cancel_btn: "रद्द करें",
    completed_word: "पूर्ण",
    cancelled_word: "रद्द",
    players_word: "खिलाड़ी",
    min_word: "मिनट",
    team_word: "टीम",
    bib_id_word: "बिब/ID",
    theme_switched_dark: "डार्क थीम चालू की गई।",
    theme_switched_light: "लाइट थीम चालू की गई।",
  },
};

const AREA_COORDS_LABELS = {
  "22.7244,75.8839": "Palasia / Saket",
  "22.7533,75.8937": "Vijay Nagar",
  "22.7705,75.9150": "Nipania / MR-10",
  "22.7178,75.9082": "Scheme No. 140",
  "22.6926,75.8676": "Bhawarkua / Palda",
  "22.6718,75.8442": "Rajendra Nagar / Rau",
  "22.7185,75.8551": "Rajwada",
};

const PROFILE_STORAGE_KEY = "playpass_profile_v1";

function defaultPlayerProfile() {
  return {
    primary_sport: "Football",
    favorite_sports: ["Football"],
    skill_level: "Intermediate",
    handle: "",
    primary_sport: "Football",
    favorite_sports: ["Football"],
    skill_level: "Intermediate",
    archetype: "Playmaker",
    dominant_side: "Right",
    club_tag: "",
    home_venue_id: 0,
    match_status: "Open to Play",
    jersey_number: "",
    position: "",
    bio: "",
    home_area: "22.7244,75.8839",
    preferred_time: "evening",
    monthly_goal: 4,
    avatar_color: "emerald",
    card_skin: "classic",
    featured_badge: "",
    tshirt_size: "M",
    blood_group: "O+",
    emergency_contact: "",
    favorite_venue_ids: [],
    wa_groups: [],
    squad: [],
    editing: false,
  };
}

function getPlayerProfile() {
  const base = defaultPlayerProfile();
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") Object.assign(base, parsed);
    }
  } catch (e) {}
  if (state.user && state.user.profile && typeof state.user.profile === "object") {
    Object.assign(base, state.user.profile);
  }
  base.favorite_venue_ids = Array.isArray(base.favorite_venue_ids) ? base.favorite_venue_ids : [];
  base.wa_groups = Array.isArray(base.wa_groups) ? base.wa_groups : [];
  base.squad = Array.isArray(base.squad) ? base.squad : [];
  base.favorite_sports = Array.isArray(base.favorite_sports) && base.favorite_sports.length ? base.favorite_sports : [base.primary_sport || "Football"];
  return base;
}

function writeLocalProfile(prof) {
  try {
    const toStore = { ...prof };
    delete toStore.editing;
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(toStore));
  } catch (e) {}
}

async function savePlayerProfile(partial = {}, { toastMsg = "", rerender = true } = {}) {
  const cur = getPlayerProfile();
  const next = { ...cur, ...partial };
  writeLocalProfile(next);
  if (state.user) {
    state.user.profile = { ...next };
    if (partial.display_name) state.user.name = partial.display_name;
    try {
      const res = await api("/api/profile", { method: "POST", body: JSON.stringify(next) });
      if (res.user) {
        state.user = res.user;
        localStorage.setItem("playpass_user", JSON.stringify(res.user));
        renderAuthChip();
      }
    } catch (err) {
      showToast(err.message);
      return next;
    }
  }
  if (partial.home_area) applySavedAreaPreference(partial.home_area);
  if (rerender && state.view === "profile") renderProfileHub();
  if (toastMsg) showToast(toastMsg);
  return next;
}

function applySavedAreaPreference(homeArea) {
  const areaSel = document.getElementById("user-area-select");
  if (!areaSel || !homeArea || homeArea === "gps") return;
  const parts = String(homeArea).split(",");
  if (parts.length === 2 && !Number.isNaN(parseFloat(parts[0])) && !Number.isNaN(parseFloat(parts[1]))) {
    areaSel.value = homeArea;
    state.userCoords = { lat: parseFloat(parts[0]), lng: parseFloat(parts[1]) };
  }
}

window.toggleFavoriteVenue = async (venueId) => {
  const vid = Number(venueId);
  if (!vid) return;
  const prof = getPlayerProfile();
  const exists = prof.favorite_venue_ids.includes(vid);
  const nextIds = exists ? prof.favorite_venue_ids.filter((x) => x !== vid) : [vid, ...prof.favorite_venue_ids].slice(0, 25);
  await savePlayerProfile({ favorite_venue_ids: nextIds }, {
    toastMsg: exists ? "Removed from saved turfs." : "Saved to My Turfs in Profile!",
    rerender: false,
  });
  renderDiscover();
  if (state.bookingModal && state.bookingModal.venue?.id === vid) {
    await refreshVenueModalSlots(true);
  }
  if (state.view === "profile") renderProfileHub();
};

function getOrCreateSessionId() {
  let sid = localStorage.getItem("playpass_sid");
  if (!sid) {
    sid = "pp_" + Math.random().toString(36).slice(2, 10);
    localStorage.setItem("playpass_sid", sid);
  }
  return sid;
}

const savedAreaCoords = (() => {
  try {
    const val = localStorage.getItem("playpass_last_area");
    if (val && val.includes(",")) {
      const [lat, lng] = val.split(",").map(Number);
      if (!Number.isNaN(lat) && !Number.isNaN(lng)) return { lat, lng };
    }
  } catch (e) {}
  return { lat: 22.7244, lng: 75.8839 };
})();

const state = {
  user: JSON.parse(localStorage.getItem("playpass_user") || "null"),
  sessionToken: localStorage.getItem("playpass_token") || "",
  config: null,
  sessionId: getOrCreateSessionId(),
  lang: localStorage.getItem("playpass_lang") || "en",
  view: "discover",
  tab: "venues", // venues | events
  viewMode: "list", // list | map
  selectedMapVenueId: null,
  city: "Indore",
  sport: "All",
  venueKind: "all",
  spotlightVenueKind: "turf",
  spotlightEventIdx: 0,
  displayLimit: 9,
  eventCategory: "All",
  filterDate: "",
  filterTime: "All",
  filterPrice: "",
  filterFacilities: [],
  sortBy: "recommended",
  userCoords: savedAreaCoords,
  lastPayMethod: localStorage.getItem("playpass_last_pay") || "GPay (UPI Intent)",
  calView: null,
  calScope: null,
  calAnchorEl: null,
  q: "",
  venues: [],
  events: [],
  bookings: [],
  notifications: [],
  owner: null,
  ownerTab: "overview",
  ownerVenueFilter: "",
  ownerBoardCourtId: null,
  ownerBoardDate: "",
  organizerTab: "overview",
  admin: null,
  bookingModal: null,
  holdTimerId: null,
  eventModal: null,
};

function t(key) {
  return (I18N[state.lang] && I18N[state.lang][key]) || I18N.en[key] || key;
}

function applyLang(lang) {
  state.lang = lang === "hi" ? "hi" : "en";
  document.documentElement.lang = state.lang;
  try {
    localStorage.setItem("playpass_lang", state.lang);
  } catch (e) {}
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const k = el.getAttribute("data-i18n");
    if (k && t(k)) el.textContent = t(k);
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const k = el.getAttribute("data-i18n-placeholder");
    if (k && t(k)) el.setAttribute("placeholder", t(k));
  });
  const btn = document.getElementById("btn-lang");
  if (btn) btn.textContent = state.lang === "hi" ? "हिं" : "EN";

  renderAuthChip();
  renderDiscoverDateStrip();
  if (state.venues.length || state.events.length || state.city === "Bhopal" || state.city === "Dewas") {
    renderHeroSpotlight();
    renderDiscover();
  }
  if (state.view === "passes") renderPasses();
}

function esc(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function todayIso(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function isSlotPassedNow(dateIso, slotTime) {
  if (!dateIso || !slotTime) return false;
  const today = todayIso(0);
  if (dateIso < today) return true;
  if (dateIso > today) return false;
  const startPart = String(slotTime).split("-")[0].trim();
  const [hh, mm] = startPart.split(":").map((n) => Number(n));
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return false;
  const now = new Date();
  return hh * 60 + mm <= now.getHours() * 60 + now.getMinutes();
}

function formatDateLabel(iso) {
  const dt = new Date(`${iso}T00:00:00`);
  const loc = state.lang === "hi" ? "hi-IN" : "en-IN";
  const dayNum = String(dt.getDate()).padStart(2, "0");
  const mon = dt.toLocaleDateString(loc, { month: "short" }).toUpperCase();
  let top = dt.toLocaleDateString(loc, { weekday: "short" }).toUpperCase();
  if (iso === todayIso(0)) top = t("today");
  else if (iso === todayIso(1)) top = t("tomorrow");
  return { top, dayNum, mon, sub: `${dayNum} ${mon}` };
}

function formatHumanDate(iso) {
  if (!iso) return "";
  const dt = new Date(`${iso}T00:00:00`);
  const loc = state.lang === "hi" ? "hi-IN" : "en-IN";
  const wd = dt.toLocaleDateString(loc, { weekday: "short" });
  const day = dt.getDate();
  const mon = dt.toLocaleDateString(loc, { month: "short" });
  return `${wd}, ${day} ${mon}`;
}

function renderDiscoverDateStrip() {
  const container = document.getElementById("discover-date-strip");
  if (!container) return;
  const dates = Array.from({ length: 7 }, (_, i) => todayIso(i));
  if (state.filterDate && !dates.includes(state.filterDate)) {
    dates.push(state.filterDate);
  }
  container.innerHTML = dates
    .map((iso) => {
      const lbl = formatDateLabel(iso);
      const isToday = iso === todayIso(0);
      const active = iso === state.filterDate;
      return `
        <button type="button" class="date-card ${isToday ? "is-today" : ""} ${active ? "active" : ""}" data-date="${iso}">
          <span class="dc-day">${esc(lbl.top)}</span>
          <span class="dc-num">${esc(lbl.dayNum)}</span>
          <span class="dc-mon">${esc(lbl.mon)}</span>
        </button>
      `;
    })
    .join("");
  requestAnimationFrame(() => updateStripChevronState(container));
}

window.updateStripChevronState = (stripEl) => {
  const wrap = stripEl?.closest(".date-strip-scroller");
  if (!wrap || !stripEl) return;
  const leftBtn = wrap.querySelector('[data-strip-scroll="-1"]');
  const rightBtn = wrap.querySelector('[data-strip-scroll="1"]');
  const alreadyShowingArrows = wrap.classList.contains("is-scrollable");
  const isScrollable = alreadyShowingArrows
    ? stripEl.scrollWidth > stripEl.clientWidth + 78
    : stripEl.scrollWidth > stripEl.clientWidth + 2;
  wrap.classList.toggle("is-scrollable", isScrollable);
  stripEl.closest(".schedule-block, #modal-step-2-date")?.classList.toggle("is-scrollable", isScrollable);
  if (!isScrollable) {
    stripEl.scrollLeft = 0;
    return;
  }
  const maxScroll = Math.max(0, stripEl.scrollWidth - stripEl.clientWidth - 2);
  if (leftBtn) leftBtn.disabled = stripEl.scrollLeft <= 2;
  if (rightBtn) rightBtn.disabled = stripEl.scrollLeft >= maxScroll;
};

window.scrollDateStrip = (btn, dir) => {
  const wrap = btn?.closest(".date-strip-scroller");
  const strip = wrap?.querySelector(".date-cards-strip, .date-strip");
  if (!strip) return;
  if (strip._scrollRaf) {
    cancelAnimationFrame(strip._scrollRaf);
    strip._scrollRaf = null;
  }
  const cardEl = strip.querySelector(".date-card, .date-pill");
  const gapPx = parseFloat(getComputedStyle(strip).columnGap || getComputedStyle(strip).gap || "8") || 8;
  const step = ((cardEl?.offsetWidth || 54) + gapPx) * 2;
  const start = strip.scrollLeft;
  const maxScroll = Math.max(0, strip.scrollWidth - strip.clientWidth);
  const target = Math.max(0, Math.min(maxScroll, start + dir * step));
  const duration = 340;
  const t0 = performance.now();
  const tick = (now) => {
    const p = Math.min(1, (now - t0) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    strip.scrollLeft = start + (target - start) * eased;
    if (p < 1) {
      strip._scrollRaf = requestAnimationFrame(tick);
    } else {
      strip._scrollRaf = null;
      updateStripChevronState(strip);
    }
  };
  strip._scrollRaf = requestAnimationFrame(tick);
};

window.toggleVerifiedTooltip = (btn, event) => {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }
  const wrap = btn?.closest(".verified-badge-wrap");
  if (!wrap) return;
  const wasOpen = wrap.classList.contains("is-open");
  document.querySelectorAll(".verified-badge-wrap.is-open").forEach((el) => {
    el.classList.remove("is-open");
    el.querySelector("button")?.setAttribute("aria-expanded", "false");
  });
  if (!wasOpen) {
    wrap.classList.add("is-open");
    btn.setAttribute("aria-expanded", "true");
  }
};

function computeRefundDeadline(dateIso, slotTime) {
  if (!dateIso || !slotTime) {
    return {
      isPastCutoff: false,
      summary: "100% free refund up to 4 hours before kickoff (plus 100% free rain reschedule).",
    };
  }
  const [hh, mm] = String(slotTime).split(":").map(Number);
  const startDt = new Date(`${dateIso}T${String(hh || 0).padStart(2, "0")}:${String(mm || 0).padStart(2, "0")}:00`);
  const cutoffDt = new Date(startDt.getTime() - 4 * 60 * 60 * 1000);
  const loc = state.lang === "hi" ? "hi-IN" : "en-IN";
  const timeStr = cutoffDt.toLocaleTimeString(loc, { hour: "numeric", minute: "2-digit", hour12: true });
  const dateStr = cutoffDt.toLocaleDateString(loc, { day: "numeric", month: "short" });
  const isPastCutoff = cutoffDt.getTime() <= Date.now();
  if (isPastCutoff) {
    return {
      isPastCutoff: true,
      summary: `Booked within 4 hrs of start · 50% refund on cancellation (${dateStr}, ${timeStr} 100% cutoff passed) · 100% free rain reschedule.`,
    };
  }
  return {
    isPastCutoff: false,
    summary: `100% full refund until ${dateStr}, ${timeStr} (4 hrs before slot). 50% refund after cutoff · 100% free reschedule in rain.`,
  };
}

function showToast(msg, type = "") {
  const el = document.getElementById("toast");
  if (!el) return;
  const inferred = type || (/^(failed|error|unable|invalid|could not|too many)/i.test(String(msg || "")) ? "error" : "");
  el.classList.remove("hidden", "is-error", "is-success");
  if (inferred === "error") el.classList.add("is-error");
  else if (inferred === "success") el.classList.add("is-success");
  el.textContent = msg;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.add("hidden"), 3600);
}

function getGuestSavedTokens() {
  try {
    return JSON.parse(localStorage.getItem("playpass_guest_tokens") || "[]");
  } catch (e) {
    return [];
  }
}

async function api(url, options = {}) {
  let res;
  const hdrs = { "Content-Type": "application/json" };
  if (state.sessionToken) hdrs["X-Session-Token"] = state.sessionToken;
  const gTokens = getGuestSavedTokens();
  if (gTokens.length) hdrs["X-Guest-Tokens"] = gTokens.join(",");
  try {
    res = await fetch(url, {
      credentials: "same-origin",
      ...options,
      headers: { ...hdrs, ...(options.headers || {}) },
    });
  } catch (netErr) {
    throw new Error("Connection issue — please check your internet and tap Retry.");
  }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Something went wrong. Please retry.");
  return data;
}

function loadRazorpaySdk() {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve, reject) => {
    const sc = document.createElement("script");
    sc.src = "https://checkout.razorpay.com/v1/checkout.js";
    sc.onload = () => resolve(true);
    sc.onerror = () => reject(new Error("Could not load Razorpay Checkout SDK. Check network."));
    document.head.appendChild(sc);
  });
}

function isPilotMode() {
  return Boolean(state.config?.is_pilot);
}

function getConvenienceFee() {
  return isPilotMode() ? 0 : Number(state.config?.convenience_fee_inr ?? 0);
}

function buildUpiDeepLink({ upiId, payeeName, amount, note }) {
  const pa = encodeURIComponent((upiId || "").trim());
  const pn = encodeURIComponent((payeeName || "PlayPass Turf").trim());
  const tn = encodeURIComponent((note || "Turf Booking").trim());
  const am = Number(amount || 0).toFixed(0);
  return `upi://pay?pa=${pa}&pn=${pn}&am=${am}&cu=INR&tn=${tn}`;
}

function buildOwnerWhatsAppUrl(b) {
  const rawPhone = b.kind === "event" ? b.organizer_phone || b.owner_phone : b.owner_phone;
  const digits = String(rawPhone || "").replace(/\D/g, "").slice(-10);
  const target = digits.length === 10 ? `91${digits}` : "";
  const title = b.kind === "event" ? b.event_title : `${b.venue_name} (${b.court_name || "Pitch"})`;
  const payNote = b.amount_due_at_venue > 0
    ? `Pay at venue: ₹${b.amount_due_at_venue}${b.total_amount > 0 ? ` (Paid online ₹${b.total_amount})` : ""}`
    : `Paid via ${b.payment_method}: ₹${b.total_amount} (Ref: ${b.payment_ref})`;
  const bibLine = b.bib_number ? `\n🏷️ Bib / Entry ID: ${b.bib_number}${b.category_name ? ` (${b.category_name})` : ""}` : "";
  const msg = `Hi ${b.owner_name || "Team"},\nNew PlayPass ${b.kind === "event" ? "event entry" : "booking"}:\n🏟️ ${title}\n📅 ${formatHumanDate(b.booking_date)} · ⏰ ${b.slot_time}${bibLine}\n👤 ${b.customer_name}${b.customer_phone ? ` (${b.customer_phone})` : ""}\n🎟️ Code: ${b.booking_code}\n💰 ${payNote}\nPlease confirm!`;
  return `https://wa.me/${target}?text=${encodeURIComponent(msg)}`;
}

function buildPlayerPassWhatsAppUrl(b) {
  const digits = String(b.customer_phone || "").replace(/\D/g, "").slice(-10);
  if (digits.length !== 10) return "";
  const title = b.kind === "event" ? b.event_title : `${b.venue_name} (${b.court_name || "Pitch"})`;
  const msg = `✓ Booking Confirmed on PlayPass!\n🏟️ ${title}\n📅 ${formatHumanDate(b.booking_date)} · ⏰ ${b.slot_time}\n🎟️ Pass Code: ${b.booking_code}\nShow this message/QR at entry. See you on the turf!`;
  return `https://wa.me/91${digits}?text=${encodeURIComponent(msg)}`;
}

window.copyUpiId = (upiId) => {
  if (navigator.clipboard) navigator.clipboard.writeText(upiId).catch(() => {});
  showToast(`Copied UPI ID: ${upiId}`);
};

async function runPaymentCheckout({ amountInr, title, customerName, customerPhone, bookingPayload }) {
  const orderRes = await api("/api/payments/create-order", {
    method: "POST",
    body: JSON.stringify({
      amount_inr: amountInr,
      receipt: `pp_${Date.now()}`,
      notes: { title, phone: customerPhone },
      booking: bookingPayload,
    }),
  });

  if (!orderRes.live) {
    return api("/api/bookings", { method: "POST", body: JSON.stringify(bookingPayload) });
  }

  await loadRazorpaySdk();
  return new Promise((resolve, reject) => {
    const rzp = new window.Razorpay({
      key: orderRes.key_id,
      amount: orderRes.amount,
      currency: orderRes.currency || "INR",
      name: "PlayPass",
      description: title,
      order_id: orderRes.order_id,
      prefill: { name: customerName, contact: customerPhone ? `+91${customerPhone}` : "" },
      theme: { color: "#059669" },
      handler: async (response) => {
        try {
          const verified = await api("/api/payments/verify", {
            method: "POST",
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              booking: bookingPayload,
            }),
          });
          resolve(verified);
        } catch (err) {
          reject(err);
        }
      },
      modal: {
        ondismiss: () => reject(new Error("Payment popup closed before completion. Your slot hold is still active.")),
      },
    });
    rzp.on("payment.failed", (resp) => {
      reject(new Error(resp.error?.description || "Payment failed at bank/UPI. Please retry."));
    });
    rzp.open();
  });
}

/* Pure-JS ISO/IEC 18004 QR Code (Version 1-M, 21x21 + 2-module quiet zone -> 25x25 viewBox) */
const QR_GF_EXP = new Uint8Array(512);
const QR_GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    QR_GF_EXP[i] = x;
    QR_GF_LOG[x] = i;
    x <<= 1;
    if (x & 256) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) QR_GF_EXP[i] = QR_GF_EXP[i - 255];
})();

function qrGfMul(a, b) {
  return a && b ? QR_GF_EXP[QR_GF_LOG[a] + QR_GF_LOG[b]] : 0;
}

function qrRsEcc(data, eccLen) {
  let gen = [1];
  for (let i = 0; i < eccLen; i++) {
    const next = new Array(gen.length + 1).fill(0);
    for (let j = 0; j < gen.length; j++) {
      next[j] ^= gen[j];
      next[j + 1] ^= qrGfMul(gen[j], QR_GF_EXP[i]);
    }
    gen = next;
  }
  const res = new Uint8Array(eccLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ res[0];
    res.copyWithin(0, 1);
    res[eccLen - 1] = 0;
    for (let j = 0; j < eccLen; j++) {
      res[j] ^= qrGfMul(gen[j + 1], factor);
    }
  }
  return res;
}

function qrPenaltyScore(g) {
  const n = g.length;
  let score = 0;
  let dark = 0;
  for (let r = 0; r < n; r++) {
    let rowRun = 1;
    let colRun = 1;
    for (let c = 0; c < n; c++) {
      if (g[r][c]) dark++;
      if (c > 0) {
        if (g[r][c] === g[r][c - 1]) rowRun++;
        else {
          if (rowRun >= 5) score += 3 + (rowRun - 5);
          rowRun = 1;
        }
        if (g[c][r] === g[c - 1][r]) colRun++;
        else {
          if (colRun >= 5) score += 3 + (colRun - 5);
          colRun = 1;
        }
      }
      if (r > 0 && c > 0) {
        const v = g[r][c];
        if (v === g[r - 1][c] && v === g[r][c - 1] && v === g[r - 1][c - 1]) score += 3;
      }
    }
    if (rowRun >= 5) score += 3 + (rowRun - 5);
    if (colRun >= 5) score += 3 + (colRun - 5);
  }
  for (let r = 0; r < n; r++) {
    for (let c = 0; c <= n - 11; c++) {
      const mRow =
        (g[r][c] && !g[r][c + 1] && g[r][c + 2] && g[r][c + 3] && g[r][c + 4] && !g[r][c + 5] && g[r][c + 6] && !g[r][c + 7] && !g[r][c + 8] && !g[r][c + 9] && !g[r][c + 10]) ||
        (!g[r][c] && !g[r][c + 1] && !g[r][c + 2] && !g[r][c + 3] && g[r][c + 4] && !g[r][c + 5] && g[r][c + 6] && g[r][c + 7] && g[r][c + 8] && !g[r][c + 9] && g[r][c + 10]);
      if (mRow) score += 40;
      const mCol =
        (g[c][r] && !g[c + 1][r] && g[c + 2][r] && g[c + 3][r] && g[c + 4][r] && !g[c + 5][r] && g[c + 6][r] && !g[c + 7][r] && !g[c + 8][r] && !g[c + 9][r] && !g[c + 10][r]) ||
        (!g[c][r] && !g[c + 1][r] && !g[c + 2][r] && !g[c + 3][r] && g[c + 4][r] && !g[c + 5][r] && g[c + 6][r] && g[c + 7][r] && g[c + 8][r] && !g[c + 9][r] && g[c + 10][r]);
      if (mCol) score += 40;
    }
  }
  const pct = (dark * 100) / (n * n);
  score += Math.floor(Math.abs(pct - 50) / 5) * 10;
  return score;
}

function encodeQrMatrix(text) {
  const n = 21;
  const raw = [];
  const str = String(text || "PLAYPASS");
  for (let i = 0; i < str.length && raw.length < 14; i++) {
    raw.push(str.charCodeAt(i) & 0xff);
  }
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(raw.length, 8);
  for (const b of raw) pushBits(b, 8);
  for (let i = 0; i < 4 && bits.length < 128; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  const data = new Uint8Array(16);
  for (let i = 0; i < bits.length / 8; i++) {
    let v = 0;
    for (let b = 0; b < 8; b++) v = (v << 1) | bits[i * 8 + b];
    data[i] = v;
  }
  for (let i = bits.length / 8, padIdx = 0; i < 16; i++, padIdx++) {
    data[i] = padIdx % 2 === 0 ? 0xec : 0x11;
  }
  const ecc = qrRsEcc(data, 10);
  const codewords = new Uint8Array(26);
  codewords.set(data, 0);
  codewords.set(ecc, 16);

  const base = Array.from({ length: n }, () => new Uint8Array(n));
  const isFunc = Array.from({ length: n }, () => new Uint8Array(n));

  const placeFinder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr;
        const c = c0 + dc;
        if (r < 0 || r >= n || c < 0 || c >= n) continue;
        isFunc[r][c] = 1;
        const inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        base[r][c] =
          inBox && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4))
            ? 1
            : 0;
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, n - 7);
  placeFinder(n - 7, 0);

  for (let i = 8; i < n - 8; i++) {
    isFunc[6][i] = 1;
    base[6][i] = i % 2 === 0 ? 1 : 0;
    isFunc[i][6] = 1;
    base[i][6] = i % 2 === 0 ? 1 : 0;
  }
  isFunc[13][8] = 1;
  base[13][8] = 1;

  for (let i = 0; i <= 5; i++) { isFunc[8][i] = 1; isFunc[i][8] = 1; }
  isFunc[8][7] = 1; isFunc[8][8] = 1; isFunc[7][8] = 1;
  for (let r = n - 7; r < n; r++) isFunc[r][8] = 1;
  for (let c = n - 8; c < n; c++) isFunc[8][c] = 1;

  let bitIdx = 0;
  let upward = true;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right--;
    for (let step = 0; step < n; step++) {
      const r = upward ? n - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = right - dx;
        if (!isFunc[r][c]) {
          base[r][c] = (codewords[bitIdx >> 3] >>> (7 - (bitIdx & 7))) & 1;
          bitIdx++;
        }
      }
    }
    upward = !upward;
  }

  const FORMAT_M = [0x5412, 0x5125, 0x5e7c, 0x5b4b, 0x45f9, 0x40ce, 0x4f97, 0x4aa0];
  const maskFns = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (_, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ];

  let bestGrid = null;
  let bestScore = Infinity;
  for (let m = 0; m < 8; m++) {
    const g = base.map((row, r) =>
      row.map((val, c) => (!isFunc[r][c] && maskFns[m](r, c) ? val ^ 1 : val))
    );
    const fmt = FORMAT_M[m];
    const setFmt = (b, r, c) => { g[r][c] = (fmt >>> b) & 1; };
    for (let b = 14; b >= 9; b--) setFmt(b, 8, 14 - b);
    setFmt(8, 8, 7);
    setFmt(7, 8, 8);
    setFmt(6, 7, 8);
    for (let b = 5; b >= 0; b--) setFmt(b, b, 8);
    for (let b = 14; b >= 8; b--) setFmt(b, 6 + b, 8);
    for (let b = 7; b >= 0; b--) setFmt(b, 8, 20 - b);
    const s = qrPenaltyScore(g);
    if (s < bestScore) {
      bestScore = s;
      bestGrid = g;
    }
  }
  return bestGrid;
}

function renderQrSvg(code, size = 100) {
  const grid = encodeQrMatrix(code);
  const n = grid.length;
  const q = 2;
  const vb = n + q * 2;
  let d = "";
  for (let r = 0; r < n; r++) {
    let c = 0;
    while (c < n) {
      if (grid[r][c]) {
        let end = c + 1;
        while (end < n && grid[r][end]) end++;
        const len = end - c;
        d += `M${c + q} ${r + q}h${len}v1h-${len}z`;
        c = end;
      } else {
        c++;
      }
    }
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${vb} ${vb}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="QR Code for ${esc(code)}"><rect width="${vb}" height="${vb}" fill="#ffffff"/><path d="${d}" fill="#090d16"/></svg>`;
}

/* AUTH & ROLE UI */
function canAccessOwner() {
  return Boolean(state.user?.can_owner || state.user?.role === "owner" || state.user?.role === "admin");
}

function canAccessOrganizer() {
  return Boolean(state.user?.can_organizer || state.user?.role === "organizer" || state.user?.role === "admin");
}

function canAccessAdmin() {
  return state.user?.role === "admin";
}

function syncPortalGates() {
  const ownOk = canAccessOwner();
  document.getElementById("owner-auth-gate")?.classList.toggle("hidden", ownOk);
  document.getElementById("owner-workspace")?.classList.toggle("hidden", !ownOk);

  const orgOk = canAccessOrganizer();
  document.getElementById("organizer-auth-gate")?.classList.toggle("hidden", orgOk);
  document.getElementById("organizer-workspace")?.classList.toggle("hidden", !orgOk);

  const admOk = canAccessAdmin();
  document.getElementById("admin-auth-gate")?.classList.toggle("hidden", admOk);
  document.getElementById("admin-workspace")?.classList.toggle("hidden", !admOk);
}

function renderRoleNavigation() {
  syncPortalGates();
  // Keep consumer navigation strictly focused on Explore, Events, My Bookings, List Your Venue, Profile.
  const isPortal = state.view === "owner" || state.view === "organizer" || state.view === "admin";
  document.querySelector(".main-nav")?.classList.toggle("hidden", isPortal);
  document.querySelector(".mobile-nav")?.classList.toggle("hidden", isPortal);
}

function renderAuthChip() {
  const btn = document.getElementById("btn-auth");
  if (!btn) return;
  if (state.user) {
    const roleTag =
      state.user.role === "admin"
        ? t("role_admin")
        : state.user.role === "owner"
        ? t("role_owner")
        : state.user.role === "organizer"
        ? t("role_organizer")
        : "";
    btn.textContent = `${state.user.name.split(" ")[0]}${roleTag} (${t("logout_word")})`;
  } else {
    btn.textContent = t("sign_in");
  }
  renderRoleNavigation();
}

window.openAuthModal = (portalMode = "player") => {
  if (state.user && portalMode === "player") {
    localStorage.removeItem("playpass_user");
    localStorage.removeItem("playpass_token");
    state.user = null;
    state.sessionToken = "";
    api("/api/auth/logout", { method: "POST", body: "{}" }).catch(() => {});
    renderAuthChip();
    showToast("Signed out.");
    loadAllData();
    return;
  }
  const isOwnerPortal = portalMode === "owner";
  const isOrgPortal = portalMode === "organizer";
  const isAdminPortal = portalMode === "admin";
  const isStaff = isOwnerPortal || isOrgPortal || isAdminPortal;
  const kicker = isAdminPortal
    ? "ADMIN ACCESS"
    : isOrgPortal
    ? "EVENT ORGANIZER STUDIO"
    : isOwnerPortal
    ? "TURF PARTNER PORTAL"
    : "PLAYER ACCOUNT";
  const heading = isAdminPortal
    ? "Sign in as PlayPass Admin"
    : isOrgPortal
    ? "Event Organizer Sign In"
    : isOwnerPortal
    ? "Turf Owner Sign In"
    : "Sign in with Phone";
  const desc = isOrgPortal
    ? "Enter your event organizer mobile number to launch marathons or cups, check in Bib/QR passes, and publish scores."
    : isOwnerPortal
    ? "Enter your registered turf mobile number to manage live slot calendars, walk-ins, and UPI confirmations."
    : "Unlock 1-tap booking confirmations, split cost tracking, and booking reviews.";

  showModal(`
    <div class="modal-content" style="padding-top:26px">
      <div class="section-kicker">${kicker}</div>
      <h2 style="margin:0 0 6px">${heading}</h2>
      <p class="muted sm" style="margin:0 0 14px">${desc}</p>

      <div id="otp-step-1" class="split-box">
        <label>10-Digit Mobile Number
          <input type="tel" id="auth-phone" placeholder="${isOrgPortal ? "9826088400 (Organizer Number)" : isOwnerPortal ? "9826055101 (Venue Owner Number)" : "9826011223"}" maxlength="10" />
        </label>
        <div style="display:flex;gap:10px;margin-top:12px;flex-wrap:wrap">
          <button type="button" class="btn btn-primary" onclick="sendOtp('${portalMode}')">Continue</button>
          ${!isStaff && state.config?.google_signin_enabled ? `<button type="button" class="btn btn-outline" onclick="googleSignIn()">Continue with Google</button>` : ""}
        </div>
      </div>

      <div id="otp-step-2" class="split-box hidden">
        <div id="otp-demo-banner" class="policy-box" style="margin:0 0 10px"></div>
        <div class="form-row">
          <label><span id="auth-code-label">Enter 6-Digit Code</span> <input type="text" id="auth-otp" placeholder="123456" maxlength="64" /></label>
          <label>Your Name <input type="text" id="auth-name" placeholder="Full name" /></label>
        </div>
        <button type="button" class="btn btn-primary" style="margin-top:12px" onclick="verifyOtp('${portalMode}')">Verify &amp; Enter</button>
      </div>
    </div>
  `);
};

window.openPartnerLoginModal = (portalMode = "owner") => {
  if (
    state.user &&
    ((portalMode === "owner" && canAccessOwner()) ||
      (portalMode === "organizer" && canAccessOrganizer()) ||
      (portalMode === "admin" && canAccessAdmin()))
  ) {
    switchView(portalMode);
    return;
  }
  window.openAuthModal(portalMode);
};

window.openListTurfModal = () => {
  showModal(`
    <div class="modal-content" style="padding-top:26px">
      <div class="section-kicker">PARTNER WITH PLAYPASS</div>
      <h2 style="margin:0 0 6px">List Your Turf or Court</h2>
      <p class="muted sm" style="margin:0 0 14px">Get a live 30-min slot calendar, walk-in counter sync, online UPI/card bookings via Razorpay, and guaranteed 90% weekly payouts (₹0 setup fee).</p>
      <form id="public-list-turf-form" class="split-box" onsubmit="submitPublicListTurf(event)">
        <div class="form-row">
          <label>Turf Name <input type="text" name="name" placeholder="Apex Turf Vijay Nagar" required /></label>
          <label>Sport
            <select name="sport">
              <option>Football</option>
              <option>Cricket</option>
              <option>Pickleball</option>
              <option>Padel</option>
            </select>
          </label>
        </div>
        <div class="form-row">
          <label>City
            <select name="city">
              <option value="Indore">Indore (Live)</option>
              <option value="Bhopal">Bhopal (Onboarding)</option>
              <option value="Dewas">Dewas (Onboarding)</option>
            </select>
          </label>
          <label>Area / Locality <input type="text" name="area" placeholder="Vijay Nagar" required /></label>
        </div>
        <div class="form-row">
          <label>Off-Peak Rate / Hr (₹) <input type="number" name="price_per_hour" value="1000" min="100" required /></label>
          <label>Peak Rate / Hr (₹) <input type="number" name="peak_price_per_hour" value="1300" min="100" required /></label>
        </div>
        <div class="form-row">
          <label>Owner Name <input type="text" name="owner_name" placeholder="Rajesh Sharma" required /></label>
          <label>Owner WhatsApp Phone <input type="tel" name="owner_phone" placeholder="98260XXXXX" required /></label>
        </div>
        <label>Payout UPI ID (for Weekly Settlements)
          <input type="text" name="owner_upi_id" placeholder="turfname@okaxis" />
        </label>
        <button type="submit" class="btn btn-primary" style="margin-top:6px">Submit Turf for Onboarding →</button>
      </form>
    </div>
  `);
};

window.submitPublicListTurf = async (e) => {
  e.preventDefault();
  const payload = Object.fromEntries(new FormData(e.target).entries());
  try {
    await api("/api/owner/venues", { method: "POST", body: JSON.stringify(payload) });
    closeModal();
    showToast("Turf submitted! Once approved, sign in with your owner phone to manage slots.");
  } catch (err) {
    showToast(err.message);
  }
};

window.sendOtp = async (portalMode = "player") => {
  const phone = document.getElementById("auth-phone")?.value.trim();
  try {
    const res = await api("/api/auth/send-otp", { method: "POST", body: JSON.stringify({ phone }) });
    document.getElementById("otp-step-1").classList.add("hidden");
    document.getElementById("otp-step-2").classList.remove("hidden");
    const codeInput = document.getElementById("auth-otp");
    const codeLabel = document.getElementById("auth-code-label");
    if (res.requires_passcode) {
      const isAdm = res.role_hint === "admin";
      const isOrg = res.role_hint === "organizer";
      document.getElementById("otp-demo-banner").textContent = isAdm
        ? `Admin account recognized for +91 ${res.phone}. Enter your Admin Passcode.`
        : isOrg
        ? `Event Organizer recognized for +91 ${res.phone}. Enter your 6-digit Organizer PIN.`
        : `Turf Owner account recognized for +91 ${res.phone}. Enter your 6-digit Owner PIN.`;
      if (codeLabel) codeLabel.textContent = isAdm ? "Admin Passcode" : isOrg ? "6-Digit Organizer PIN" : "6-Digit Owner PIN";
      if (codeInput) {
        codeInput.type = "password";
        codeInput.placeholder = isAdm ? "Enter Admin Passcode" : "6-digit PIN";
        codeInput.value = "";
      }
    } else {
      document.getElementById("otp-demo-banner").textContent = res.live_sms
        ? `SMS OTP sent to +91 ${res.phone} (${res.delivery_note}). Enter the 6-digit code.`
        : `Quick Verify active for +91 ${res.phone} — code ${res.demo_otp || ""} pre-filled (Zero-SMS Pilot).`;
      if (codeLabel) codeLabel.textContent = "Enter 6-Digit Code";
      if (codeInput) {
        codeInput.type = "text";
        codeInput.placeholder = "123456";
        codeInput.value = res.demo_otp || "";
      }
    }
    if (res.existing_name) document.getElementById("auth-name").value = res.existing_name;
    loadNotifications();
  } catch (err) {
    showToast(err.message);
  }
};

window.verifyOtp = async (portalMode = "player") => {
  const phone = document.getElementById("auth-phone")?.value.trim();
  const code = document.getElementById("auth-otp")?.value.trim();
  const name = document.getElementById("auth-name")?.value.trim();
  try {
    const res = await api("/api/auth/verify-otp", {
      method: "POST",
      body: JSON.stringify({ phone, code, passcode: code, name }),
    });
    state.user = res.user;
    state.sessionToken = res.session_token || "";
    localStorage.setItem("playpass_user", JSON.stringify(res.user));
    if (state.sessionToken) localStorage.setItem("playpass_token", state.sessionToken);
    renderAuthChip();
    closeModal();
    if (portalMode === "organizer" && canAccessOrganizer()) {
      showToast(`Welcome, ${res.user.name} (Organizer Studio)`);
      switchView("organizer");
    } else if (res.user.role === "owner" || (portalMode === "owner" && canAccessOwner())) {
      showToast(`Welcome, ${res.user.name} (Turf Owner Portal)`);
      switchView("owner");
    } else if (res.user.role === "organizer") {
      showToast(`Welcome, ${res.user.name} (Organizer Studio)`);
      switchView("organizer");
    } else if (res.user.role === "admin") {
      showToast(`Welcome, ${res.user.name} (Admin, Owner & Organizer Portals unlocked)`);
      if (portalMode === "admin") switchView("admin");
    } else if (portalMode === "owner" || portalMode === "organizer" || portalMode === "admin") {
      showToast("This mobile number is not registered as a verified Partner yet. Signed in as Player.");
    } else {
      showToast(`Welcome, ${res.user.name}!`);
    }
    loadAllData();
  } catch (err) {
    showToast(err.message);
  }
};

window.googleSignIn = async () => {
  try {
    const res = await api("/api/auth/google", { method: "POST", body: JSON.stringify({ name: "Aarav Verma", phone: "9826099001" }) });
    state.user = res.user;
    state.sessionToken = res.session_token || "";
    localStorage.setItem("playpass_user", JSON.stringify(res.user));
    if (state.sessionToken) localStorage.setItem("playpass_token", state.sessionToken);
    renderAuthChip();
    closeModal();
    showToast(`Signed in via Google as ${res.user.name}`);
    loadAllData();
  } catch (err) {
    showToast(err.message);
  }
};

/* NOTIFICATIONS */
async function loadNotifications() {
  const res = await api("/api/notifications?role=all");
  state.notifications = res.notifications;
  document.getElementById("notifs-count").textContent = state.notifications.length;
}

window.openNotificationsModal = async () => {
  await loadNotifications();
  const rows = state.notifications.length
    ? state.notifications
        .map(
          (n) => {
            const isRainOrCancel = /rain|cancel|weather|resched/i.test(`${n.title} ${n.message}`);
            return `
          <div class="notif-item">
            <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:3px;width:100%">
              <strong>${esc(n.title)}</strong>
              <span class="mini-chip">${esc(n.channel)} · ${esc(n.recipient_role.toUpperCase())}</span>
            </div>
            <div class="muted sm" style="width:100%">${esc(n.message)}</div>
            ${isRainOrCancel ? `<button type="button" class="btn btn-outline" style="margin-top:8px;padding:6px 12px;font-size:0.76rem" onclick="closeModal(); switchView('discover'); showToast('Pick a new dry slot on Discover!');">↻ Reschedule in 1 Tap</button>` : ""}
          </div>`;
          }
        )
        .join("")
    : `<p class="muted sm">No notifications yet.</p>`;

  showModal(`
    <div class="modal-content" style="padding-top:26px">
      <div class="section-kicker">CONFIRMATIONS &amp; REMINDERS</div>
      <h2 style="margin:0 0 6px">SMS, WhatsApp &amp; Smart Alerts</h2>
      <p class="muted sm" style="margin:0 0 12px">Booking confirmations, 2-hour game reminders, post-match reviews &amp; rain reschedules — zero spam.</p>
      <div class="notifs-feed" style="max-height:420px;overflow-y:auto">${rows}</div>
    </div>
  `);
};

function renderSkeletonCards() {
  const grid = document.getElementById("discover-grid");
  if (!grid || state.venues.length) return;
  const empty = document.getElementById("discover-empty");
  if (empty) {
    empty.className = "empty-state hidden";
  }
  grid.innerHTML = Array.from({ length: 3 }, () => `
    <article class="card skeleton-card" aria-hidden="true">
      <div class="skeleton-box" style="height:212px;border-radius:0"></div>
      <div class="card-body card-body-clean">
        <div class="skeleton-box" style="height:14px;width:58%"></div>
        <div class="skeleton-box" style="height:26px;width:48%;border-radius:999px"></div>
        <div class="card-footer" style="padding-top:12px">
          <div class="skeleton-box" style="height:22px;width:36%"></div>
          <div class="skeleton-box" style="height:40px;width:38%;border-radius:12px"></div>
        </div>
      </div>
    </article>
  `).join("");
}

/* DATA LOADING */
async function loadAllData() {
  renderSkeletonCards();
  const grid = document.getElementById("discover-grid");
  if (grid && state.venues.length) grid.classList.add("is-loading");
  const qs = new URLSearchParams();
  if (state.city !== "All") qs.set("city", state.city);
  if (state.sport !== "All") qs.set("sport", state.sport);
  if (state.q.trim()) qs.set("q", state.q.trim());
  if (state.filterDate) qs.set("date", state.filterDate);
  if (state.filterTime !== "All") qs.set("time_bucket", state.filterTime);
  if (state.filterPrice) qs.set("max_price", state.filterPrice);
  if (state.filterFacilities.length) qs.set("facility", state.filterFacilities.join(","));
  qs.set("sort", state.sortBy);
  qs.set("lat", state.userCoords.lat);
  qs.set("lng", state.userCoords.lng);

  const bQs = state.user ? `?user_id=${state.user.id}` : "";

  try {
    const [vRes, eRes, bRes, nRes] = await Promise.all([
      api(`/api/venues?${qs}`),
      api(`/api/events?${qs}`),
      api(`/api/bookings${bQs}`),
      api("/api/notifications?role=all"),
    ]);

    state.venues = vRes.venues;
    state.events = eRes.events;
    state.bookings = bRes.bookings;
    state.notifications = nRes.notifications;

    if (grid) grid.classList.remove("is-loading");
    updateCounts();
    renderHeroSpotlight();
    renderDiscover();
    if (state.view === "passes") renderPasses();
    if (state.view === "profile") renderProfileHub();
    if (state.view === "owner" && canAccessOwner()) loadOwnerOverview();
    if (state.view === "organizer" && canAccessOrganizer()) loadOrganizerOverview();
    if (state.view === "admin" && canAccessAdmin()) loadAdminOverview();
  } catch (err) {
    const empty = document.getElementById("discover-empty");
    if (grid) {
      grid.classList.remove("is-loading");
      grid.innerHTML = "";
    }
    if (empty) {
      empty.className = "error-state";
      empty.innerHTML = `
        <div class="state-ico" aria-hidden="true">
          <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
        </div>
        <h3>Couldn't load live slots</h3>
        <p>${esc(err.message)} Your existing bookings are safe.</p>
        <button type="button" class="btn btn-primary" style="margin-top:6px" onclick="loadAllData()">↻ Retry Connection</button>
      `;
    }
    showToast(err.message, "error");
  }
}

function getGuestSavedCodes() {
  try {
    return JSON.parse(localStorage.getItem("playpass_guest_codes") || "[]");
  } catch (e) {
    return [];
  }
}

function rememberGuestBookingCode(code, guestToken) {
  if (!code) return;
  const list = getGuestSavedCodes();
  if (!list.includes(code)) {
    list.unshift(code);
    try {
      localStorage.setItem("playpass_guest_codes", JSON.stringify(list.slice(0, 20)));
    } catch (e) {}
  }
  if (guestToken) {
    const tList = getGuestSavedTokens();
    if (!tList.includes(guestToken)) {
      tList.unshift(guestToken);
      try {
        localStorage.setItem("playpass_guest_tokens", JSON.stringify(tList.slice(0, 20)));
      } catch (e) {}
    }
  }
}

function getVisibleMyBookings() {
  if (state.user) return state.bookings;
  const guestCodes = new Set(getGuestSavedCodes());
  return state.bookings.filter((b) => guestCodes.has(b.booking_code));
}

function updateCounts() {
  const vCount = state.venues.length;
  const eCount = state.events.length;
  const svHero = document.getElementById("stat-venues");
  const seHero = document.getElementById("stat-events");
  if (svHero) svHero.textContent = vCount;
  if (seHero) seHero.textContent = eCount;
  const nv = document.getElementById("nav-venues-count");
  const ne = document.getElementById("nav-events-count");
  const sv = document.getElementById("subtab-venues-count");
  const se = document.getElementById("subtab-events-count");
  if (nv) nv.textContent = vCount;
  if (ne) ne.textContent = eCount;
  if (sv) sv.textContent = vCount;
  if (se) se.textContent = eCount;
  const activeBookingsCount = getVisibleMyBookings().filter((b) => b.status !== "cancelled").length;
  document.getElementById("passes-count").textContent = activeBookingsCount;
  const mobPassesEl = document.getElementById("mob-passes-count");
  if (mobPassesEl) {
    mobPassesEl.textContent = String(activeBookingsCount);
    mobPassesEl.classList.toggle("hidden", activeBookingsCount === 0);
  }
  document.getElementById("notifs-count").textContent = state.notifications.length;
}

window.setSpotlightVenueKind = (kind) => {
  state.spotlightVenueKind = kind === "court" ? "court" : "turf";
  renderHeroSpotlight();
};

window.cycleSpotlightEvent = (delta) => {
  if (!state.events.length) return;
  const len = state.events.length;
  state.spotlightEventIdx = (((state.spotlightEventIdx || 0) + delta) % len + len) % len;
  renderHeroSpotlight();
};

function renderHeroSpotlight() {
  const el = document.getElementById("hero-spotlight");
  if (!el) return;

  if (state.city === "Bhopal" || state.city === "Dewas") {
    const isBhopal = state.city === "Bhopal";
    const imgUrl = isBhopal ? "/static/images/football-turf-2.jpg" : "/static/images/cricket-turf-2.jpg";
    const titleKey = isBhopal ? "soon_spot_title_bhopal" : "soon_spot_title_dewas";
    const areaKey = isBhopal ? "soon_spot_areas_bhopal" : "soon_spot_areas_dewas";
    el.innerHTML = `
      <div class="spotlight-card spotlight-event-card" onclick="openListTurfModal()" style="cursor:pointer">
        <img src="${imgUrl}" alt="${esc(t(titleKey))}" />
        <div class="spotlight-scrim">
          <div class="spotlight-top">
            <span class="spotlight-badge">${esc(t("coming_soon_word"))} · ${esc(state.city.toUpperCase())}</span>
            <span class="rating-pill">Indore Live</span>
          </div>
          <div class="spotlight-bottom">
            <h3>${esc(t(titleKey))}</h3>
            <div class="spotlight-meta">${esc(t(areaKey))}</div>
            <div class="spotlight-actions">
              <div><span class="spotlight-sub" style="font-weight:600">${esc(t("soon_spot_sub"))}</span></div>
              <button type="button" class="btn btn-primary" onclick="event.stopPropagation();openListTurfModal()">+ ${esc(t("own_turf_cta"))}</button>
            </div>
          </div>
        </div>
      </div>
    `;
    return;
  }

  if (state.tab === "events") {
    if (!state.events.length) {
      el.innerHTML = "";
      return;
    }
    const idx = ((state.spotlightEventIdx || 0) % state.events.length + state.events.length) % state.events.length;
    const ev = state.events[idx];
    const soldOut = ev.tickets_left <= 0;
    el.innerHTML = `
      <div class="spotlight-card spotlight-event-card" onclick="openEventModal(${ev.id})" style="cursor:pointer">
        <img src="${esc(ev.image_url)}" alt="${esc(ev.title)}" />
        <div class="spotlight-scrim">
          <div class="spotlight-top">
            <span class="spotlight-badge">${esc(t("featured_event"))} · ${esc((ev.city || "Indore").toUpperCase())}</span>
            <div class="spotlight-switcher" onclick="event.stopPropagation()">
              ${
                state.events.length > 1
                  ? `<button type="button" class="spot-switch-btn" onclick="cycleSpotlightEvent(-1)" aria-label="Previous event">‹</button>
                     <span class="spot-counter">${idx + 1}/${state.events.length}</span>
                     <button type="button" class="spot-switch-btn" onclick="cycleSpotlightEvent(1)" aria-label="Next event">›</button>`
                  : `<span class="rating-pill">${esc(ev.category)} · ${esc(ev.sport)}</span>`
              }
            </div>
          </div>
          <div class="spotlight-bottom">
            <h3>${esc(ev.title)}</h3>
            <div class="spotlight-meta">${esc(ev.venue_name)} · ${esc(formatHumanDate(ev.event_date))} · ${soldOut ? esc(t("sold_out")) : `${ev.tickets_left} ${esc(t("spots_left"))}`}</div>
            <div class="spotlight-actions">
              <div><strong>₹${esc(ev.price)}</strong> <span class="spotlight-sub">${esc(t("entry_pass_unit"))}</span></div>
              <button type="button" class="btn btn-coral" onclick="event.stopPropagation();openEventModal(${ev.id})">${esc(soldOut ? t("sold_out") : t("view_enter_cta"))}</button>
            </div>
          </div>
        </div>
      </div>
    `;
    return;
  }

  const featuredTurf = state.venues.find((x) => x.sport === "Football" || x.sport === "Cricket");
  const featuredCourt = state.venues.find((x) => x.sport === "Pickleball" || x.sport === "Padel");
  const preferCourt = state.spotlightVenueKind === "court" && featuredCourt;
  const v = preferCourt ? featuredCourt : featuredTurf || featuredCourt || state.venues[0];
  if (!v) {
    el.innerHTML = "";
    return;
  }
  const hasBoth = Boolean(featuredTurf && featuredCourt);
  const switcherHtml = hasBoth
    ? `
      <div class="spotlight-switcher" onclick="event.stopPropagation()">
        <button type="button" class="spot-switch-btn ${!preferCourt ? "active" : ""}" onclick="setSpotlightVenueKind('turf')">${esc(t("spot_turf"))}</button>
        <button type="button" class="spot-switch-btn ${preferCourt ? "active" : ""}" onclick="setSpotlightVenueKind('court')">${esc(t("spot_court"))}</button>
      </div>
    `
    : `<span class="rating-pill">★ ${esc(v.rating)} (${esc(v.reviews_count)})</span>`;

  el.innerHTML = `
    <div class="spotlight-card" onclick="openVenueModal(${v.id})" style="cursor:pointer">
      <img src="${esc(v.image_url)}" alt="${esc(v.name)}" />
      <div class="spotlight-scrim">
        <div class="spotlight-top">
          <span class="spotlight-badge">${esc(t("featured_turfs_courts"))} · ${esc(v.city.toUpperCase())}</span>
          ${switcherHtml}
        </div>
        <div class="spotlight-bottom">
          <h3>${esc(v.name)}</h3>
          <div class="spotlight-meta">★ ${esc(v.rating)} · ${esc(v.sport)} · ${esc(v.area)} · ${esc(v.available_slots_count)} ${esc(t("slots_open_word"))}</div>
          <div class="spotlight-actions">
            <div><strong>₹${esc(v.price_per_hour)}</strong> <span class="spotlight-sub">${esc(t("off_peak_word"))} · ₹${esc(v.peak_price_per_hour)} ${esc(t("peak_word"))}</span></div>
            <button type="button" class="btn btn-primary" onclick="event.stopPropagation();openVenueModal(${v.id})">${esc(t("view_book_cta"))}</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

/* NAVIGATION & ROUTE SEPARATION */
function resolveRoutePath(pathname = window.location.pathname) {
  const p = String(pathname || "/").replace(/\/+$/, "") || "/";
  if (p === "/owner") return { view: "owner" };
  if (p === "/organizer" || p === "/organiser") return { view: "organizer" };
  if (p === "/admin") return { view: "admin" };
  if (p === "/bookings" || p === "/passes") return { view: "passes" };
  if (p === "/profile") return { view: "profile" };
  if (p === "/events") return { view: "discover", tab: "events" };
  return { view: "discover", tab: "venues" };
}

function syncUrlForView(viewName, push = true) {
  let target = "/";
  if (viewName === "owner") target = "/owner";
  else if (viewName === "organizer") target = "/organizer";
  else if (viewName === "admin") target = "/admin";
  else if (viewName === "passes") target = "/bookings";
  else if (viewName === "profile") target = "/profile";
  else if (viewName === "discover" && state.tab === "events") target = "/events";

  const curPath = window.location.pathname.replace(/\/+$/, "") || "/";
  if (push && curPath !== target) {
    try {
      window.history.pushState({ view: viewName, tab: state.tab }, "", target + window.location.search);
    } catch (e) {}
  }
}

function switchView(viewName, options = {}) {
  const pushUrl = options.push !== false;
  state.view = viewName;
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  document.getElementById(`view-${viewName}`)?.classList.add("active");
  renderRoleNavigation();
  syncUrlForView(viewName, pushUrl);

  document.querySelectorAll(".nav-btn").forEach((btn) => {
    const isDisc = viewName === "discover" && btn.dataset.view === "discover";
    const active = isDisc ? btn.dataset.jumpTab === state.tab : btn.dataset.view === viewName;
    btn.classList.toggle("active", active);
  });
  document.querySelectorAll(".m-nav-btn").forEach((btn) => {
    const isDisc = viewName === "discover" && btn.dataset.view === "discover";
    const active = isDisc ? btn.dataset.mobTab === state.tab : btn.dataset.view === viewName;
    btn.classList.toggle("active", active);
  });

  if (viewName === "passes") renderPasses();
  if (viewName === "profile") {
    renderProfileHub();
    loadLeaderboardData(state.leaderboardSport || "All");
  }
  if (viewName === "owner" && canAccessOwner()) loadOwnerOverview();
  if (viewName === "organizer" && canAccessOrganizer()) loadOrganizerOverview();
  if (viewName === "admin" && canAccessAdmin()) loadAdminOverview();
  if (window.scrollY > 120) {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}

function setCityFilter(city) {
  state.city = city;
  state.displayLimit = 9;
  document.getElementById("city-filter").value = city;
  document.querySelectorAll(".qcity").forEach((b) => b.classList.toggle("active", b.dataset.city === city));
  loadAllData();
}

function setDiscoverTab(tab) {
  state.tab = tab;
  state.displayLimit = 9;
  document.querySelectorAll(".subtab").forEach((t) => {
    const isAct = t.dataset.tab === tab;
    t.classList.toggle("active", isAct);
    t.setAttribute("aria-selected", isAct ? "true" : "false");
  });
  document.querySelectorAll(".nav-btn[data-jump-tab]").forEach((btn) => {
    btn.classList.toggle("active", state.view === "discover" && btn.dataset.jumpTab === tab);
  });
  document.getElementById("sport-pills").classList.toggle("hidden", tab !== "venues");
  document.getElementById("event-cat-pills").classList.toggle("hidden", tab !== "events");
  document.getElementById("venue-filters").classList.toggle("hidden", tab !== "venues");
  document.getElementById("sort-bar").classList.toggle("hidden", tab !== "venues");
  document.querySelectorAll(".m-nav-btn[data-mob-tab]").forEach((b) => {
    b.classList.toggle("active", state.view === "discover" && b.dataset.mobTab === tab);
  });
  const searchBtn = document.getElementById("btn-hero-search");
  if (searchBtn) searchBtn.textContent = tab === "events" ? t("tab_events") : t("hero_search_btn");
  renderHeroSpotlight();
  renderDiscover();
  if (state.view === "discover") syncUrlForView("discover", true);
}

window.tryTomorrowQuick = () => {
  state.filterDate = todayIso(1);
  renderDiscoverDateStrip();
  loadAllData();
};

window.clearTimeFilterQuick = () => {
  state.filterTime = "All";
  document.querySelectorAll("#time-pills .seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.time === "All"));
  loadAllData();
};

window.heroQuickFilter = ({ time = null, sport = null } = {}) => {
  if (state.city !== "Indore") {
    state.city = "Indore";
    const citySel = document.getElementById("city-filter");
    if (citySel) citySel.value = "Indore";
    document.querySelectorAll(".qcity").forEach((b) => b.classList.toggle("active", b.dataset.city === "Indore"));
  }
  if (state.tab !== "venues") setDiscoverTab("venues");
  if (time) {
    state.filterTime = time;
    document.querySelectorAll("#time-pills .seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.time === time));
  }
  if (sport) {
    state.sport = sport;
    state.venueKind = "all";
    document.querySelectorAll("#sport-pills .pill").forEach((p) => p.classList.toggle("active", p.dataset.sport === sport));
  }
  state.displayLimit = 9;
  loadAllData();
  document.getElementById("discover-grid")?.scrollIntoView({ behavior: "smooth", block: "start" });
};

const mapState = {
  instance: null,
  tileLayer: null,
  markersLayer: null,
  userMarker: null,
  markersById: {},
  lastBoundsSig: "",
  lastTheme: "",
};

function getFilteredDiscoverVenues() {
  return state.venues.filter((v) => {
    if (state.venueKind === "turfs") return v.sport === "Football" || v.sport === "Cricket";
    if (state.venueKind === "courts") return v.sport === "Pickleball" || v.sport === "Padel";
    return true;
  });
}

function getMapTileConfig() {
  return {
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    fallbackUrl: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
    attribution: "&copy; OpenStreetMap contributors",
  };
}

function getSportColorClass(sport) {
  const s = String(sport || "").toLowerCase();
  if (s === "football") return "sport-football";
  if (s === "cricket") return "sport-cricket";
  if (s === "pickleball") return "sport-pickleball";
  if (s === "padel") return "sport-padel";
  return "sport-default";
}

function spreadCloseCoords(items) {
  const placed = [];
  return items.map((v) => {
    let lat = Number(v.lat);
    let lng = Number(v.lng);
    let ring = 0;
    while (placed.some((p) => Math.hypot(p.lat - lat, p.lng - lng) < 0.0012) && ring < 12) {
      ring += 1;
      const angle = ring * 1.15;
      const radius = 0.00085 * Math.ceil(ring / 3);
      lat = Number(v.lat) + Math.sin(angle) * radius;
      lng = Number(v.lng) + Math.cos(angle) * radius;
    }
    placed.push({ lat, lng });
    return { venue: v, lat, lng };
  });
}

function createMapPinHtml(v, isSel) {
  const price = v.next_available_price || v.price_per_hour;
  return `<button type="button" class="map-pin ${getSportColorClass(v.sport)} ${isSel ? "active" : ""}" aria-label="${esc(v.name)} ₹${esc(price)}"><span class="map-pin-dot"></span><span>₹${esc(price)}</span></button>`;
}

function renderMapPreviewDeck(items, selectedVenue) {
  const deck = document.getElementById("map-preview-deck");
  if (!deck) return;
  if (!selectedVenue) {
    deck.innerHTML = "";
    return;
  }
  const idx = items.findIndex((v) => v.id === selectedVenue.id);
  const dirsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${selectedVenue.lat},${selectedVenue.lng}`)}`;
  const railHtml = items
    .map((v) => {
      const isSel = v.id === selectedVenue.id;
      return `
        <button type="button" class="map-rail-chip ${isSel ? "active" : ""}" data-map-rail="${v.id}" onclick="selectMapVenue(${v.id})">
          <span class="map-pin-dot ${getSportColorClass(v.sport)}"></span>
          <span class="map-rail-name">${esc(v.name)}</span>
          <span class="map-rail-price">₹${esc(v.next_available_price || v.price_per_hour)}</span>
        </button>`;
    })
    .join("");

  deck.innerHTML = `
    <div class="map-preview-card">
      <img src="${esc(selectedVenue.image_url)}" alt="${esc(selectedVenue.name)}" />
      <div class="map-preview-info">
        <div class="map-preview-top">
          <span class="mini-chip">${esc(selectedVenue.sport)}</span>
          <span class="mini-chip">★ ${esc(selectedVenue.rating)}</span>
          <span class="mini-chip">${esc(selectedVenue.distance_km)} km · ~${esc(selectedVenue.travel_mins)} min</span>
          <span class="map-counter">${idx + 1} / ${items.length}</span>
        </div>
        <strong class="map-preview-title">${esc(selectedVenue.name)}</strong>
        <div class="muted sm map-preview-meta">${esc(selectedVenue.area)} · ${
    selectedVenue.next_available_slot
      ? `${esc(t("map_next_open"))} ${esc(selectedVenue.next_available_slot)}`
      : `${selectedVenue.available_slots_count} ${esc(t("slots_open_word"))}`
  } · ₹${esc(selectedVenue.price_per_hour)}/hr</div>
      </div>
      <div class="map-preview-actions">
        <div class="map-cycle-btns">
          <button type="button" class="icon-btn map-nav-arrow" onclick="cycleMapVenue(-1)" title="Previous venue" aria-label="Previous venue">‹</button>
          <button type="button" class="icon-btn map-nav-arrow" onclick="cycleMapVenue(1)" title="Next venue" aria-label="Next venue">›</button>
        </div>
        <a href="${dirsUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-outline map-dir-btn" title="${esc(t("map_directions"))}">
          <svg class="icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>
          <span>${esc(t("map_directions"))}</span>
        </a>
        <button type="button" class="btn btn-primary" onclick="openVenueModal(${selectedVenue.id})">${esc(t("book_cta"))}</button>
      </div>
    </div>
    <div class="map-rail" id="map-rail">${railHtml}</div>
  `;
  const rail = deck.querySelector("#map-rail");
  const activeChip = deck.querySelector(".map-rail-chip.active");
  if (rail && activeChip) {
    rail.scrollTo({
      left: Math.max(0, activeChip.offsetLeft - rail.clientWidth / 2 + activeChip.clientWidth / 2),
      behavior: "smooth",
    });
  }
}

function renderFallbackSvgMap(canvasHost, items, selectedVenue) {
  const lats = items.map((v) => v.lat).concat([state.userCoords.lat]);
  const lngs = items.map((v) => v.lng).concat([state.userCoords.lng]);
  const minLat = Math.min(...lats) - 0.012;
  const maxLat = Math.max(...lats) + 0.012;
  const minLng = Math.min(...lngs) - 0.012;
  const maxLng = Math.max(...lngs) + 0.012;
  const toPct = (lat, lng) => ({
    left: Math.max(8, Math.min(92, ((lng - minLng) / Math.max(0.001, maxLng - minLng)) * 100)).toFixed(1),
    top: Math.max(12, Math.min(88, (1 - (lat - minLat) / Math.max(0.001, maxLat - minLat)) * 100)).toFixed(1),
  });
  const userPos = toPct(state.userCoords.lat, state.userCoords.lng);
  const pinsHtml = spreadCloseCoords(items)
    .map(({ venue: v, lat, lng }) => {
      const p = toPct(lat, lng);
      const isSel = v.id === selectedVenue?.id;
      return `<div class="map-fallback-pin" style="left:${p.left}%;top:${p.top}%" onclick="selectMapVenue(${v.id})">${createMapPinHtml(v, isSel)}</div>`;
    })
    .join("");
  canvasHost.innerHTML = `
    <svg class="map-corridor-svg" viewBox="0 0 800 420" preserveAspectRatio="none" aria-hidden="true">
      <path d="M110,410 L290,260 L470,130 L640,15" class="road-highway"/>
      <path d="M620,410 C670,290 695,180 685,15" class="road-arterial"/>
      <path d="M180,350 C250,150 510,95 620,260 C520,360 280,375 180,350 Z" class="road-ring"/>
      <path d="M50,210 L760,185" class="road-street"/>
      <text x="485" y="105" class="road-label">AB Road · Vijay Nagar</text>
      <text x="610" y="210" class="road-label">Bypass Road</text>
      <text x="345" y="230" class="road-label">Palasia · Saket</text>
      <text x="165" y="340" class="road-label">Rajendra Nagar · Rau</text>
    </svg>
    <div class="map-user-dot" style="left:${userPos.left}%;top:${userPos.top}%" title="${esc(t("area_label"))}">${esc(t("map_you"))}</div>
    ${pinsHtml}
  `;
}

function renderDiscoverMap(items) {
  const mapEl = document.getElementById("discover-map");
  if (!mapEl) return;
  if (!items.length || state.tab !== "venues" || state.viewMode !== "map") {
    mapEl.classList.add("hidden");
    return;
  }
  mapEl.classList.remove("hidden");

  const selectedVenue = items.find((v) => v.id === state.selectedMapVenueId) || items[0];
  state.selectedMapVenueId = selectedVenue?.id || null;

  if (!document.getElementById("map-stage-wrap")) {
    mapEl.innerHTML = `
      <div class="map-hud-bar">
        <div class="map-legend">
          <span class="legend-chip"><i class="map-pin-dot sport-football"></i><span data-i18n="sport_football">${esc(t("sport_football"))}</span></span>
          <span class="legend-chip"><i class="map-pin-dot sport-cricket"></i><span data-i18n="sport_cricket">${esc(t("sport_cricket"))}</span></span>
          <span class="legend-chip"><i class="map-pin-dot sport-pickleball"></i><span data-i18n="sport_pickleball">${esc(t("sport_pickleball"))}</span></span>
          <span class="legend-chip"><i class="map-pin-dot sport-padel"></i><span data-i18n="sport_padel">${esc(t("sport_padel"))}</span></span>
        </div>
        <div class="map-hud-actions">
          <button type="button" class="btn btn-outline map-tool-btn" onclick="fitMapBounds()" data-i18n="map_fit_all">${esc(t("map_fit_all"))}</button>
          <button type="button" class="btn btn-outline map-tool-btn" onclick="centerMapOnUser()" data-i18n="map_near_me">${esc(t("map_near_me"))}</button>
        </div>
      </div>
      <div class="map-canvas" id="map-stage-wrap">
        <div id="leaflet-map-host" class="leaflet-map-host"></div>
        <div class="map-zoom-stack" id="map-zoom-stack">
          <button type="button" class="map-zoom-btn" onclick="zoomMap(1)" title="Zoom in" aria-label="Zoom in">+</button>
          <button type="button" class="map-zoom-btn" onclick="zoomMap(-1)" title="Zoom out" aria-label="Zoom out">−</button>
        </div>
      </div>
      <div id="map-preview-deck" class="map-preview-deck"></div>
    `;
  }

  const host = document.getElementById("leaflet-map-host");
  const zoomStack = document.getElementById("map-zoom-stack");

  if (typeof window.L === "undefined") {
    if (zoomStack) zoomStack.classList.add("hidden");
    renderFallbackSvgMap(host, items, selectedVenue);
    renderMapPreviewDeck(items, selectedVenue);
    return;
  }

  if (zoomStack) zoomStack.classList.remove("hidden");
  const theme = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";

  if (!mapState.instance) {
    mapState.instance = window.L.map(host, {
      zoomControl: false,
      attributionControl: true,
    }).setView([state.userCoords.lat, state.userCoords.lng], 12);
    const tileCfg = getMapTileConfig();
    let switchedFallback = false;
    mapState.tileLayer = window.L.tileLayer(tileCfg.url, {
      attribution: tileCfg.attribution,
      maxZoom: 19,
    }).addTo(mapState.instance);
    mapState.tileLayer.on("tileerror", () => {
      if (!switchedFallback) {
        switchedFallback = true;
        mapState.tileLayer.setUrl(tileCfg.fallbackUrl);
      }
    });
    mapState.markersLayer = window.L.layerGroup().addTo(mapState.instance);
    mapState.lastTheme = theme;
  }

  mapState.markersLayer.clearLayers();
  mapState.markersById = {};

  if (mapState.userMarker) {
    mapState.markersLayer.removeLayer(mapState.userMarker);
  }
  const userIcon = window.L.divIcon({
    className: "pp-user-marker-wrap",
    html: `<div class="map-user-beacon" title="Your Location"><span>You</span></div>`,
    iconSize: [40, 24],
    iconAnchor: [20, 12],
  });
  mapState.userMarker = window.L.marker([state.userCoords.lat, state.userCoords.lng], {
    icon: userIcon,
    zIndexOffset: 200,
    interactive: false,
  }).addTo(mapState.markersLayer);

  const placed = spreadCloseCoords(items);
  const boundsPts = [[state.userCoords.lat, state.userCoords.lng]];
  placed.forEach(({ venue: v, lat, lng }) => {
    boundsPts.push([lat, lng]);
    const isSel = v.id === selectedVenue?.id;
    const icon = window.L.divIcon({
      className: "pp-price-marker-wrap",
      html: createMapPinHtml(v, isSel),
      iconSize: [74, 30],
      iconAnchor: [37, 15],
    });
    const marker = window.L.marker([lat, lng], {
      icon,
      zIndexOffset: isSel ? 600 : 100,
    }).addTo(mapState.markersLayer);
    marker.on("click", () => selectMapVenue(v.id));
    mapState.markersById[v.id] = { marker, venue: v, lat, lng };
  });

  const boundsSig = items.map((v) => v.id).join(",") + `@${state.userCoords.lat.toFixed(3)},${state.userCoords.lng.toFixed(3)}`;
  if (boundsSig !== mapState.lastBoundsSig && boundsPts.length) {
    mapState.lastBoundsSig = boundsSig;
    mapState.instance.fitBounds(boundsPts, { padding: [36, 36], maxZoom: 14 });
  }

  setTimeout(() => {
    if (mapState.instance) mapState.instance.invalidateSize();
  }, 70);

  renderMapPreviewDeck(items, selectedVenue);
}

window.selectMapVenue = (venueId) => {
  const items = getFilteredDiscoverVenues();
  const venue = items.find((v) => v.id === venueId);
  if (!venue) return;
  state.selectedMapVenueId = venueId;

  if (mapState.instance && Object.keys(mapState.markersById).length) {
    Object.values(mapState.markersById).forEach(({ marker, venue: v }) => {
      const isSel = v.id === venueId;
      marker.setZIndexOffset(isSel ? 600 : 100);
      marker.setIcon(
        window.L.divIcon({
          className: "pp-price-marker-wrap",
          html: createMapPinHtml(v, isSel),
          iconSize: [74, 30],
          iconAnchor: [37, 15],
        })
      );
    });
    const entry = mapState.markersById[venueId];
    if (entry) {
      mapState.instance.panTo([entry.lat, entry.lng], { animate: true });
    }
    renderMapPreviewDeck(items, venue);
    return;
  }
  renderDiscoverMap(items);
};

window.cycleMapVenue = (delta) => {
  const items = getFilteredDiscoverVenues();
  if (!items.length) return;
  const curIdx = Math.max(
    0,
    items.findIndex((v) => v.id === state.selectedMapVenueId)
  );
  const nextIdx = (curIdx + delta + items.length) % items.length;
  selectMapVenue(items[nextIdx].id);
};

window.fitMapBounds = () => {
  const items = getFilteredDiscoverVenues();
  if (!mapState.instance || !items.length) return;
  const pts = items.map((v) => [v.lat, v.lng]).concat([[state.userCoords.lat, state.userCoords.lng]]);
  mapState.instance.fitBounds(pts, { padding: [36, 36], maxZoom: 14 });
};

window.zoomMap = (delta) => {
  if (!mapState.instance) return;
  if (delta > 0) mapState.instance.zoomIn();
  else mapState.instance.zoomOut();
};

window.centerMapOnUser = () => {
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        state.userCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const sel = document.getElementById("user-area-select");
        if (sel) sel.value = "gps";
        showToast("Centered map on your live GPS location.");
        mapState.lastBoundsSig = "";
        loadAllData();
      },
      () => {
        if (mapState.instance) mapState.instance.setView([state.userCoords.lat, state.userCoords.lng], 14, { animate: true });
        showToast("Showing distances from selected Indore area.");
      }
    );
    return;
  }
  if (mapState.instance) mapState.instance.setView([state.userCoords.lat, state.userCoords.lng], 14, { animate: true });
};

/* RENDER DISCOVER */
window.showMoreDiscover = () => {
  state.displayLimit += 9;
  renderDiscover();
};

window.showAllDiscover = () => {
  state.displayLimit = 999;
  renderDiscover();
};

function renderDiscover() {
  const grid = document.getElementById("discover-grid");
  const mapEl = document.getElementById("discover-map");
  const loadMoreEl = document.getElementById("discover-load-more");
  const empty = document.getElementById("discover-empty");
  const summaryEl = document.getElementById("results-summary");
  const resetBtn = document.getElementById("btn-reset-filters");
  grid.innerHTML = "";
  if (mapEl) mapEl.classList.add("hidden");
  if (loadMoreEl) {
    loadMoreEl.innerHTML = "";
    loadMoreEl.classList.add("hidden");
  }

  const hasVenueCustomFilters =
    state.filterTime !== "All" ||
    Boolean(state.filterPrice) ||
    state.filterFacilities.length > 0 ||
    state.sport !== "All" ||
    state.venueKind !== "all" ||
    state.sortBy !== "recommended" ||
    Boolean(state.q.trim()) ||
    state.filterDate !== todayIso(0);
  const hasEventCustomFilters =
    state.eventCategory !== "All" || Boolean(state.q.trim());
  const hasCustomFilters =
    state.tab === "events" ? hasEventCustomFilters : hasVenueCustomFilters;
  if (resetBtn) resetBtn.classList.toggle("hidden", !hasVenueCustomFilters);
  document.getElementById("btn-mobile-clear-inline")?.classList.toggle("hidden", !hasVenueCustomFilters);
  document.getElementById("btn-clear-events-bar")?.classList.toggle("hidden", !hasEventCustomFilters);

  const advCount =
    (state.filterPrice ? 1 : 0) +
    state.filterFacilities.length +
    (state.sortBy !== "recommended" ? 1 : 0) +
    (state.viewMode === "map" ? 1 : 0);
  const mfBadge = document.getElementById("mobile-filters-count");
  if (mfBadge) {
    mfBadge.textContent = String(advCount);
    mfBadge.classList.toggle("hidden", advCount === 0);
  }

  const isSoonCity = state.city === "Bhopal" || state.city === "Dewas";
  document.querySelector(".search-bar")?.classList.toggle("hidden", isSoonCity);
  document.querySelector(".hero-metrics")?.classList.toggle("hidden", isSoonCity);
  document.querySelector(".subtabs")?.classList.toggle("hidden", isSoonCity);
  document.querySelector(".toolbar-top")?.classList.toggle("soon-toolbar", isSoonCity);
  document.getElementById("sport-pills")?.classList.toggle("hidden", isSoonCity || state.tab !== "venues");
  document.getElementById("event-cat-pills")?.classList.toggle("hidden", isSoonCity || state.tab !== "events");
  document.getElementById("venue-filters")?.classList.toggle("hidden", isSoonCity || state.tab !== "venues");
  document.getElementById("sort-bar")?.classList.toggle("hidden", isSoonCity || state.tab !== "venues");

  if (isSoonCity) {
    if (summaryEl) summaryEl.textContent = `${state.city} · ${t("coming_soon_word")}`;
    empty.classList.remove("hidden");
    empty.innerHTML = `
      <div class="coming-soon-panel">
        <div class="live-pill" style="margin-bottom:12px;background:var(--coral-soft);color:var(--coral-ink);border-color:var(--coral-border)">
          ${esc(t("coming_soon_word"))} · ${esc(state.city.toUpperCase())}
        </div>
        <h3 style="margin:0 0 8px;font-size:1.3rem">${esc(t("launching_soon_prefix"))} ${esc(state.city)} ${esc(t("launching_soon_end"))}</h3>
        <p class="muted" style="max-width:540px;margin:0 auto 16px">
          ${esc(t("launching_soon_desc_1"))} <strong>Indore</strong> ${esc(t("launching_soon_desc_2"))} ${esc(state.city)}.
        </p>
        <div class="soon-chips">
          <span class="soon-chip">${esc(t("soon_chip_1"))}</span>
          <span class="soon-chip">${esc(t("soon_chip_2"))}</span>
          <span class="soon-chip">${esc(t("soon_chip_3"))}</span>
          <span class="soon-chip">${esc(t("soon_chip_4"))}</span>
        </div>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
          <button type="button" class="btn btn-primary" onclick="setCityFilter('Indore')">${esc(t("explore_live_indore"))}</button>
          <button type="button" class="btn btn-outline" onclick="openListTurfModal()">+ ${esc(t("own_turf_cta"))} (${esc(state.city)})</button>
          <button type="button" class="btn btn-outline" onclick="openHostEventModal()">+ ${esc(t("host_event_city_cta"))} (${esc(state.city)})</button>
        </div>
      </div>
    `;
    return;
  }

  const items =
    state.tab === "venues"
      ? getFilteredDiscoverVenues()
      : state.events.filter((e) => {
          if (state.eventCategory === "All") return true;
          if (state.eventCategory === "Football") return e.sport === "Football";
          if (state.eventCategory === "Racket") return e.sport === "Pickleball" || e.sport === "Padel";
          return (e.category || "Competition") === state.eventCategory;
        });

  if (summaryEl) {
    const dLbl = formatDateLabel(state.filterDate || todayIso(0));
    const noun =
      state.venueKind === "turfs"
        ? items.length === 1 ? t("noun_turf") : t("noun_turfs")
        : state.venueKind === "courts"
        ? items.length === 1 ? t("noun_court") : t("noun_courts")
        : items.length === 1 ? t("noun_venue") : t("noun_venues");
    const evNoun = items.length === 1 ? t("noun_event") : t("noun_events");
    summaryEl.textContent =
      state.tab === "venues"
        ? `${items.length} ${noun} ${t("in_indore")} · ${dLbl.top} ${dLbl.sub}`
        : `${items.length} ${evNoun} ${t("in_indore")}`;
  }

  if (!items.length) {
    empty.className = "empty-state";
    const msg =
      state.tab === "events"
        ? t("no_events_matched")
        : state.filterTime === "tonight"
        ? t("no_slots_tonight")
        : state.filterTime === "now"
        ? t("no_slots_now")
        : t("no_turfs_matched");
    empty.innerHTML = `
      <div class="state-ico" aria-hidden="true">
        <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
      </div>
      <h3>${esc(msg)}</h3>
      <p>${esc(t("try_empty_sub"))}</p>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:10px">
        <button type="button" class="btn btn-primary" onclick="tryTomorrowQuick()">${esc(t("try_tomorrow"))}</button>
        ${state.filterTime !== "All" ? `<button type="button" class="btn btn-outline" onclick="clearTimeFilterQuick()">${esc(t("show_any_time"))}</button>` : ""}
        <button type="button" class="btn btn-outline" onclick="document.getElementById('btn-reset-filters').click()">${esc(t("reset_filters"))}</button>
      </div>
    `;
    return;
  }
  empty.className = "empty-state hidden";

  if (state.tab === "venues" && state.viewMode === "map") {
    grid.classList.add("hidden");
    renderDiscoverMap(items);
    return;
  }

  const visibleItems = items.slice(0, state.displayLimit);
  grid.classList.remove("hidden");
  grid.innerHTML =
    state.tab === "venues" ? visibleItems.map(renderVenueCard).join("") : visibleItems.map(renderEventCard).join("");

  if (loadMoreEl && items.length > visibleItems.length) {
    const remaining = items.length - visibleItems.length;
    const nextBatch = Math.min(9, remaining);
    loadMoreEl.classList.remove("hidden");
    loadMoreEl.innerHTML = `
      <div class="load-more-meta">${esc(t("showing_of"))} ${visibleItems.length} ${esc(t("of_word"))} ${items.length}</div>
      <div class="load-more-actions">
        <button type="button" class="btn btn-outline" onclick="showMoreDiscover()">${esc(t("show_more_prefix"))} ${nextBatch} ${esc(t("show_more_suffix"))}</button>
        <button type="button" class="btn btn-ghost" onclick="showAllDiscover()">${esc(t("show_all"))} (${items.length})</button>
      </div>
    `;
  }
}

function formatAmenityLabel(a) {
  if (a === "Equipment Included" || a === "Rental Gear") return t("fac_gear");
  if (a === "Showers" || a === "Changing Rooms") return t("fac_changing");
  if (a === "Floodlights") return t("fac_lights");
  if (a === "Cafe") return t("fac_cafe");
  return a;
}

function renderVenueCard(v) {
  const openCount = Number(v.available_slots_count || 0);
  const availTagClass = openCount > 3 ? "tag-emerald" : "tag-coral";
  const availIcon = openCount === 0 ? "✕" : openCount <= 3 ? "⚠" : "✓";
  const availText =
    openCount === 0
      ? t("full_today")
      : openCount <= 3
      ? `${openCount} ${t("left_suffix")}`
      : `${openCount} ${t("open_suffix")}`;
  const nextSlotValid = v.next_available_slot && !isSlotPassedNow(state.filterDate || todayIso(0), v.next_available_slot);
  const nextSlotText = nextSlotValid
    ? `${t("next_slot_prefix")} ${esc(v.next_available_slot)}`
    : t("check_tomorrow");
  const revCount = Number(v.reviews_count || 0);
  const isFav = getPlayerProfile().favorite_venue_ids.includes(Number(v.id));

  return `
    <article class="card card-turf" tabindex="0" role="button" aria-label="${esc(v.name)}, ${esc(v.sport)} in ${esc(v.area)}" onclick="openVenueModal(${v.id})" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openVenueModal(${v.id});}">
      <div class="card-media">
        <img src="${esc(v.image_url)}" alt="${esc(v.name)} — ${esc(v.sport)} arena in ${esc(v.area)}, ${esc(v.city)}" loading="lazy" decoding="async" />
        <div class="card-media-overlay">
          <div class="card-banner-top">
            <div class="card-banner-tags">
              <span class="tag">${esc(v.sport)}</span>
              <span class="tag ${availTagClass}">${availIcon} ${esc(availText)}</span>
            </div>
            <div style="display:flex;align-items:center;gap:6px">
              <span class="rating-pill" aria-label="Rated ${esc(v.rating)} out of 5 from ${revCount} reviews">★ ${esc(v.rating)} (${revCount})</span>
              <button type="button" class="card-fav-btn ${isFav ? "is-fav" : ""}" aria-label="${isFav ? "Remove from favorites" : "Save venue to favorites"}" onclick="event.stopPropagation();toggleFavoriteVenue(${v.id})">${isFav ? "♥" : "♡"}</button>
            </div>
          </div>
          <div class="card-media-bottom">
            <h3 class="card-title">${esc(v.name)}</h3>
            <div class="card-loc">
              <svg class="icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
              </svg>
              <span>${esc(v.area)} · ${esc(v.distance_km)} km</span>
            </div>
          </div>
        </div>
      </div>

      <div class="card-body card-body-clean">
        ${v.turf_size || v.surface_spec ? `<div class="card-spec-line">${esc([v.turf_size, v.surface_spec].filter(Boolean).join(" · "))}</div>` : ""}
        <div class="card-avail-row">
          <span class="next-slot-pill">⏰ ${esc(nextSlotText)}</span>
        </div>

        <div class="card-footer">
          <div class="price-block">
            <strong>₹${esc(v.price_per_hour)}</strong><span> ${esc(t("onwards_hr"))}</span>
          </div>
          <button type="button" class="btn btn-primary" onclick="event.stopPropagation();openVenueModal(${v.id})">${esc(t("book_cta"))}</button>
        </div>
      </div>
    </article>
  `;
}

function renderEventCard(e) {
  const soldOut = e.tickets_left <= 0;
  const spotsTagClass = e.tickets_left <= 10 ? "tag-coral" : "tag-emerald";
  const spotsIcon = soldOut ? "✕" : e.tickets_left <= 10 ? "⚠" : "✓";
  const spotsLabel = soldOut ? t("sold_out") : `${e.tickets_left} ${t("spots_left")}`;
  const evPct = Math.min(100, Math.round((e.tickets_sold / Math.max(1, e.total_tickets)) * 100));
  return `
    <article class="card card-event" tabindex="0" role="button" aria-label="${esc(e.title)}, ${esc(e.category)} ${esc(e.sport)} at ${esc(e.venue_name)}" onclick="openEventModal(${e.id})" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openEventModal(${e.id});}">
      <div class="card-media">
        <img src="${esc(e.image_url)}" alt="${esc(e.title)} — ${esc(e.category)} ${esc(e.sport)} at ${esc(e.venue_name)}, ${esc(e.city)}" loading="lazy" decoding="async" />
        <div class="card-media-overlay">
          <div class="card-banner-top">
            <div class="card-banner-tags">
              <span class="tag">${esc(e.category)} · ${esc(e.sport)}</span>
              <span class="tag ${spotsTagClass}">${spotsIcon} ${esc(spotsLabel)}</span>
            </div>
            <span class="rating-pill">${evPct}% ${esc(t("filled_label"))}</span>
          </div>
          <div class="card-media-bottom">
            <h3 class="card-title">${esc(e.title)}</h3>
            <div class="card-loc">
              <svg class="icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
              </svg>
              <span>${esc(e.venue_name)} · ${esc(e.city)}</span>
            </div>
          </div>
        </div>
      </div>
      <div class="card-body card-body-clean">
        <div class="card-spec-line">${esc(e.category)} · ${esc(e.sport)}</div>
        <div class="card-avail-row">
          <span class="next-slot-pill next-slot-coral">📅 ${esc(formatHumanDate(e.event_date))} · ${esc(e.event_time)}</span>
        </div>
        <div class="card-footer">
          <div class="price-block"><strong>₹${esc(e.price)}</strong> <span>${esc(t("entry_pass_unit"))}</span></div>
          <button type="button" class="btn btn-coral" ${soldOut ? "disabled" : ""} onclick="event.stopPropagation();openEventModal(${e.id})">${esc(soldOut ? t("sold_out") : t("book_entry"))}</button>
        </div>
      </div>
    </article>
  `;
}

/* MODAL */
let _lastModalTrigger = null;
let _lastTapTarget = null;
function showModal(html, { preserveScroll = false } = {}) {
  const backdrop = document.getElementById("modal-backdrop");
  const sheet = document.getElementById("modal-sheet");
  const wasHidden = backdrop && backdrop.classList.contains("hidden");
  if (wasHidden) {
    _lastModalTrigger = _lastTapTarget || document.activeElement;
    if (sheet) {
      sheet.dataset.modalFresh = "1";
      clearTimeout(sheet._freshTimer);
      sheet._freshTimer = setTimeout(() => {
        delete sheet.dataset.modalFresh;
      }, 320);
    }
  }
  const savedScrollTop = !wasHidden && preserveScroll && sheet ? sheet.scrollTop : 0;
  document.getElementById("modal-body").innerHTML = html;
  backdrop.classList.remove("hidden");
  if (wasHidden && sheet && window.innerWidth > 600) {
    const trig = _lastModalTrigger && _lastModalTrigger.isConnected ? _lastModalTrigger : null;
    if (trig && typeof trig.getBoundingClientRect === "function") {
      const tr = trig.getBoundingClientRect();
      const sr = sheet.getBoundingClientRect();
      if (sr.width > 0 && sr.height > 0 && tr.width > 0) {
        const ox = Math.min(88, Math.max(12, ((tr.left + tr.width / 2 - sr.left) / sr.width) * 100));
        const oy = Math.min(88, Math.max(12, ((tr.top + tr.height / 2 - sr.top) / sr.height) * 100));
        sheet.style.transformOrigin = `${ox.toFixed(1)}% ${oy.toFixed(1)}%`;
      } else {
        sheet.style.transformOrigin = "50% 50%";
      }
    } else {
      sheet.style.transformOrigin = "50% 50%";
    }
  }
  if (!wasHidden && preserveScroll && sheet) {
    sheet.scrollTop = savedScrollTop;
  }
  if (wasHidden) {
    requestAnimationFrame(() => {
      const closeBtn = document.getElementById("modal-close");
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    });
  }
}

function closeModal() {
  stopQrCamera();
  document.getElementById("modal-backdrop").classList.add("hidden");
  closeCalendarPopover();
  if (state.holdTimerId) {
    clearInterval(state.holdTimerId);
    state.holdTimerId = null;
  }
  state.bookingModal = null;
  if (_lastModalTrigger && typeof _lastModalTrigger.focus === "function" && _lastModalTrigger.isConnected) {
    _lastModalTrigger.focus({ preventScroll: true });
  }
  _lastModalTrigger = null;
}

function closeCalendarPopover() {
  const pop = document.getElementById("global-calendar-popover");
  if (pop) pop.classList.add("hidden");
  state.calScope = null;
  state.calAnchorEl = null;
}

function positionCalendarPopover(pop, triggerEl) {
  const rect = triggerEl
    ? triggerEl.getBoundingClientRect()
    : { top: 140, bottom: 192, left: 20, right: window.innerWidth - 20 };
  const popWidth = Math.min(296, window.innerWidth - 24);
  const popHeight = pop.offsetHeight || 310;
  let left = rect.right - popWidth;
  if (left < 12) left = 12;
  if (left + popWidth > window.innerWidth - 12) left = window.innerWidth - popWidth - 12;

  let top = rect.bottom + 8;
  let placedAbove = false;
  if (top + popHeight > window.innerHeight - 12 && rect.top - popHeight - 8 > 12) {
    top = rect.top - popHeight - 8;
    placedAbove = true;
  } else if (top + popHeight > window.innerHeight - 12) {
    top = Math.max(12, window.innerHeight - popHeight - 12);
  }
  const trigCx = (rect.left + rect.right) / 2;
  const originX = Math.max(16, Math.min(popWidth - 16, Math.round(trigCx - left)));
  const originY = placedAbove ? "100%" : "0%";
  pop.style.transformOrigin = `${originX}px ${originY}`;
  pop.style.left = `${Math.round(left)}px`;
  pop.style.top = `${Math.round(top)}px`;
}

/* VENUE PAGE + LIVE CALENDAR + PAYMENT MODAL */
function renderCalendarHtml(selectedIso, viewYear, viewMonth, scope) {
  const first = new Date(viewYear, viewMonth, 1);
  const monthLabel = first.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const startOffset = (first.getDay() + 6) % 7; // Monday = 0
  const today = todayIso(0);

  let cells = "";
  for (let i = 0; i < startOffset; i++) {
    cells += `<span></span>`;
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const isPast = iso < today;
    const isToday = iso === today;
    const isSel = iso === selectedIso;
    cells += `<button type="button" class="cal-day ${isToday ? "is-today" : ""} ${isSel ? "active" : ""}" ${
      isPast ? "disabled" : `onclick="pickCalendarDate('${scope}', '${iso}')"`
    }>${d}</button>`;
  }

  return `
    <div class="cal-header">
      <button type="button" class="cal-nav-btn" aria-label="Previous month" onclick="shiftCalendarMonth('${scope}', -1)">&lsaquo;</button>
      <span class="cal-title">${esc(monthLabel)}</span>
      <button type="button" class="cal-nav-btn" aria-label="Next month" onclick="shiftCalendarMonth('${scope}', 1)">&rsaquo;</button>
    </div>
    <div class="cal-weekdays"><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span><span>Su</span></div>
    <div class="cal-grid">${cells}</div>
  `;
}

window.toggleCalendarPopover = (scope, triggerEl) => {
  const pop = document.getElementById("global-calendar-popover");
  if (!pop) return;
  const anchor = triggerEl || document.getElementById("btn-open-calendar");
  const isSameOpen = !pop.classList.contains("hidden") && state.calScope === scope;
  if (isSameOpen) {
    closeCalendarPopover();
    return;
  }

  const baseIso = (scope === "modal" ? state.bookingModal?.date : state.filterDate) || todayIso(0);
  const dt = new Date(`${baseIso}T00:00:00`);
  state.calScope = scope;
  state.calAnchorEl = anchor;
  state.calView = { year: dt.getFullYear(), month: dt.getMonth() };
  pop.innerHTML = renderCalendarHtml(baseIso, state.calView.year, state.calView.month, scope);
  pop.classList.remove("hidden");
  positionCalendarPopover(pop, anchor);
};

window.shiftCalendarMonth = (scope, delta) => {
  if (!state.calView) {
    const now = new Date();
    state.calView = { year: now.getFullYear(), month: now.getMonth() };
  }
  const dt = new Date(state.calView.year, state.calView.month + delta, 1);
  state.calView = { year: dt.getFullYear(), month: dt.getMonth() };
  const baseIso = (scope === "modal" ? state.bookingModal?.date : state.filterDate) || todayIso(0);
  const pop = document.getElementById("global-calendar-popover");
  if (pop) {
    pop.innerHTML = renderCalendarHtml(baseIso, state.calView.year, state.calView.month, scope);
    if (state.calAnchorEl && state.calAnchorEl.isConnected) positionCalendarPopover(pop, state.calAnchorEl);
  }
};

window.pickCalendarDate = async (scope, iso) => {
  closeCalendarPopover();
  if (scope === "modal") {
    await window.selectModalDate(iso);
  } else {
    state.filterDate = iso;
    renderDiscoverDateStrip();
    loadAllData();
  }
};

function findDuplicateVenueBooking(venueId, courtId, bookingDate, slotTime) {
  if (!Array.isArray(state.bookings)) return null;
  return (
    state.bookings.find(
      (b) =>
        b.kind === "venue" &&
        String(b.status || "").toLowerCase() !== "cancelled" &&
        Number(b.venue_id) === Number(venueId) &&
        String(b.booking_date) === String(bookingDate) &&
        String(b.slot_time) === String(slotTime) &&
        (!courtId || Number(b.court_id) === Number(courtId))
    ) || null
  );
}

function findSameDayVenueBooking(venueId, bookingDate) {
  if (!Array.isArray(state.bookings)) return null;
  return (
    state.bookings.find(
      (b) =>
        b.kind === "venue" &&
        String(b.status || "").toLowerCase() !== "cancelled" &&
        Number(b.venue_id) === Number(venueId) &&
        String(b.booking_date) === String(bookingDate)
    ) || null
  );
}

window.copyBookingCode = (code) => {
  if (navigator.clipboard) navigator.clipboard.writeText(code).catch(() => {});
  showToast(`Copied Booking ID: ${code}`);
};

async function openVenueModal(venueId, presetDate = null, presetSlotTime = null) {
  const venue = state.venues.find((v) => v.id === venueId);
  if (!venue) return;

  const startDate = presetDate || state.filterDate || todayIso(0);
  state.bookingModal = {
    type: "venue",
    venue,
    activeTab: "book", // "book" | "details"
    modalStep: "select", // "select" | "review" | "payment"
    date: startDate,
    courtId: venue.courts[0]?.id || null,
    selectedSlot: null,
    presetSlotTime,
    galleryIdx: 0,
    holdExpiresAt: null,
    inlineOtpSent: false,
    payState: "ready", // ready | processing | failed | confirmed
    payError: "",
    slotsError: "",
    isSubmitting: false,
    confirmedBooking: null,
    durationMins: 60,
    durationChosen: Boolean(presetSlotTime),
    playersCount: Math.min(10, venue.courts[0]?.max_players || 10),
    payMode: "full", // "full" | "advance"
    paymentMethod: state.lastPayMethod || (isPilotMode() ? "Pay at Venue (Cash / Counter UPI)" : "GPay (UPI Intent)"),
    pendingGuestName: "",
    pendingGuestPhone: "",
    slotsData: null,
  };
  await refreshVenueModalSlots();
  if (presetSlotTime && state.bookingModal?.slotsData) {
    const activeCourt = state.bookingModal.slotsData.find((c) => c.id === state.bookingModal.courtId);
    const match = activeCourt?.slots.find((s) => s.slot_time === presetSlotTime && s.status === "available");
    if (match) {
      await window.selectModalSlot(presetSlotTime);
      state.bookingModal.durationChosen = true;
      state.bookingModal.modalStep = "review";
      await refreshVenueModalSlots(true);
    }
  }
}

function startHoldCountdown() {
  if (state.holdTimerId) clearInterval(state.holdTimerId);
  const tick = () => {
    const m = state.bookingModal;
    if (!m || !m.holdExpiresAt) return;
    const diff = Math.max(0, Math.floor((new Date(m.holdExpiresAt).getTime() - Date.now()) / 1000));
    const mins = String(Math.floor(diff / 60)).padStart(2, "0");
    const secs = String(diff % 60).padStart(2, "0");
    const el = document.getElementById("hold-timer-display");
    const barEl = document.getElementById("sticky-hold-timer");
    const spotEl = document.getElementById("selected-hold-timer");
    if (el) el.textContent = diff > 0 ? `Held ${mins}:${secs}` : "Hold expired — pick slot again";
    if (barEl) barEl.textContent = diff > 0 ? `⏱ ${mins}:${secs}` : "Expired";
    if (spotEl) spotEl.textContent = diff > 0 ? `⏱ Held ${mins}:${secs}` : "Hold expired";
    if (diff <= 0) {
      clearInterval(state.holdTimerId);
      state.holdTimerId = null;
    }
  };
  tick();
  state.holdTimerId = setInterval(tick, 1000);
}

window.cycleGallery = async (delta) => {
  const m = state.bookingModal;
  if (!m) return;
  m.galleryIdx = ((m.galleryIdx || 0) + delta + 3) % 3;
  await refreshVenueModalSlots(true);
};

window.setGallerySlide = async (idx) => {
  const m = state.bookingModal;
  if (!m) return;
  m.galleryIdx = idx;
  await refreshVenueModalSlots(true);
};

async function refreshVenueModalSlots(skipFetch = false) {
  const m = state.bookingModal;
  if (!m || m.type !== "venue") return;
  const v = m.venue;
  const dateList = Array.from({ length: 7 }, (_, i) => todayIso(i));
  if (m.date && !dateList.includes(m.date)) {
    dateList.push(m.date);
  }

  let res = { courts: m.slotsData };
  if (!skipFetch || !m.slotsData) {
    m.slotsError = "";
    const slotsEl = document.querySelector("#modal-step-3 .slots-grid");
    if (slotsEl) {
      slotsEl.innerHTML = Array.from({ length: 8 }, () => `<div class="skeleton-box" style="height:58px;border-radius:10px"></div>`).join("");
    }
    try {
      res = await api(`/api/venues/${v.id}/slots?date=${m.date}&session_id=${encodeURIComponent(state.sessionId)}`);
      m.slotsData = res.courts;
    } catch (err) {
      m.slotsError = err.message || "Unable to fetch live slots. Please try again.";
      res = { courts: m.slotsData || (v.courts || []).map((c) => ({ ...c, slots: [] })) };
    }
  }
  const activeCourt = res.courts.find((c) => c.id === m.courtId) || res.courts[0];
  m.courtId = activeCourt?.id;
  if (m.selectedSlot && m.payState !== "confirmed") {
    const stillAvail = activeCourt?.slots.find(
      (s) => s.slot_time === m.selectedSlot.slot_time && s.status === "available" && !isSlotPassedNow(m.date, s.slot_time)
    );
    if (!stillAvail) m.selectedSlot = null;
  }

  const datePillsHtml = dateList
    .map((iso) => {
      const lbl = formatDateLabel(iso);
      return `<button type="button" class="date-pill ${iso === m.date ? "active" : ""}" onclick="selectModalDate('${iso}')"><span class="dp-top">${esc(lbl.top)}</span><span class="dp-num">${esc(lbl.dayNum)}</span><span class="dp-mon">${esc(lbl.mon)}</span></button>`;
    })
    .join("");

  const courtsHtml = res.courts
    .map((c) => `<button type="button" class="court-card ${c.id === m.courtId ? "active" : ""}" onclick="selectModalCourt(${c.id})"><strong>${esc(c.name)}</strong><span>${esc(c.surface)} · Max ${c.max_players} players</span></button>`)
    .join("");

  const sp = v.specs || {};
  const sportSpecs = sp.sport_specs || {};
  const fac = sp.facilities || {};

  const sportSpecLabels = {
    surface_type: "Turf / Surface Type",
    pitch_formats: "Size & Format",
    cricket_format: "Cricket Format & Size",
    ball_type: "Ball Type Allowed",
    bowling_machine: "Bowling Machine",
    court_environment: "Court Type & Count",
    surface_wall_type: "Court Surface & Walls",
    racket_ball_rental: "Rackets & Balls (Rent / Buy)",
    coaching_sessions: "Coaching / Beginner Sessions",
    hosts_events: "Open Play, Leagues & Cups",
    lighting_quality: "Night Floodlights",
    fencing_netting: "Fencing & Netting",
    max_players: "Max Players Per Booking",
    equipment: "Equipment Provided / Rent",
  };

  const sportSpecsHtml = Object.entries(sportSpecs)
    .map(
      ([k, val]) =>
        `<div class="detail-spec-box"><span>${esc(sportSpecLabels[k] || k)}</span><strong>${esc(val)}</strong></div>`
    )
    .join("");

  const facMeta = [
    ["parking_2w_4w", "🅿️", "2W & 4W Parking", (val) => (/basement|gated/i.test(val) ? "Covered & Free" : "Free On-Site")],
    ["washrooms_changing", "🚿", "Washrooms", (val) => (/shower/i.test(val) ? "Showers & Changing" : "Clean Restrooms")],
    ["drinking_water", "💧", "Drinking Water", () => "Chilled Free RO"],
    ["seating_spectator", "🪑", "Seating Area", () => "Shaded Dugout"],
    ["cafe_canteen", "☕", "Cafe & Snacks", () => "Drinks & Snacks"],
    ["first_aid", "🩹", "First Aid", () => "Kit & Ice Packs"],
    ["power_backup", "⚡", "Power Backup", () => "Zero Light Cuts"],
    ["ac_covered", "❄️", "Shade / AC", (val) => (/ac/i.test(val) ? "AC Lounge" : "Covered Roof")],
    ["accessibility", "♿", "Easy Entry", (val) => (/lift/i.test(val) ? "Lift Access" : "Ground Floor")],
  ];

  const facilitiesHtml = facMeta
    .filter(([k]) => fac[k])
    .map(
      ([k, icon, lbl, shortFn]) => `
      <div class="facility-tile" title="${esc(fac[k])}">
        <div class="fac-icon-badge">${icon}</div>
        <div style="min-width:0">
          <strong>${esc(lbl)}</strong>
          <span>${esc(shortFn(fac[k]))}</span>
        </div>
      </div>`
    )
    .join("");

  const slotsHtml = m.slotsError
    ? `<div class="slots-error-card" role="alert">
         <div>
           <strong>Could not load time slots</strong>
           <p class="muted sm" style="margin:2px 0 0">${esc(m.slotsError)}</p>
         </div>
         <button type="button" class="btn btn-primary" onclick="refreshVenueModalSlots(false)">↻ Retry</button>
       </div>`
    : (activeCourt?.slots || []).length === 0
    ? `<div class="slots-error-card">
         <div>
           <strong>No slots scheduled for ${esc(formatHumanDate(m.date))}</strong>
           <p class="muted sm" style="margin:2px 0 0">Try another date above or switch pitch/court.</p>
         </div>
       </div>`
    : (activeCourt?.slots || [])
        .map((s) => {
          const effStatus = isSlotPassedNow(m.date, s.slot_time) ? "past" : s.status;
          const isSel = effStatus === "available" && m.selectedSlot && m.selectedSlot.slot_time === s.slot_time;
          const disabled = effStatus !== "available";
          const isPopular = effStatus === "available" && s.is_peak;
          const timeLbl = s.start_label || String(s.slot_time).split("-")[0].trim();
          let statusLine = `₹${s.price}/hr`;
          let statusBadge = s.is_peak ? "Peak" : "Open";
          if (isSel) {
            statusLine = `✓ ₹${s.price}/hr`;
            statusBadge = "Selected";
          } else if (effStatus === "past") {
            statusLine = "Not available";
            statusBadge = "N/A";
          } else if (effStatus === "closed") {
            statusLine = "Not available";
            statusBadge = "Closed";
          } else if (effStatus === "booked") {
            statusLine = "Booked";
            statusBadge = "Taken";
          } else if (effStatus === "walkin") {
            statusLine = "At Venue";
            statusBadge = "Reserved";
          } else if (effStatus === "held") {
            statusLine = "In Cart";
            statusBadge = "Held";
          } else if (effStatus === "blocked") {
            statusLine = s.meta?.reason || "Not available";
            statusBadge = "Blocked";
          }
          return `
            <button type="button" class="slot-btn ${effStatus} ${isSel ? "selected" : ""} ${isPopular ? "is-popular" : ""}" aria-label="${esc(timeLbl)} — ${esc(statusBadge)} ${esc(statusLine)}" ${disabled ? "disabled" : `onclick="selectModalSlot('${s.slot_time}')"`}>
              <div class="slot-top-row">
                <strong>${esc(timeLbl)}</strong>
                <em class="slot-chip">${esc(statusBadge)}</em>
              </div>
              <span class="slot-price-line">${esc(statusLine)}</span>
            </button>`;
        })
        .join("");

  const reviewsHtml = (v.reviews || []).length
    ? v.reviews
        .map(
          (rv) => `<div class="review-item"><strong>${esc(rv.user_name)}</strong> · <span style="color:#f59e0b">★ ${rv.rating}.0</span><div class="muted">${esc(rv.comment)}</div></div>`
        )
        .join("")
    : `<div class="muted sm">No verified player reviews yet — be the first after your game!</div>`;

  const mapsQuery = encodeURIComponent(`${v.name}, ${v.area}, ${v.city}`);
  const pilot = isPilotMode();
  const payMethods = pilot
    ? ["Pay at Venue (Cash / Counter UPI)", "Direct UPI to Owner (₹0 Fee)"]
    : ["GPay (UPI Intent)", "PhonePe (UPI)", "Paytm (UPI)", "Card / Netbanking"];
  if (!payMethods.includes(m.paymentMethod)) m.paymentMethod = payMethods[0];
  const isPayAtVenue = m.paymentMethod.includes("Pay at Venue");
  const isDirectUpi = m.paymentMethod.includes("Direct UPI");
  const ownerUpi = v.owner_upi_id || `${String(v.owner_phone || "9826000000").replace(/\D/g, "").slice(-10)}@upi`;

  const isConfirmed = m.payState === "confirmed" && Boolean(m.confirmedBooking);
  if (!m.selectedSlot && !isConfirmed) {
    m.modalStep = "select";
  }
  const isPaymentMode = !isConfirmed && m.modalStep === "payment" && Boolean(m.selectedSlot);
  const isReviewMode = !isConfirmed && m.modalStep === "review" && Boolean(m.selectedSlot);
  const isSelectMode = !isConfirmed && !isReviewMode && !isPaymentMode;

  let stepContentHtml = "";
  let stickyBarHtml = "";

  if (isConfirmed) {
    const b = m.confirmedBooking;
    const isPendingOwner = b.status === "pending_owner";
    const ownerWaHref = buildOwnerWhatsAppUrl({ ...b, owner_name: v.owner_name, owner_phone: v.owner_phone, venue_name: v.name, court_name: activeCourt?.name });
    const upiDeepHref = buildUpiDeepLink({ upiId: ownerUpi, payeeName: v.name, amount: b.total_amount || b.amount_due_at_venue, note: `PlayPass ${b.booking_code}` });
    const durMins = Number(b.duration_mins || m.durationMins || 60);
    const durText = durMins === 60 ? "1 hour (60 min)" : durMins === 90 ? "1.5 hours (90 min)" : "2 hours (120 min)";
    const slotRange = formatSlotRangeJS(b.slot_time || m.selectedSlot?.slot_time || "", durMins);
    const venueAddress = [v.area, v.city, sp.nearby_landmarks ? `Near ${sp.nearby_landmarks}` : ""].filter(Boolean).join(" · ");
    const perPlayerConfirmed = Math.round((Number(b.total_amount || b.amount_due_at_venue || 0)) / Math.max(1, Number(b.players_count || m.playersCount || 1)));
    const payStatusLabel = isPendingOwner
      ? "Reserved · Pending Owner Confirmation"
      : b.total_amount > 0
      ? `Paid · ${b.payment_method || "Online Payment"}`
      : `Confirmed · Pay ₹${b.amount_due_at_venue} at Venue`;
    const amountPaidDisplay = b.total_amount > 0
      ? `₹${b.total_amount} Paid${b.amount_due_at_venue > 0 ? ` (+ ₹${b.amount_due_at_venue} at venue)` : ""}`
      : `₹0 Online (₹${b.amount_due_at_venue} at venue)`;

    stepContentHtml = `
      <div class="confirm-screen" id="modal-step-7-confirm" role="region" aria-label="Booking Confirmation">
        <div class="confirm-header-row">
          <span class="confirm-check-circle" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4L19 7"/></svg>
          </span>
          <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">
            <span class="confirm-badge">${isPendingOwner ? "SLOT LOCKED · WHATSAPP OWNER TO CONFIRM" : "BOOKING CONFIRMED"}</span>
            <span class="pay-status-pill ${isPendingOwner ? "is-pending" : "is-paid"}">${esc(payStatusLabel)}</span>
          </div>
        </div>

        <div class="confirm-id-banner">
          <div>
            <span class="confirm-id-lbl">Booking ID</span>
            <strong class="confirm-id-val">${esc(b.booking_code)}</strong>
          </div>
          <button type="button" class="btn-ghost-sm" onclick="copyBookingCode('${esc(b.booking_code)}')">Copy ID</button>
        </div>

        <div class="confirm-details-grid">
          <div class="confirm-detail-item">
            <span class="rsc-lbl">Venue &amp; Pitch</span>
            <strong>${esc(v.name)}</strong>
            <small class="muted">${esc(activeCourt?.name || "Main Pitch")}</small>
          </div>
          <div class="confirm-detail-item">
            <span class="rsc-lbl">Venue Address</span>
            <strong>${esc(v.area)}, ${esc(v.city)}</strong>
            <small class="muted">${esc(sp.nearby_landmarks ? `Near ${sp.nearby_landmarks}` : venueAddress)}</small>
          </div>
          <div class="confirm-detail-item">
            <span class="rsc-lbl">Date &amp; Time</span>
            <strong>${esc(formatHumanDate(b.booking_date || m.date))}</strong>
            <small class="muted">${esc(slotRange)}</small>
          </div>
          <div class="confirm-detail-item">
            <span class="rsc-lbl">Booking Duration</span>
            <strong>${esc(durText)}</strong>
            <small class="muted">${esc(b.players_count || m.playersCount)} players squad</small>
          </div>
          <div class="confirm-detail-item">
            <span class="rsc-lbl">Amount Paid</span>
            <strong>${esc(amountPaidDisplay)}</strong>
            <small class="muted">GST &amp; taxes included</small>
          </div>
          <div class="confirm-detail-item">
            <span class="rsc-lbl">Payment Status</span>
            <strong>${esc(isPendingOwner ? "Awaiting Owner Ack" : b.total_amount > 0 ? "Paid & Verified" : "Confirmed (Counter Pay)")}</strong>
            <small class="muted">${esc(b.payment_method || "PlayPass Checkout")}</small>
          </div>
        </div>

        <div class="confirm-qr-row">
          <div class="qr-box-wrap">
            <div class="qr-box">${renderQrSvg(b.booking_code, 108)}</div>
            <span class="qr-caption">Entry QR Pass</span>
          </div>
          <div class="confirm-actions-col">
            <div class="confirm-btn-grid">
              ${isPendingOwner ? `<a class="btn btn-primary" href="${ownerWaHref}" target="_blank" rel="noopener">💬 Send on WhatsApp</a>` : ""}
              ${b.payment_method?.includes("Direct UPI") ? `<a class="btn btn-outline" href="${upiDeepHref}">📲 Open UPI App</a>` : ""}
              <a class="btn ${isPendingOwner ? "btn-outline" : "btn-primary"}" href="https://www.google.com/maps/search/?api=1&query=${mapsQuery}" target="_blank" rel="noopener">📍 Get Directions</a>
              <button type="button" class="btn btn-outline" onclick="downloadIcsPass(${b.id})">📅 Add to Calendar</button>
              <button type="button" class="btn btn-outline" onclick="shareBookingWhatsApp(${b.id})">👥 Share Pass</button>
              <button type="button" class="btn btn-outline" onclick="openSplitModal(${b.id})">💸 Split Cost (₹${perPlayerConfirmed}/ea)</button>
            </div>
            <button type="button" class="btn btn-dark" style="width:100%" onclick="closeModal(); switchView('passes');">View in My Bookings →</button>
          </div>
        </div>
      </div>
    `;
  } else if (m.selectedSlot) {
    const can90 = Boolean(m.selectedSlot.can_90min);
    const can120 = Boolean(m.selectedSlot.can_120min);
    if (m.durationMins === 120 && !can120) m.durationMins = can90 ? 90 : 60;
    if (m.durationMins === 90 && !can90) m.durationMins = 60;
    const slotBasePrice =
      m.durationMins === 120 && m.selectedSlot.price_120min
        ? m.selectedSlot.price_120min
        : m.durationMins === 90 && m.selectedSlot.price_90min
        ? m.selectedSlot.price_90min
        : m.selectedSlot.price;
    const bookedRangeLabel = formatSlotRangeJS(m.selectedSlot.slot_time, m.durationMins);
    const range90Label = can90 ? formatSlotRangeJS(m.selectedSlot.slot_time, 90) : "Next slot occupied";
    const range120Label = can120 ? formatSlotRangeJS(m.selectedSlot.slot_time, 120) : "Full 2 hrs occupied";
    const maxP = activeCourt?.max_players || 14;
    if (m.playersCount > maxP) m.playersCount = maxP;

    const convFee = getConvenienceFee();
    const advanceSlotPay = Math.round((slotBasePrice * 0.25) / 10) * 10;
    const dueOnlineSlot = isPayAtVenue ? 0 : m.payMode === "advance" ? advanceSlotPay : slotBasePrice;
    const dueAtVenue = isPayAtVenue ? slotBasePrice : m.payMode === "advance" ? slotBasePrice - advanceSlotPay : 0;
    const totalPayNow = dueOnlineSlot + (isPayAtVenue ? 0 : convFee);
    const perPlayer = Math.round(slotBasePrice / Math.max(1, m.playersCount));
    const durationLabel = m.durationMins === 60 ? "1 hour" : m.durationMins === 90 ? "1.5 hours" : "2 hours";
    const refundInfo = computeRefundDeadline(m.date, m.selectedSlot.slot_time);
    const exactDup = findDuplicateVenueBooking(v.id, m.courtId, m.date, m.selectedSlot.slot_time);
    const sameDayDup = !exactDup ? findSameDayVenueBooking(v.id, m.date) : null;
    const dupWarningHtml = exactDup
      ? `<div class="dup-warning-box is-exact" role="alert">
           <strong>⚠ Duplicate Slot Detected</strong>
           <span>You already have active booking <code>${esc(exactDup.booking_code)}</code> for this exact venue, pitch, date, and time slot. Check <button type="button" class="inline-link-btn" onclick="closeModal(); switchView('passes');">My Bookings</button> before paying again.</span>
         </div>`
      : sameDayDup
      ? `<div class="dup-warning-box" role="status">
           <strong>Heads up: You already booked ${esc(v.name)} today</strong>
           <span>Existing pass <code>${esc(sameDayDup.booking_code)}</code> at ${esc(sameDayDup.slot_time)}. Confirm this is an additional session.</span>
         </div>`
      : "";

    const payStatusText =
      m.payState === "processing"
        ? "Processing Payment..."
        : m.payState === "failed"
        ? "Payment Failed · Hold Active"
        : isPayAtVenue
        ? "Pay at Venue (₹0 Online)"
        : "Awaiting Payment";
    const payStatusCls =
      m.payState === "processing"
        ? "is-processing"
        : m.payState === "failed"
        ? "is-failed"
        : isPayAtVenue
        ? "is-venue"
        : "is-pending";

    if (isSelectMode) {
      stickyBarHtml = `
        <div class="modal-sticky-bar">
          <div>
            <div style="font-size:0.74rem;opacity:0.88">${esc(formatHumanDate(m.date))} · ${esc(activeCourt?.name || "")} · ${esc(bookedRangeLabel)} · <span id="sticky-hold-timer">⏱ 05:00</span></div>
            <strong style="font-size:1.1rem">₹${slotBasePrice} (${m.durationMins} min)</strong>
          </div>
          <button type="button" class="btn btn-primary" onclick="setVenueModalStep('review')">5. Review Booking →</button>
        </div>
      `;
    } else if (isReviewMode) {
      stepContentHtml = `
        <div class="split-box" id="modal-step-5-review">
          <div class="step-head-bar">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <button type="button" class="btn-ghost-sm" onclick="setVenueModalStep('select', 'modal-step-3')">${esc(t("edit_slot_btn"))}</button>
              <div class="section-label" style="margin:0">5. Review Booking Details</div>
            </div>
            <span class="hold-pill" id="hold-timer-display">Held 05:00</span>
          </div>

          ${dupWarningHtml}

          <div class="review-summary-card" aria-label="Booking summary">
            <div class="rsc-top-bar">
              <div>
                <div class="rsc-lbl">Selected Venue</div>
                <strong style="font-size:0.98rem">${esc(v.name)}</strong>
                <div class="muted sm">${esc(v.area)}, ${esc(v.city)}${sp.nearby_landmarks ? ` · Near ${esc(sp.nearby_landmarks)}` : ""}</div>
              </div>
              <span class="pay-status-pill ${payStatusCls}">${esc(payStatusText)}</span>
            </div>

            <div class="rsc-grid">
              <div class="rsc-item">
                <span class="rsc-lbl">Date</span>
                <strong>${esc(formatHumanDate(m.date))}</strong>
              </div>
              <div class="rsc-item">
                <span class="rsc-lbl">Pitch / Court</span>
                <strong>${esc(activeCourt?.name || "Main Pitch")}</strong>
              </div>
              <div class="rsc-item">
                <span class="rsc-lbl">Time Slot</span>
                <strong>${esc(bookedRangeLabel)}</strong>
              </div>
              <div class="rsc-item">
                <span class="rsc-lbl">Booking Duration</span>
                <strong>${esc(durationLabel)} (${m.durationMins} min)</strong>
              </div>
            </div>

            <div class="squad-inline-row">
              <div>
                <span class="rsc-lbl">Squad Size (Cost Split Reference)</span>
                <div class="muted sm">${m.playersCount} players · ~₹${perPlayer}/player</div>
              </div>
              <div class="stepper-box" style="min-width:132px">
                <button type="button" class="stepper-btn" onclick="stepPlayers(-1)">-</button>
                <strong>${m.playersCount}</strong>
                <button type="button" class="stepper-btn" onclick="stepPlayers(1, ${maxP})">+</button>
              </div>
            </div>
          </div>

          <div class="price-breakdown-card" aria-label="Price, taxes and fees breakdown">
            <div class="pb-header">
              <strong>Transparent Fare &amp; Tax Breakdown</strong>
              <span class="pb-badge">${isPayAtVenue ? "Pay ₹0 Online" : "Zero Hidden Fees"}</span>
            </div>
            <div class="pb-row">
              <div>
                <span>Facility Slot (${esc(durationLabel)})</span>
                <div class="pb-sub">${m.selectedSlot.is_peak ? "Peak evening floodlight pricing" : "Standard session pricing"}</div>
              </div>
              <strong>₹${slotBasePrice}</strong>
            </div>
            <div class="pb-row">
              <div>
                <span>Taxes &amp; GST</span>
                <div class="pb-sub">All venue tariffs are GST-inclusive (0% extra tax at checkout)</div>
              </div>
              <strong class="pb-free">Included (₹0)</strong>
            </div>
            <div class="pb-row">
              <div>
                <span>Platform &amp; Convenience Fee</span>
                <div class="pb-sub">${convFee === 0 ? "Waived — covers UPI/Razorpay checkout &amp; instant QR pass" : "Gateway verification &amp; instant digital QR pass fee"}</div>
              </div>
              <strong class="${convFee === 0 ? "pb-free" : ""}">${convFee === 0 ? "₹0 (Free)" : `₹${convFee}`}</strong>
            </div>
            <div class="pb-row">
              <div>
                <span>Additional Venue Charges</span>
                <div class="pb-sub">Floodlights, RO drinking water &amp; parking included; optional gear rent at venue</div>
              </div>
              <strong class="pb-free">₹0 online</strong>
            </div>
            ${
              dueAtVenue > 0
                ? `<div class="pb-row">
                     <div>
                       <span>Balance Due at Turf Counter</span>
                       <div class="pb-sub">Settled via cash or UPI when arriving at ${esc(v.name)}</div>
                     </div>
                     <strong>₹${dueAtVenue}</strong>
                   </div>`
                : ""
            }
            <div class="pb-row pb-total">
              <div>
                <span>${isPayAtVenue ? "Final Payable Online Now" : "Final Payable Before Payment"}</span>
                <div class="pb-sub">${isPayAtVenue ? `Total facility charge ₹${slotBasePrice} payable at venue` : "Final total including all taxes and fees"}</div>
              </div>
              <strong class="pb-total-amt">₹${totalPayNow}</strong>
            </div>
          </div>

          <div class="policy-card-stack">
            <div class="rsc-refund ${refundInfo.isPastCutoff ? "is-late" : ""}">
              <span class="rsc-refund-badge">${esc(t("refund_deadline_label"))}</span>
              <span>${esc(refundInfo.summary)}</span>
            </div>
            <div class="policy-box" style="margin:0">
              <strong>Venue Cancellation Policy:</strong> ${esc(v.cancellation_policy)}.
            </div>
          </div>

          <div class="review-cta-bar">
            <button type="button" class="btn btn-outline" onclick="setVenueModalStep('select', 'modal-step-4')">← Adjust Duration</button>
            <button type="button" class="btn btn-primary" onclick="setVenueModalStep('payment')">6. Continue to Payment (₹${totalPayNow}) →</button>
          </div>
        </div>
      `;

      stickyBarHtml = `
        <div class="modal-sticky-bar">
          <div>
            <div style="font-size:0.74rem;opacity:0.88">${esc(bookedRangeLabel)} · ${m.durationMins}m · <span id="sticky-hold-timer">⏱ 05:00</span></div>
            <strong style="font-size:1.1rem">${isPayAtVenue ? `Pay ₹${slotBasePrice} at Venue` : `Final Total ₹${totalPayNow}`}</strong>
          </div>
          <button type="button" class="btn btn-primary" onclick="setVenueModalStep('payment')">6. Payment →</button>
        </div>
      `;
    } else if (isPaymentMode) {
      if (m.payState === "processing") {
        stepContentHtml = `
          <div class="split-box pay-loading-box" id="modal-step-6-payment" role="status" aria-live="polite">
            <div class="pay-spinner" aria-hidden="true"></div>
            <span class="pay-status-pill is-processing">PROCESSING PAYMENT</span>
            <h3 style="margin:6px 0 4px">Securing Your Slot via ${esc(m.paymentMethod)}</h3>
            <p class="muted sm" style="margin:0">Locking ${esc(bookedRangeLabel)} (${m.durationMins} min) for ₹${totalPayNow}. Do not close or tap back while verifying payment.</p>
          </div>
        `;
        stickyBarHtml = `
          <div class="modal-sticky-bar">
            <div>
              <div style="font-size:0.74rem;opacity:0.88">${esc(bookedRangeLabel)} · ${m.durationMins}m</div>
              <strong style="font-size:1.08rem">Processing ₹${totalPayNow}...</strong>
            </div>
            <button type="button" class="btn btn-primary" disabled>Processing...</button>
          </div>
        `;
      } else {
        const currentGuestName = m.pendingGuestName || "";
        const currentGuestPhone = m.pendingGuestPhone || "";
        const guestOtpGateHtml = !state.user
          ? `
            <div class="policy-box" style="border-color:var(--success-border);background:var(--success-soft)">
              <strong>Quick Phone Verification (No Password Needed)</strong>
              <div class="muted sm" style="margin-bottom:8px">Verify your mobile in 1 tap so your instant QR pass &amp; booking alert reach you.</div>
              <div class="form-row">
                <label>Player Name <input type="text" id="cust-name" value="${esc(currentGuestName)}" oninput="state.bookingModal.pendingGuestName=this.value" placeholder="Your full name" required /></label>
                <label>10-Digit Mobile <input type="tel" id="cust-phone" value="${esc(currentGuestPhone)}" oninput="state.bookingModal.pendingGuestPhone=this.value" placeholder="9826011223" maxlength="10" required /></label>
              </div>
              ${
                m.inlineOtpSent
                  ? `<div class="form-row" style="margin-top:8px">
                       <label>Enter 4-Digit SMS OTP <input type="text" id="inline-otp-code" value="${esc(m.inlineOtpCode || "")}" placeholder="1234" maxlength="4" /></label>
                       <div style="display:flex;align-items:flex-end"><button type="button" class="btn btn-primary" style="width:100%" ${m.isSubmitting ? "disabled" : ""} onclick="verifyInlineOtpAndPay()">Verify OTP &amp; Pay ₹${totalPayNow}</button></div>
                     </div>`
                  : `<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">
                       <button type="button" class="btn btn-primary" ${m.isSubmitting ? "disabled" : ""} onclick="sendInlineOtp()">Send OTP &amp; Continue</button>
                       <button type="button" class="btn btn-outline" ${m.isSubmitting ? "disabled" : ""} onclick="submitVenueBooking(true)">Express Guest Pay</button>
                     </div>`
              }
            </div>
          `
          : `
            <div class="form-row">
              <label>Player Name <input type="text" id="cust-name" value="${esc(m.pendingGuestName || state.user?.name || "")}" oninput="state.bookingModal.pendingGuestName=this.value" placeholder="Your full name" required /></label>
              <label>Mobile (for QR Pass &amp; Alerts) <input type="tel" id="cust-phone" value="${esc(m.pendingGuestPhone || state.user?.phone || "")}" oninput="state.bookingModal.pendingGuestPhone=this.value" placeholder="98260XXXXX" required /></label>
            </div>
          `;

        const errorAlertHtml =
          m.payState === "failed"
            ? `<div class="pay-error-box" role="alert">
                 <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
                   <strong>Payment Did Not Complete</strong>
                   <span class="pay-status-pill is-failed">Hold Still Active</span>
                 </div>
                 <p class="sm" style="margin:6px 0 10px">${esc(m.payError || "Your payment request timed out or was cancelled. No amount was charged.")}</p>
                 <div style="display:flex;gap:8px;flex-wrap:wrap">
                   <button type="button" class="btn btn-primary" ${m.isSubmitting ? "disabled" : ""} onclick="retryVenuePayment()">↻ Retry Payment (₹${totalPayNow})</button>
                   <button type="button" class="btn btn-outline" onclick="setPayMethod('${pilot ? "Pay at Venue (Cash / Counter UPI)" : "Card / Netbanking"}')">Try Another Method</button>
                 </div>
               </div>`
            : "";

        stepContentHtml = `
          <div class="split-box" id="modal-step-6-payment">
            <div class="step-head-bar">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                <button type="button" class="btn-ghost-sm" onclick="setVenueModalStep('review')">← Back to Review</button>
                <div class="section-label" style="margin:0">6. Complete Payment</div>
              </div>
              <span class="hold-pill" id="hold-timer-display">Held 05:00</span>
            </div>

            ${dupWarningHtml}
            ${errorAlertHtml}

            <div class="pay-order-banner">
              <div style="min-width:0">
                <div class="rsc-lbl">${esc(v.name)} · ${esc(activeCourt?.name || "Pitch")}</div>
                <strong>${esc(formatHumanDate(m.date))} · ${esc(bookedRangeLabel)} (${m.durationMins} min)</strong>
                <div class="muted sm">Taxes &amp; GST included · ${convFee === 0 ? "₹0 platform fee" : `₹${convFee} convenience fee`}</div>
              </div>
              <div class="pay-order-amt">
                <span class="pay-status-pill ${payStatusCls}">${esc(payStatusText)}</span>
                <strong>${isPayAtVenue ? `₹0 Now` : `₹${totalPayNow}`}</strong>
                ${dueAtVenue > 0 ? `<small class="muted">+ ₹${dueAtVenue} at turf</small>` : ""}
              </div>
            </div>

            ${
              isPayAtVenue
                ? `<div class="policy-box" style="margin:0;border-color:var(--success-border);background:var(--success-soft)">
                     <strong>Pay at Turf Counter (₹0 Online Now)</strong>
                     <div class="muted sm">Lock this slot online for free and settle ₹${slotBasePrice} by cash or UPI directly at ${esc(v.name)}.</div>
                   </div>`
                : `<div class="opt-card">
                     <span class="opt-label">Choose Payment Schedule</span>
                     <div class="payment-tabs">
                       <button type="button" class="pay-tab ${m.payMode === "full" ? "active" : ""}" onclick="setPayMode('full')">Full Now (₹${slotBasePrice})</button>
                       <button type="button" class="pay-tab ${m.payMode === "advance" ? "active" : ""}" onclick="setPayMode('advance')">25% Advance (₹${advanceSlotPay} now · ₹${dueAtVenue} at venue)</button>
                     </div>
                   </div>`
            }

            ${guestOtpGateHtml}

            <div class="section-label" style="margin:4px 0 0">Select Payment Method <span class="muted" style="font-weight:600;text-transform:none">(🔒 Secured Checkout)</span></div>
            <div class="payment-tabs">
              ${payMethods
                .map((pm) => `<button type="button" class="pay-tab ${m.paymentMethod === pm ? "active" : ""}" onclick="setPayMethod('${esc(pm)}')">${esc(pm)}</button>`)
                .join("")}
            </div>

            ${
              isDirectUpi
                ? `<div class="direct-upi-box">
                     <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
                       <div>
                         <div class="muted sm">Pay directly to ${esc(v.owner_name || v.name)} (₹0 fee)</div>
                         <strong>UPI ID: <code>${esc(ownerUpi)}</code></strong>
                       </div>
                       <div style="display:flex;gap:6px;flex-wrap:wrap">
                         <button type="button" class="btn btn-outline" onclick="copyUpiId('${esc(ownerUpi)}')">Copy UPI</button>
                         <a class="btn btn-primary" href="${buildUpiDeepLink({ upiId: ownerUpi, payeeName: v.name, amount: totalPayNow, note: `PlayPass ${m.date}` })}">📲 Open UPI App (₹${totalPayNow})</a>
                       </div>
                     </div>
                     <label style="margin-top:8px">UPI Transaction / UTR Reference (Optional)
                       <input type="text" id="direct-utr-ref" placeholder="e.g. 432198 (last 6 digits after paying)" />
                     </label>
                   </div>`
                : ""
            }

            <div class="rzp-trust-bar">
              <span>🔒 <strong>${isPayAtVenue ? "Instant Slot Lock" : esc(t("pay_razorpay_cta"))}</strong> · Verified Pass · Protected against double-charge</span>
              <button type="button" class="btn btn-primary rzp-inline-cta" ${m.isSubmitting || Boolean(exactDup) ? "disabled" : ""} onclick="submitVenueBooking()">${isPayAtVenue ? "Reserve Slot (₹0 Now) →" : `${esc(t("pay_razorpay_cta"))} (₹${totalPayNow})`}</button>
            </div>
          </div>
        `;

        const stickyCtaLabel = isPayAtVenue
          ? "Reserve Slot (Pay at Venue) →"
          : isDirectUpi
          ? `Confirm & Send Pass (₹${totalPayNow}) →`
          : `Pay ₹${totalPayNow} Now →`;

        stickyBarHtml = `
          <div class="modal-sticky-bar">
            <div>
              <div style="font-size:0.74rem;opacity:0.88">${esc(bookedRangeLabel)} · ${m.durationMins}m · <span id="sticky-hold-timer">⏱ 05:00</span></div>
              <strong style="font-size:1.12rem">${isPayAtVenue ? `Pay ₹${slotBasePrice} at Venue` : `Total ₹${totalPayNow}`}</strong>
            </div>
            <button type="button" class="btn btn-primary" ${m.isSubmitting || Boolean(exactDup) ? "disabled" : ""} onclick="submitVenueBooking()">${stickyCtaLabel}</button>
          </div>
        `;
      }
    }
  }

  if (isSelectMode && !m.selectedSlot) {
    stickyBarHtml = `
      <div class="modal-sticky-bar modal-sticky-bar-prompt">
        <div>
          <div style="font-size:0.75rem;opacity:0.86">${esc(formatHumanDate(m.date))} · ${esc(activeCourt?.name || "Pitch")}</div>
          <strong style="font-size:1.02rem">From ₹${esc(v.price_per_hour)}/hr</strong>
        </div>
        <button type="button" class="btn btn-dark" onclick="scrollToModalStep('modal-step-3')">${esc(t("choose_time_cta"))}</button>
      </div>
    `;
  }

  const slotSelected = Boolean(m.selectedSlot);
  const currentStepNum = isConfirmed ? 7 : isPaymentMode ? 6 : isReviewMode ? 5 : slotSelected ? 4 : 3;
  const currentStepLabel = isConfirmed
    ? "Booking Confirmed"
    : isPaymentMode
    ? "Complete Payment"
    : isReviewMode
    ? "Review Details & Taxes"
    : slotSelected
    ? "Choose Duration & Proceed"
    : "Choose Available Time Slot";

  const step7Items = [
    { num: 1, label: t("step_venue"), done: true, active: false, disabled: isConfirmed, click: "setVenueModalStep('select', 'modal-step-1-venue')" },
    { num: 2, label: t("step_date"), done: Boolean(m.date), active: false, disabled: isConfirmed, click: "setVenueModalStep('select', 'modal-step-2-date')" },
    { num: 3, label: t("step_time"), done: slotSelected, active: isSelectMode && !slotSelected, disabled: isConfirmed, click: "setVenueModalStep('select', 'modal-step-3')" },
    { num: 4, label: t("step_duration"), done: slotSelected && !isSelectMode, active: isSelectMode && slotSelected, disabled: !slotSelected || isConfirmed, click: "setVenueModalStep('select', 'modal-step-4')" },
    { num: 5, label: t("step_review"), done: isPaymentMode || isConfirmed, active: isReviewMode, disabled: !slotSelected || isConfirmed, click: "setVenueModalStep('review')" },
    { num: 6, label: t("step_pay"), done: isConfirmed, active: isPaymentMode, disabled: !slotSelected || isConfirmed, click: "setVenueModalStep('payment')" },
    { num: 7, label: t("step_confirmed"), done: isConfirmed, active: isConfirmed, disabled: !isConfirmed, click: "" },
  ];

  const stepperHtml = `
    <div class="booking-progress-wrap">
      <div class="booking-progress-head">
        <span class="booking-step-pill">Step ${currentStepNum} of 7</span>
        <strong>${esc(currentStepLabel)}</strong>
      </div>
      <div class="booking-stepper booking-stepper-7" role="navigation" aria-label="7-step booking progress">
        ${step7Items
          .map(
            (st) => `
          <button type="button" class="bstep ${st.done ? "done" : ""} ${st.active ? "active" : ""}" ${st.disabled ? "disabled" : st.click ? `onclick="${st.click}"` : ""}>
            <span class="bstep-num">${st.done && !st.active ? "✓" : st.num}</span>
            <span class="bstep-lbl">${esc(st.label)}</span>
          </button>`
          )
          .join("")}
      </div>
    </div>
  `;

  const selectedSlotSpotlightHtml = (() => {
    if (!m.selectedSlot) {
      return `
        <div class="selected-slot-banner is-empty">
          <div>
            <strong>No slot selected yet</strong>
            <div class="muted sm">Tap any open slot above to hold it for 5 minutes and see duration pricing.</div>
          </div>
        </div>
      `;
    }
    const selCan90 = Boolean(m.selectedSlot.can_90min);
    const selCan120 = Boolean(m.selectedSlot.can_120min);
    const activeDur = m.durationMins === 120 && selCan120 ? 120 : m.durationMins === 90 && selCan90 ? 90 : 60;
    const selPrice =
      activeDur === 120 && m.selectedSlot.price_120min
        ? m.selectedSlot.price_120min
        : activeDur === 90 && m.selectedSlot.price_90min
        ? m.selectedSlot.price_90min
        : m.selectedSlot.price;
    const selRange = formatSlotRangeJS(m.selectedSlot.slot_time, activeDur);
    return `
      <div class="selected-slot-banner is-selected" role="status">
        <div>
          <div class="ssb-top">
            <span class="ssb-pill">✓ Selected Slot</span>
            <span class="hold-pill" id="selected-hold-timer">⏱ Held 05:00</span>
          </div>
          <strong>${esc(selRange)} · ${esc(activeCourt?.name || "Pitch")}</strong>
          <div class="muted sm">${esc(formatHumanDate(m.date))} · ${activeDur} min session</div>
        </div>
        <div class="ssb-price">
          <span>Session Price</span>
          <strong>₹${selPrice}</strong>
        </div>
      </div>
    `;
  })();

  const durationStepHtml = (() => {
    if (!m.selectedSlot) {
      return `
        <div id="modal-step-4" class="duration-section">
          <div class="section-label">4. Select Booking Duration</div>
          <div class="duration-locked-card" onclick="scrollToModalStep('modal-step-3')">
            <span>Select a time slot in Step 3 above to unlock 60 min, 90 min &amp; 120 min options with instant pricing.</span>
            <strong>Pick Slot ↑</strong>
          </div>
        </div>
      `;
    }
    const dCan90 = Boolean(m.selectedSlot.can_90min);
    const dCan120 = Boolean(m.selectedSlot.can_120min);
    const dur60 = m.selectedSlot.price;
    const dur90 = m.selectedSlot.price_90min;
    const dur120 = m.selectedSlot.price_120min;
    const activeDur = m.durationMins === 120 && dCan120 ? 120 : m.durationMins === 90 && dCan90 ? 90 : 60;
    const activeDurPrice = activeDur === 120 && dur120 ? dur120 : activeDur === 90 && dur90 ? dur90 : dur60;
    return `
      <div id="modal-step-4" class="duration-section">
        <div class="section-label">4. Select Booking Duration <span class="muted" style="font-weight:600;text-transform:none">(Updates end time &amp; total price instantly)</span></div>
        <div class="duration-cards-grid">
          <button type="button" class="dur-card ${activeDur === 60 ? "active" : ""}" onclick="setModalDuration(60)">
            <div class="dur-top"><strong>60 min</strong><span>1 Hour</span></div>
            <div class="dur-range">${esc(formatSlotRangeJS(m.selectedSlot.slot_time, 60))}</div>
            <div class="dur-price">₹${dur60}</div>
          </button>
          <button type="button" class="dur-card ${activeDur === 90 ? "active" : ""}" ${dCan90 ? `onclick="setModalDuration(90)"` : "disabled"}>
            <div class="dur-top"><strong>90 min</strong><span>1.5 Hours</span></div>
            <div class="dur-range">${dCan90 ? esc(formatSlotRangeJS(m.selectedSlot.slot_time, 90)) : "Next slot unavailable"}</div>
            <div class="dur-price">${dCan90 ? `₹${dur90}` : "Unavailable"}</div>
          </button>
          <button type="button" class="dur-card ${activeDur === 120 ? "active" : ""}" ${dCan120 ? `onclick="setModalDuration(120)"` : "disabled"}>
            <div class="dur-top"><strong>120 min</strong><span>2 Hours</span></div>
            <div class="dur-range">${dCan120 ? esc(formatSlotRangeJS(m.selectedSlot.slot_time, 120)) : "Next hour unavailable"}</div>
            <div class="dur-price">${dCan120 ? `₹${dur120}` : "Unavailable"}</div>
          </button>
        </div>
        <div class="duration-proceed-row">
          <div class="muted sm">Selected: <strong>${activeDur} min</strong> (${esc(formatSlotRangeJS(m.selectedSlot.slot_time, activeDur))}) · <strong>₹${activeDurPrice}</strong></div>
          <button type="button" class="btn btn-primary" onclick="setVenueModalStep('review')">5. Review Details &amp; Taxes →</button>
        </div>
      </div>
    `;
  })();

  const selectPhaseHtml = `
    <div id="modal-step-1-venue" class="step-venue-card">
      <div class="step-venue-head">
        <div>
          <div class="section-label" style="margin:0 0 2px">1. Selected Venue &amp; Pitch</div>
          <div class="step-venue-title">${esc(v.name)} <span class="muted sm">· ${esc(v.area)}, ${esc(v.city)}</span></div>
        </div>
        <button type="button" class="btn-ghost-sm" onclick="closeModal()">Change Venue</button>
      </div>
      <div class="court-tabs" id="modal-step-2">${courtsHtml}</div>
    </div>

    <div id="modal-step-2-date">
      <div class="studio-label-row" style="margin-top:8px">
        <div class="section-label" style="margin:0">2. Select Date</div>
        <span class="swipe-hint" data-i18n="swipe_hint">${esc(t("swipe_hint"))}</span>
      </div>
      <div class="date-strip-wrap" style="margin-bottom:10px">
        <div class="date-strip-scroller">
          <button type="button" class="strip-chevron-btn" data-strip-scroll="-1" aria-label="Scroll dates left" onclick="scrollDateStrip(this, -1)">‹</button>
          <div class="date-strip" style="padding:2px 1px" onscroll="updateStripChevronState(this)">${datePillsHtml}</div>
          <button type="button" class="strip-chevron-btn" data-strip-scroll="1" aria-label="Scroll dates right" onclick="scrollDateStrip(this, 1)">›</button>
        </div>
        <div class="calendar-anchor">
          <button type="button" class="custom-date-btn modal-cal-trigger" aria-label="Open full month calendar" onclick="event.stopPropagation(); toggleCalendarPopover('modal', this)" title="Open full month calendar">
            <span>📅</span>
            <small>${esc(t("month"))}</small>
          </button>
        </div>
      </div>
    </div>

    <div id="modal-step-3">
      <div class="section-label">3. Select Available Time Slot <span class="muted" style="font-weight:600;text-transform:none">(Peak: 6–10 PM)</span></div>
      <div class="slot-legend">
        <span class="legend-item"><span class="dot dot-avail"></span> ✓ ${esc(t("available"))}</span>
        <span class="legend-item"><span class="dot dot-sel"></span> Selected</span>
        <span class="legend-item"><span class="dot dot-booked"></span> ✕ ${esc(t("booked"))}</span>
        <span class="legend-item"><span class="dot dot-open" style="background:#3b82f6"></span> 🔒 ${esc(t("reserved_venue"))}</span>
        <span class="legend-item"><span class="dot dot-blocked"></span> — Not Available</span>
      </div>
      <div class="slots-grid">${slotsHtml}</div>
      ${selectedSlotSpotlightHtml}
    </div>

    ${durationStepHtml}
  `;

  const bookTabHtml = `
    ${stepperHtml}
    ${isSelectMode ? selectPhaseHtml : stepContentHtml}
  `;

  const detailsTabHtml = `
    <p class="sm muted" style="margin:0 0 12px">${esc(v.description)}</p>

    <div class="location-map-card">
      <div>
        <strong style="font-size:0.9rem">📍 ${esc(v.distance_km)} km away (~${esc(v.travel_mins)} min drive) · ${esc(v.area)}, ${esc(v.city)}</strong>
        <div class="muted sm">Landmark: ${esc(sp.nearby_landmarks || v.area)}</div>
      </div>
      <a class="btn btn-outline" href="https://www.google.com/maps/search/?api=1&query=${mapsQuery}" target="_blank" rel="noopener">Open in Google Maps ↗</a>
    </div>

    <div class="section-label">${esc(v.sport)} Pitch &amp; Court Specifications</div>
    <div class="detail-specs-grid">
      <div class="detail-spec-box"><span>Pricing (Off-Peak / Peak)</span><strong>₹${v.price_per_hour} / ₹${v.peak_price_per_hour} per hr</strong></div>
      ${sportSpecsHtml}
    </div>

    <div class="section-label">Venue Amenities</div>
    <div class="facility-tiles-grid">${facilitiesHtml}</div>

    <div class="rain-policy-box">
      <strong>☔ Weather &amp; Rain Policy:</strong> ${esc(sp.rain_policy || "100% free reschedule if rain interrupts play.")}
    </div>

    <div class="owner-chat-card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
        <div>
          <strong style="font-size:0.86rem">Have a question? Contact ${esc(v.owner_name)}</strong>
          <div class="muted sm">Venue Helpline: <code>${esc(v.owner_phone)}</code></div>
        </div>
        <a class="btn btn-outline" href="tel:${esc(v.owner_phone)}">📞 Call Owner</a>
      </div>
      <div class="inline-form" style="margin-top:0">
        <input type="text" id="owner-question-input" placeholder="Ask about turf shoes, rain status, or group rates..." />
        <button type="button" class="btn btn-dark" onclick="askVenueOwner(${v.id})">Send Message</button>
      </div>
    </div>

    <div class="reviews-box">
      <strong style="font-size:0.86rem">Verified Player Ratings &amp; Reviews (${esc(v.reviews_count)})</strong>
      ${reviewsHtml}
    </div>
  `;

  const gallerySlides = [
    { label: `🏟️ Turf & Lights (${v.turf_size})`, img: v.image_url, sub: `${v.surface_spec} · ${v.lighting_spec}` },
    { label: `🅿️ Parking & Entry`, img: "/static/images/venue-parking.jpg", sub: v.parking_info || fac.parking_2w_4w || "Free on-site 2W & 4W parking" },
    { label: `🚿 Washrooms & Lounge`, img: "/static/images/venue-washrooms.jpg", sub: `${fac.washrooms_changing || "Clean washrooms"} · ${fac.drinking_water || "RO Water"}` },
  ];
  const activeSlide = gallerySlides[m.galleryIdx || 0];
  const sportEmoji = SPORT_ICONS[v.sport] || "🏟️";

  const selectedRangeShort = m.selectedSlot
    ? formatSlotRangeJS(m.selectedSlot.slot_time, m.durationMins)
    : t("choose_time_cta");

  const isModalFav = getPlayerProfile().favorite_venue_ids.includes(Number(v.id));
  showModal(`
    <div class="modal-sticky-venue">
      <img src="${esc(v.image_url)}" alt="${esc(v.name)} — ${esc(v.sport)} venue in ${esc(v.area)}" />
      <div class="modal-sticky-venue-meta">
        <div class="msv-top">
          <strong>${esc(v.name)}</strong>
          <button type="button" class="card-fav-btn ${isModalFav ? "is-fav" : ""}" style="width:26px;height:26px;font-size:12px" aria-label="${isModalFav ? "Remove from favorites" : "Save venue to favorites"}" onclick="event.stopPropagation();toggleFavoriteVenue(${v.id})">${isModalFav ? "♥" : "♡"}</button>
          <span class="rating-pill" style="padding:2px 8px;font-size:0.71rem">★ ${esc(v.rating)} (${esc(v.reviews_count)})</span>
          <span class="verified-badge-wrap verified-badge-modal">
            <button type="button" class="verified-pill-btn" aria-expanded="false" aria-describedby="modal-verified-tip" onclick="toggleVerifiedTooltip(this, event)">
              ✓ ${esc(t("verified_badge"))} <span class="v-info-i" aria-hidden="true">ⓘ</span>
            </button>
            <span class="pp-tooltip pp-tooltip-modal" id="modal-verified-tip" role="tooltip">${esc(t("verified_tooltip"))}</span>
          </span>
        </div>
        <div class="msv-sub">${esc(v.area)}, ${esc(v.city)} · ${esc(formatHumanDate(m.date))} · ${esc(activeCourt?.name || "")} · <span class="msv-slot">${esc(selectedRangeShort)}</span></div>
      </div>
    </div>

    <div class="modal-hero modal-hero-compact">
      <img src="${esc(activeSlide.img)}" alt="${esc(v.name)} — ${esc(activeSlide.label)}" />
      <div class="modal-hero-scrim">
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <span class="tag">${esc(v.sport)}</span>
          <span class="rating-pill">★ ${esc(v.rating)} (${esc(v.reviews_count)} ${esc(t("reviews_word"))})</span>
          <span class="tag">📍 ${esc(v.distance_km)} km · ~${esc(v.travel_mins)} min</span>
        </div>
        <div class="modal-gallery-bar">
          <button type="button" class="gallery-arrow" onclick="cycleGallery(-1)" aria-label="Previous venue photo">‹</button>
          <div class="gallery-caption">${esc(activeSlide.label)} · <span style="opacity:0.85">${esc(activeSlide.sub)}</span></div>
          <button type="button" class="gallery-arrow" onclick="cycleGallery(1)" aria-label="Next venue photo">›</button>
        </div>
        <div class="modal-title-row">
          <div class="modal-sport-emblem" aria-hidden="true">${sportEmoji}</div>
          <div>
            <h2 style="margin:0">${esc(v.name)}</h2>
            <div class="modal-sub-light">${esc(v.area)}, ${esc(v.city)} · Open ${esc(v.open_hours)}</div>
          </div>
        </div>
      </div>
    </div>

    <div class="modal-content">
      <div class="modal-tabs" role="tablist" aria-label="Venue sections">
        <button type="button" role="tab" aria-selected="${m.activeTab === "book" ? "true" : "false"}" class="modal-tab-btn ${m.activeTab === "book" ? "active" : ""}" onclick="switchVenueModalTab('book')">${esc(t("tab_book_slot"))}</button>
        <button type="button" role="tab" aria-selected="${m.activeTab === "details" ? "true" : "false"}" class="modal-tab-btn ${m.activeTab === "details" ? "active" : ""}" onclick="switchVenueModalTab('details')">${esc(t("tab_details"))}</button>
      </div>

      ${m.activeTab === "book" ? bookTabHtml : detailsTabHtml}
    </div>
    ${m.activeTab === "book" ? stickyBarHtml : ""}
  `, { preserveScroll: true });
  requestAnimationFrame(() => {
    const modalStrip = document.querySelector("#modal-step-2-date .date-strip");
    if (modalStrip) updateStripChevronState(modalStrip);
  });
  if (m.holdExpiresAt && m.payState !== "confirmed") startHoldCountdown();
}

window.scrollToModalStep = (targetSelectorOrId, smooth = true) => {
  const sheet = document.getElementById("modal-sheet");
  const el = document.getElementById(targetSelectorOrId) || document.querySelector(targetSelectorOrId);
  if (!sheet || !el) return;
  const stickyH = document.querySelector(".modal-sticky-venue")?.offsetHeight || 68;
  const sheetRect = sheet.getBoundingClientRect();
  const elRect = el.getBoundingClientRect();
  const nextTop = Math.max(0, sheet.scrollTop + (elRect.top - sheetRect.top) - stickyH - 12);
  sheet.scrollTo({ top: nextTop, behavior: smooth ? "smooth" : "instant" });
};

window.setVenueModalStep = async (step, scrollTargetId = null) => {
  const m = state.bookingModal;
  if (!m || m.payState === "confirmed") return;
  if ((step === "review" || step === "payment") && !m.selectedSlot) {
    window.scrollToModalStep("modal-step-3");
    showToast("Please pick an available time slot first.");
    return;
  }
  m.modalStep = step === "payment" ? "payment" : step === "review" ? "review" : "select";
  if (m.modalStep !== "payment" && m.payState === "failed") {
    m.payState = "ready";
    m.payError = "";
  }
  await refreshVenueModalSlots(true);
  const target =
    scrollTargetId ||
    (m.modalStep === "payment"
      ? "modal-step-6-payment"
      : m.modalStep === "review"
      ? "modal-step-5-review"
      : ".booking-progress-wrap");
  requestAnimationFrame(() => window.scrollToModalStep(target));
};

window.switchVenueModalTab = async (tab) => {
  state.bookingModal.activeTab = tab;
  await refreshVenueModalSlots();
};

window.selectModalDate = async (iso) => {
  state.bookingModal.date = iso;
  state.bookingModal.selectedSlot = null;
  state.bookingModal.modalStep = "select";
  state.bookingModal.payState = "ready";
  state.bookingModal.payError = "";
  await refreshVenueModalSlots();
};

window.selectModalCourt = async (courtId) => {
  state.bookingModal.courtId = courtId;
  state.bookingModal.selectedSlot = null;
  state.bookingModal.modalStep = "select";
  state.bookingModal.payState = "ready";
  state.bookingModal.payError = "";
  await refreshVenueModalSlots();
};

window.selectModalSlot = async (slotTime) => {
  const m = state.bookingModal;
  if (!m || m.isSubmitting || m.payState === "confirmed") return;
  const activeCourt = m.slotsData.find((c) => c.id === m.courtId);
  const picked = activeCourt?.slots.find((s) => s.slot_time === slotTime);
  if (!picked || picked.status !== "available" || isSlotPassedNow(m.date, picked.slot_time)) {
    if (picked && isSlotPassedNow(m.date, picked.slot_time)) {
      showToast("That time has already passed today.");
      await refreshVenueModalSlots(true);
    }
    return;
  }
  let dur = m.durationMins || 60;
  if (dur === 120 && !picked.can_120min) dur = picked.can_90min ? 90 : 60;
  if (dur === 90 && !picked.can_90min) dur = 60;
  try {
    const holdRes = await api("/api/slots/hold", {
      method: "POST",
      body: JSON.stringify({
        court_id: m.courtId,
        booking_date: m.date,
        slot_time: slotTime,
        duration_mins: dur,
        session_id: state.sessionId,
      }),
    });
    m.durationMins = dur;
    m.durationChosen = true;
    m.selectedSlot = picked;
    m.holdExpiresAt = holdRes.expires_at;
    m.payState = "ready";
    m.payError = "";
    await refreshVenueModalSlots(true);
    requestAnimationFrame(() => window.scrollToModalStep("modal-step-4"));
  } catch (err) {
    showToast(err.message);
    await refreshVenueModalSlots();
  }
};

window.setPayMethod = async (pm) => {
  const m = state.bookingModal;
  if (!m || m.isSubmitting) return;
  const nEl = document.getElementById("cust-name");
  const pEl = document.getElementById("cust-phone");
  if (nEl) m.pendingGuestName = nEl.value;
  if (pEl) m.pendingGuestPhone = pEl.value;
  m.paymentMethod = pm;
  m.payState = "ready";
  m.payError = "";
  state.lastPayMethod = pm;
  try {
    localStorage.setItem("playpass_last_pay", pm);
  } catch (e) {}
  await refreshVenueModalSlots(true);
};

window.setModalDuration = async (mins) => {
  const m = state.bookingModal;
  if (!m || m.isSubmitting) return;
  m.durationMins = mins;
  m.durationChosen = true;
  if (m.selectedSlot) {
    try {
      const holdRes = await api("/api/slots/hold", {
        method: "POST",
        body: JSON.stringify({
          court_id: m.courtId,
          booking_date: m.date,
          slot_time: m.selectedSlot.slot_time,
          duration_mins: mins,
          session_id: state.sessionId,
        }),
      });
      m.holdExpiresAt = holdRes.expires_at;
    } catch (err) {
      showToast(err.message);
    }
  }
  await refreshVenueModalSlots(true);
};

window.stepPlayers = async (delta, maxP = 24) => {
  const next = Math.max(1, Math.min(maxP, (state.bookingModal.playersCount || 10) + delta));
  state.bookingModal.playersCount = next;
  await refreshVenueModalSlots(true);
};

window.setPayMode = async (mode) => {
  const m = state.bookingModal;
  if (!m || m.isSubmitting) return;
  const nEl = document.getElementById("cust-name");
  const pEl = document.getElementById("cust-phone");
  if (nEl) m.pendingGuestName = nEl.value;
  if (pEl) m.pendingGuestPhone = pEl.value;
  m.payMode = mode;
  await refreshVenueModalSlots(true);
};

window.sendInlineOtp = async () => {
  const m = state.bookingModal;
  if (!m || m.isSubmitting) return;
  const phone = document.getElementById("cust-phone")?.value.trim() || m.pendingGuestPhone || "";
  const name = document.getElementById("cust-name")?.value.trim() || m.pendingGuestName || "";
  try {
    const res = await api("/api/auth/send-otp", { method: "POST", body: JSON.stringify({ phone }) });
    m.inlineOtpSent = true;
    m.inlineOtpCode = res.demo_otp || "";
    m.pendingGuestName = name || res.existing_name || "";
    m.pendingGuestPhone = res.phone;
    showToast(res.live_sms ? `OTP sent via SMS to +91 ${res.phone}` : `Quick Verify code ${res.demo_otp} ready for ${res.phone}`);
    await refreshVenueModalSlots(true);
  } catch (err) {
    showToast(err.message);
  }
};

window.verifyInlineOtpAndPay = async () => {
  const m = state.bookingModal;
  if (!m || m.isSubmitting) return;
  const phone = document.getElementById("cust-phone")?.value.trim() || m.pendingGuestPhone;
  const name = document.getElementById("cust-name")?.value.trim() || m.pendingGuestName || "PlayPass Player";
  const code = document.getElementById("inline-otp-code")?.value.trim();
  try {
    const res = await api("/api/auth/verify-otp", { method: "POST", body: JSON.stringify({ phone, code, name }) });
    state.user = res.user;
    state.sessionToken = res.session_token || "";
    localStorage.setItem("playpass_user", JSON.stringify(res.user));
    if (state.sessionToken) localStorage.setItem("playpass_token", state.sessionToken);
    renderAuthChip();
    await window.submitVenueBooking(true);
  } catch (err) {
    showToast(err.message);
  }
};

window.retryVenuePayment = async () => {
  const m = state.bookingModal;
  if (!m || m.isSubmitting) return;
  m.payState = "ready";
  m.payError = "";
  await window.submitVenueBooking(true);
};

window.submitVenueBooking = async (skipOtpGate = false) => {
  const m = state.bookingModal;
  if (!m || !m.selectedSlot || m.isSubmitting || m.payState === "processing" || m.payState === "confirmed") {
    return;
  }

  const exactDup = findDuplicateVenueBooking(m.venue.id, m.courtId, m.date, m.selectedSlot.slot_time);
  if (exactDup) {
    m.payState = "failed";
    m.payError = `Duplicate booking prevented: You already have booking ${exactDup.booking_code} for this exact venue, pitch, date, and slot.`;
    await refreshVenueModalSlots(true);
    showToast(`Already booked (${exactDup.booking_code}).`);
    return;
  }

  const name = document.getElementById("cust-name")?.value.trim() || m.pendingGuestName || state.user?.name || "";
  const phone = document.getElementById("cust-phone")?.value.trim() || m.pendingGuestPhone || state.user?.phone || "";
  m.pendingGuestName = name;
  m.pendingGuestPhone = phone;

  if (!name) {
    showToast("Please enter player name.");
    document.getElementById("cust-name")?.focus();
    return;
  }
  if (!state.user && !skipOtpGate) {
    if (!phone || String(phone).replace(/\D/g, "").length < 10) {
      showToast("Enter your 10-digit mobile number to receive your QR pass.");
      document.getElementById("cust-phone")?.focus();
      return;
    }
    await window.sendInlineOtp();
    return;
  }

  const slotBasePrice =
    m.durationMins === 120 && m.selectedSlot.price_120min
      ? m.selectedSlot.price_120min
      : m.durationMins === 90 && m.selectedSlot.price_90min
      ? m.selectedSlot.price_90min
      : m.selectedSlot.price;
  const isPayAtVenue = (m.paymentMethod || "").includes("Pay at Venue");
  const advPay = Math.round((slotBasePrice * 0.25) / 10) * 10;
  const convFee = getConvenienceFee();
  const payNowAmt = isPayAtVenue ? 0 : (m.payMode === "advance" ? advPay : slotBasePrice) + convFee;
  const utrRef = document.getElementById("direct-utr-ref")?.value.trim() || "";
  const bookingPayload = {
    kind: "venue",
    venue_id: m.venue.id,
    court_id: m.courtId,
    booking_date: m.date,
    slot_time: m.selectedSlot.slot_time,
    duration_mins: m.durationMins,
    players_count: m.playersCount,
    pay_mode: m.payMode,
    customer_name: name,
    customer_phone: phone,
    user_id: state.user?.id || null,
    payment_method: m.paymentMethod,
    utr_ref: utrRef,
    session_id: state.sessionId,
  };

  m.isSubmitting = true;
  m.modalStep = "payment";
  m.payState = "processing";
  m.payError = "";
  await refreshVenueModalSlots(true);
  try {
    const res = isPilotMode()
      ? await api("/api/bookings", { method: "POST", body: JSON.stringify(bookingPayload) })
      : await runPaymentCheckout({
          amountInr: payNowAmt,
          title: `${m.venue.name} · ${m.selectedSlot.slot_time}`,
          customerName: name,
          customerPhone: phone,
          bookingPayload,
        });
    if (state.holdTimerId) {
      clearInterval(state.holdTimerId);
      state.holdTimerId = null;
    }
    m.payState = "confirmed";
    m.confirmedBooking = res.booking;
    rememberGuestBookingCode(res.booking.booking_code, res.booking.guest_token);
    await loadAllData();
    await refreshVenueModalSlots(true);
    requestAnimationFrame(() => window.scrollToModalStep("modal-step-7-confirm"));
    showToast(
      res.booking.status === "pending_owner"
        ? `Slot locked (${res.booking.booking_code})! Tap WhatsApp to send to turf owner.`
        : `Confirmed! Pass ${res.booking.booking_code} ready.`
    );
  } catch (err) {
    m.payState = "failed";
    m.payError = err.message || "Payment could not be completed. Please retry.";
    await refreshVenueModalSlots(true);
    requestAnimationFrame(() => window.scrollToModalStep("modal-step-6-payment"));
    showToast(m.payError);
  } finally {
    m.isSubmitting = false;
  }
};

window.askVenueOwner = async (venueId) => {
  const input = document.getElementById("owner-question-input");
  const question = input?.value.trim();
  if (!question) {
    showToast("Type a question for the turf owner first.");
    return;
  }
  try {
    const res = await api(`/api/venues/${venueId}/ask`, {
      method: "POST",
      body: JSON.stringify({ sender_name: state.user?.name || "Indore Player", question }),
    });
    input.value = "";
    showToast(`Message sent to ${res.owner_name}! Also reachable at ${res.owner_phone}.`);
    loadNotifications();
  } catch (err) {
    showToast(err.message);
  }
};

window.downloadIcsPass = (bookingId) => {
  const b = state.bookings.find((x) => x.id === bookingId);
  if (!b) return;
  const startHm = (b.slot_time || "19:00").split("-")[0].trim().replace(":", "");
  const dCompact = (b.booking_date || todayIso(0)).replace(/-/g, "");
  const title = b.kind === "event" ? b.event_title : `${b.venue_name} (${b.court_name || "Pitch"})`;
  const loc = b.kind === "event" ? `${b.event_venue}, ${b.event_city}` : `${b.venue_area}, ${b.venue_city}`;
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//PlayPass//Sports Booking//EN",
    "BEGIN:VEVENT",
    `UID:${b.booking_code}@playpass.in`,
    `DTSTART:${dCompact}T${startHm}00`,
    `SUMMARY:PlayPass · ${title}`,
    `LOCATION:${loc}`,
    `DESCRIPTION:Booking ${b.booking_code} · Paid Rs.${b.total_amount}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${b.booking_code}.ics`;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast("Calendar invite (.ics) downloaded!");
};

window.shareBookingWhatsApp = (bookingId) => {
  const b = state.bookings.find((x) => x.id === bookingId);
  if (!b) return;
  const title = b.kind === "event" ? b.event_title : `${b.venue_name} (${b.court_name || "Pitch"})`;
  const perPlayer = b.players_count > 0 ? Math.round(b.slot_amount / b.players_count) : b.total_amount;
  const msg = `🏟️ Game Locked on PlayPass!\nVenue: ${title}\nDate: ${formatHumanDate(b.booking_date)}\nTime: ${b.slot_time}\nPass: ${b.booking_code}\nShare per player: ~₹${perPlayer} (${b.players_count || 10} players)\nJoin & bring turf shoes!`;
  if (navigator.clipboard) {
    navigator.clipboard.writeText(msg).catch(() => {});
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
  showToast("WhatsApp invite ready (also copied to clipboard).");
};

window.rebookNextWeek = async (bookingId) => {
  const b = state.bookings.find((x) => x.id === bookingId);
  if (!b || !b.venue_id) return;
  const dt = new Date(`${b.booking_date}T00:00:00`);
  dt.setDate(dt.getDate() + 7);
  const nextWeekIso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  switchView("discover");
  await openVenueModal(b.venue_id, nextWeekIso, b.slot_time);
  showToast(`Loaded same slot for ${formatHumanDate(nextWeekIso)}!`);
};

window.openSplitModal = async (bookingId) => {
  const b = state.bookings.find((x) => x.id === bookingId);
  if (!b) return;
  const res = await api(`/api/bookings/${bookingId}/splits`);
  const splits = res.splits || [];
  const defaultShare = Math.round(b.slot_amount / Math.max(1, b.players_count || 10));
  const paidSum = splits.filter((s) => s.status === "paid").reduce((sum, s) => sum + s.share_amount, 0);

  const listHtml = splits.length
    ? splits
        .map(
          (s) => `
          <div class="stack-row">
            <div>
              <strong>${esc(s.player_name)}</strong> ${s.phone ? `· <span class="muted sm">${esc(s.phone)}</span>` : ""}
              <div class="muted sm">Share: ₹${s.share_amount}</div>
            </div>
            <div style="display:flex;gap:6px;align-items:center">
              <button type="button" class="btn ${s.status === "paid" ? "btn-primary" : "btn-outline"}" style="padding:6px 12px;font-size:0.78rem" onclick="toggleSplitPaid(${bookingId}, ${s.id})">${s.status === "paid" ? "✓ Paid" : "Mark Paid"}</button>
            </div>
          </div>`
        )
        .join("")
    : `<p class="muted sm">No players added yet. Add teammates below to track who has paid their ₹${defaultShare} share.</p>`;

  const waSplitMsg = `💸 Turf Split for ${b.venue_name} (${formatHumanDate(b.booking_date)} ${b.slot_time})\nTotal Slot: ₹${b.slot_amount}\nPer Player (${b.players_count || 10}): ₹${defaultShare}\nPlease pay your share & I'll mark you Paid in PlayPass (${b.booking_code})!`;

  const waGroups = getPlayerProfile().wa_groups || [];
  const quickGroupBlastHtml = waGroups.length
    ? `<div style="margin-bottom:12px">
         <div class="muted sm" style="margin-bottom:6px">Blast this ₹${defaultShare} split straight to your Linked WhatsApp Group:</div>
         <div class="code-chip">${waGroups
           .map((g, idx) => `<button type="button" class="code-chip" onclick="blastSplitToGroup(${bookingId}, ${idx})">💬 Send to ${esc(g.name)}</button>`)
           .join("")}</div>
       </div>`
    : `<div class="muted sm" style="margin-bottom:10px">Tip: Link your WhatsApp turf groups in <strong>Profile</strong> to send 1-tap match &amp; split messages.</div>`;

  showModal(`
    <div class="modal-content" style="padding-top:26px">
      <div class="section-kicker">SQUAD SPLIT &amp; TRACKER</div>
      <h2 style="margin:0 0 6px">${esc(b.venue_name)} · ₹${b.slot_amount}</h2>
      <p class="muted sm" style="margin:0 0 12px">${esc(formatHumanDate(b.booking_date))} · ${esc(b.slot_time)} · Collected so far: <strong>₹${paidSum} / ₹${b.slot_amount}</strong></p>

      ${quickGroupBlastHtml}
      <div class="stack-list" style="margin-bottom:14px">${listHtml}</div>

      <div class="split-box" style="margin-bottom:12px">
        <strong>+ Track Individual Payment</strong>
        <div class="form-row" style="margin-top:8px">
          <label>Name <input type="text" id="split-name" placeholder="Rohan" /></label>
          <label>Phone (optional) <input type="tel" id="split-phone" placeholder="98260XXXXX" /></label>
        </div>
        <div class="form-row">
          <label>Share Amount (₹) <input type="number" id="split-amt" value="${defaultShare}" min="10" /></label>
          <div style="display:flex;align-items:flex-end"><button type="button" class="btn btn-primary" style="width:100%" onclick="addSplitPlayer(${bookingId})">Add to Tracker</button></div>
        </div>
      </div>

      <a class="btn btn-dark" href="https://wa.me/?text=${encodeURIComponent(waSplitMsg)}" target="_blank" rel="noopener">💬 Share Split on WhatsApp</a>
    </div>
  `);
};

window.blastSplitToGroup = (bookingId, groupIdx) => {
  const b = state.bookings.find((x) => x.id === bookingId);
  const g = (getPlayerProfile().wa_groups || [])[groupIdx];
  if (!b || !g) return;
  const count = Math.max(2, Number(g.players_count || b.players_count || 10));
  const share = Math.round(b.slot_amount / count);
  const msg = `🏟️ *${g.name} — Match & Split Confirmed!*\n📍 ${b.venue_name}\n📅 ${formatHumanDate(b.booking_date)} · ⏰ ${b.slot_time}\n💸 Total: ₹${b.slot_amount} → *₹${share}/player* (${count} players)\n🎟️ Pass Code: ${b.booking_code}\n\nDrop "IN" + UPI once sent!`;
  window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
};

window.addSplitPlayer = async (bookingId) => {
  const player_name = document.getElementById("split-name")?.value.trim();
  const phone = document.getElementById("split-phone")?.value.trim() || "";
  const share_amount = parseInt(document.getElementById("split-amt")?.value || "100", 10);
  try {
    await api(`/api/bookings/${bookingId}/splits`, {
      method: "POST",
      body: JSON.stringify({ action: "add", player_name, phone, share_amount }),
    });
    await window.openSplitModal(bookingId);
  } catch (err) {
    showToast(err.message);
  }
};

window.toggleSplitPaid = async (bookingId, splitId) => {
  try {
    await api(`/api/bookings/${bookingId}/splits`, {
      method: "POST",
      body: JSON.stringify({ action: "toggle", split_id: splitId }),
    });
    await window.openSplitModal(bookingId);
  } catch (err) {
    showToast(err.message);
  }
};

window.openReceiptModal = (bookingId) => {
  const b = state.bookings.find((x) => x.id === bookingId);
  if (!b) return;
  const title = b.kind === "event" ? b.event_title : b.venue_name;
  showModal(`
    <div class="modal-content" style="padding-top:26px">
      <div class="section-kicker">TAX INVOICE &amp; BOOKING RECEIPT</div>
      <h2 style="margin:0 0 4px">Receipt · ${esc(b.booking_code)}</h2>
      <p class="muted sm" style="margin:0 0 14px">Issued on ${esc(formatHumanDate(b.created_at?.slice(0, 10) || b.booking_date))} · Ref: ${esc(b.payment_ref || "COUNTER")}</p>
      <div class="price-breakdown-card" style="margin-bottom:14px">
        <div class="pb-row"><span>Venue / Event</span><strong>${esc(title)}</strong></div>
        <div class="pb-row"><span>Date &amp; Slot</span><strong>${esc(formatHumanDate(b.booking_date))} · ${esc(b.slot_time)}</strong></div>
        <div class="pb-row"><span>Booked By</span><strong>${esc(b.customer_name)}</strong></div>
        <div class="pb-row"><span>Slot / Entry Base Fee</span><strong>₹${b.slot_amount}</strong></div>
        <div class="pb-row"><span>Platform Convenience Fee</span><strong>₹${b.convenience_fee}</strong></div>
        <div class="pb-row"><span>Taxes &amp; GST (18% incl.)</span><strong>Included</strong></div>
        ${b.amount_due_at_venue > 0 ? `<div class="pb-row"><span>Balance Due at Venue</span><strong>₹${b.amount_due_at_venue}</strong></div>` : ""}
        <div class="pb-row pb-total"><span>Total Paid Online</span><strong>₹${b.total_amount} (${esc(b.payment_method)})</strong></div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn btn-dark" onclick="window.print()">🖨️ Print / Save PDF</button>
        <button type="button" class="btn btn-outline" onclick="downloadIcsPass(${b.id})">📅 Add to Calendar</button>
      </div>
    </div>
  `);
};

window.openSupportModal = (prefillTopic = "") => {
  const userName = state.user?.name || "";
  const userPhone = state.user?.phone || "";
  const waHref = `https://wa.me/919826077100?text=${encodeURIComponent(
    `Hi PlayPass Support, I need help with${prefillTopic ? ` (${prefillTopic})` : " my booking / account"}.`
  )}`;
  showModal(`
    <div class="modal-content" style="padding-top:26px">
      <div class="section-kicker">PLAYPASS HELP &amp; GRIEVANCE DESK</div>
      <h2 style="margin:0 0 8px">${esc(t("support_title"))}</h2>
      <div class="support-sla-banner">
        <strong>⚡ Expected response time:</strong> ${esc(t("support_sla"))}
      </div>

      <div class="support-channels-grid">
        <a class="support-channel-card is-whatsapp" href="${waHref}" target="_blank" rel="noopener">
          <span class="sc-title">💬 WhatsApp Live Help</span>
          <span class="sc-meta">+91 98260 77100 · Fastest (&lt;15 min)</span>
        </a>
        <a class="support-channel-card" href="tel:+919826077100">
          <span class="sc-title">📞 Call Player Helpline</span>
          <span class="sc-meta">+91 98260 77100 · 6 AM – 11:30 PM IST</span>
        </a>
        <a class="support-channel-card" href="mailto:support@playpass.in?subject=PlayPass%20Support%20Request">
          <span class="sc-title">✉️ Email Support</span>
          <span class="sc-meta">support@playpass.in · Reply &lt;4 hrs</span>
        </a>
      </div>

      <form class="split-box" id="support-help-form" onsubmit="submitSupportForm(event)">
        <div class="section-label" style="margin:0">Send a Quick Support Request</div>
        <div class="form-row">
          <label>Your Name
            <input type="text" id="sup-name" value="${esc(userName)}" placeholder="Full name" required />
          </label>
          <label>Mobile or Email
            <input type="text" id="sup-contact" value="${esc(userPhone)}" placeholder="98260XXXXX or email" required />
          </label>
        </div>
        <div class="form-row">
          <label>Topic
            <select id="sup-topic">
              <option value="Booking / QR Pass Issue">Booking / QR Pass Issue</option>
              <option value="Payment / Razorpay Refund">Payment / Razorpay Refund</option>
              <option value="Rain Reschedule / Slot Problem">Rain Reschedule / Slot Problem</option>
              <option value="List Turf / Host Event Onboarding">List Turf / Host Event Onboarding</option>
              <option value="Other">Other</option>
            </select>
          </label>
          <label>Booking Code (Optional)
            <input type="text" id="sup-code" placeholder="e.g. PP-4821" />
          </label>
        </div>
        <label>How can we help?
          <textarea id="sup-message" rows="3" placeholder="Tell us your venue/event date and issue so we can resolve it fast..." required></textarea>
        </label>
        <div id="support-form-result" class="hidden"></div>
        <div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap">
          <button type="submit" class="btn btn-primary" id="btn-submit-support">Send Support Request →</button>
        </div>
      </form>
    </div>
  `);
  if (prefillTopic) {
    const sel = document.getElementById("sup-topic");
    if (sel) sel.value = prefillTopic;
  }
};

window.submitSupportForm = async (e) => {
  e.preventDefault();
  const btn = document.getElementById("btn-submit-support");
  const out = document.getElementById("support-form-result");
  const name = document.getElementById("sup-name")?.value.trim();
  const contact = document.getElementById("sup-contact")?.value.trim();
  const topic = document.getElementById("sup-topic")?.value || "Other";
  const booking_code = document.getElementById("sup-code")?.value.trim() || "";
  const message = document.getElementById("sup-message")?.value.trim();
  if (!name || !contact || !message) {
    showToast("Please complete your name, contact details, and message.");
    return;
  }
  if (btn) btn.disabled = true;
  try {
    const res = await api("/api/support", {
      method: "POST",
      body: JSON.stringify({ name, contact, topic, booking_code, message }),
    });
    if (out) {
      out.className = "confirm-screen";
      out.innerHTML = `<strong>✓ Request Received — Ticket ${esc(res.ticket_code)}</strong><div class="sm" style="margin-top:4px">Expected response: ${esc(res.expected_response)}. Need urgent pitch-side help? <a href="tel:+919826077100" style="color:var(--emerald-ink);font-weight:700">Call +91 98260 77100</a>.</div>`;
      out.classList.remove("hidden");
    }
    document.getElementById("sup-message").value = "";
    showToast(`Support ticket ${res.ticket_code} submitted!`);
  } catch (err) {
    showToast(err.message);
  } finally {
    if (btn) btn.disabled = false;
  }
};

window.openPolicyModal = (kind = "refund") => {
  if (kind === "contact") {
    openSupportModal();
    return;
  }
  const docs = {
    refund: {
      kicker: "RAZORPAY KYC · REFUND & CANCELLATION",
      title: "Refund & Cancellation Policy",
      body: `
        <p><strong>Turf &amp; Court Slots:</strong> 100% refund when cancelled 4+ hours before the booked slot start time or if heavy rain makes the pitch unplayable. Cancellations under 4 hours receive a 50% refund.</p>
        <p><strong>Events &amp; Tournaments:</strong> 100% refund up to 48 hours before event start time unless specified otherwise by the organizer.</p>
        <p><strong>Refund Processing Time:</strong> Approved refunds are initiated immediately to the original UPI/card payment method and settle within 5–7 working days per banking rails.</p>
      `,
    },
    privacy: {
      kicker: "DATA PROTECTION · PRIVACY POLICY",
      title: "Privacy Policy",
      body: `
        <p>PlayPass collects only the details required to generate and verify your slot or event entry pass (your name, mobile number, booking history, and optional tournament roster details).</p>
        <p>All online card and UPI payments are processed securely by Razorpay using PCI-DSS encrypted checkout; PlayPass never stores your card CVV, PIN, or UPI password.</p>
      `,
    },
    terms: {
      kicker: "PLATFORM TERMS · TERMS OF USE",
      title: "Terms & Conditions",
      body: `
        <p>PlayPass acts as a verified sports venue &amp; event booking platform connecting players in Indore (and upcoming MP cities) with venue owners and tournament organizers.</p>
        <p>Booked slots include a guaranteed QR entry pass; arriving more than 15 minutes late without venue notice may reduce remaining play time. Venue equipment, footwear rules, and safety guidelines apply on-site.</p>
      `,
    },
    contact: {
      kicker: "SUPPORT & GRIEVANCE DESK",
      title: "Contact PlayPass",
      body: `
        <p><strong>Operations City:</strong> Indore, Madhya Pradesh</p>
        <p><strong>Booking &amp; Payout Support:</strong> Use the <em>Support</em> button inside any booking in <strong>My Bookings</strong> for immediate dispute tracking, or reach our partner onboarding desk via your Owner/Organizer portal.</p>
      `,
    },
  };
  const d = docs[kind] || docs.refund;
  showModal(`
    <div class="modal-content" style="padding-top:26px">
      <div class="section-kicker">${d.kicker}</div>
      <h2 style="margin:0 0 12px">${d.title}</h2>
      <div class="split-box sm">${d.body}</div>
    </div>
  `);
};

let _profileEditing = false;

function computeAthleteStats() {
  const bookings = getVisibleMyBookings();
  const active = bookings.filter((b) => b.status !== "cancelled");
  const thisMonthPrefix = todayIso(0).slice(0, 7);
  const thisMonthCount = active.filter((b) => String(b.booking_date || "").startsWith(thisMonthPrefix)).length;
  const totalMinutes = active.reduce((sum, b) => sum + Number(b.duration_mins || 60), 0);
  const sportCounts = {};
  const distinctSports = new Set();
  let hasEarlyBird = false;
  let hasNightOwl = false;
  let hasSquad = false;
  let hasMarathon = false;
  let hasReview = false;
  let squadMax = 0;
  let monthlyLoad = 0;
  let monthlyMinutes = 0;

  const SPORT_INTENSITY = {
    Football: 1.35,
    "Events / Runs": 1.50,
    Running: 1.50,
    Badminton: 1.30,
    Squash: 1.35,
    Padel: 1.20,
    Pickleball: 1.15,
    "Box Cricket": 1.05,
  };

  active.forEach((b) => {
    const v = state.venues.find((x) => x.id === b.venue_id);
    const sp = b.kind === "event" ? "Events / Runs" : (v?.sport || "Football");
    sportCounts[sp] = (sportCounts[sp] || 0) + 1;
    distinctSports.add(sp);
    const startMin = parseHmToMin(String(b.slot_time || "00:00").split("-")[0]);
    const pCount = Number(b.players_count || 0);
    const durMins = Number(b.duration_mins || 60);
    if (pCount > squadMax) squadMax = pCount;
    const isEarly = b.kind === "venue" && startMin >= 360 && startMin < 600;
    const isNight = b.kind === "venue" && startMin >= 1140;
    if (isEarly) hasEarlyBird = true;
    if (isNight) hasNightOwl = true;
    if (pCount >= 8) hasSquad = true;
    if (b.kind === "event") hasMarathon = true;
    if (b.user_rating) hasReview = true;

    if (String(b.booking_date || "").startsWith(thisMonthPrefix)) {
      monthlyMinutes += durMins;
      const factor = SPORT_INTENSITY[sp] || 1.2;
      const timeGrit = (isEarly || isNight) ? 1.08 : 1.0;
      monthlyLoad += (durMins / 60) * factor * timeGrit;
    }
  });

  const badges = [
    { id: "early", name: "Dawn Patrol", hint: "6–10 AM kickoff", earned: hasEarlyBird, prog: hasEarlyBird ? "1/1" : "0/1", c1: "#ffd60a", c2: "#ff8c00", shape: "octagon" },
    { id: "night", name: "Under The Lights", hint: "7 PM+ night slot", earned: hasNightOwl, prog: hasNightOwl ? "1/1" : "0/1", c1: "#5ac8fa", c2: "#0a84ff", shape: "circle" },
    { id: "squad", name: "Skipper XI", hint: "8+ player matchday", earned: hasSquad, prog: `${Math.min(8, squadMax)}/8`, c1: "#34d399", c2: "#059669", shape: "shield" },
    { id: "run", name: "Podium Finish", hint: "Complete Cup or Run", earned: hasMarathon, prog: hasMarathon ? "1/1" : "0/1", c1: "#ff6b35", c2: "#e11d48", shape: "ribbon" },
    { id: "all", name: "Dual Engine", hint: "Play 2+ sports", earned: distinctSports.size >= 2, prog: `${Math.min(2, distinctSports.size)}/2`, c1: "#c084fc", c2: "#6366f1", shape: "hex" },
    { id: "review", name: "Club Insider", hint: "Rate venue after play", earned: hasReview, prog: hasReview ? "1/1" : "0/1", c1: "#2dd4bf", c2: "#0284c7", shape: "hex" },
  ];

  const totalHours = Math.round((totalMinutes / 60) * 10) / 10;
  const monthlyHours = Math.round((monthlyMinutes / 60) * 10) / 10;
  const strainRaw = monthlyLoad > 0 ? 21.0 * (1 - Math.exp(-0.22 * monthlyLoad)) : 0;
  const strainScore = Math.min(21.0, Math.round(strainRaw * 10) / 10);

  // Weekly play streak (Monday-Sunday buckets)
  const getWeekStartIso = (isoStr) => {
    const d = new Date(`${String(isoStr).slice(0, 10)}T00:00:00`);
    if (Number.isNaN(d.getTime())) return "";
    const diffToMon = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - diffToMon);
    return d.toISOString().slice(0, 10);
  };
  const activeWeeks = new Set(active.map((b) => getWeekStartIso(b.booking_date)).filter(Boolean));
  const curWeekDate = new Date(`${todayIso(0)}T00:00:00`);
  curWeekDate.setDate(curWeekDate.getDate() - ((curWeekDate.getDay() + 6) % 7));
  const thisWeekIso = curWeekDate.toISOString().slice(0, 10);
  const streakAliveThisWeek = activeWeeks.has(thisWeekIso);
  let streakWeeks = 0;
  const probeDate = new Date(curWeekDate);
  if (!streakAliveThisWeek) probeDate.setDate(probeDate.getDate() - 7);
  while (activeWeeks.has(probeDate.toISOString().slice(0, 10)) && streakWeeks < 52) {
    streakWeeks += 1;
    probeDate.setDate(probeDate.getDate() - 7);
  }

  const earnedBadgesCount = badges.filter((b) => b.earned).length;
  const xp = active.length * 100 + Math.round(totalHours * 60) + earnedBadgesCount * 150;
  const tiers = [
    { name: "Rookie", min: 0, next: "Regular", nextAt: 300 },
    { name: "Regular", min: 300, next: "Contender", nextAt: 800 },
    { name: "Contender", min: 800, next: "City Legend", nextAt: 1600 },
    { name: "City Legend", min: 1600, next: "Indore Elite", nextAt: 2800 },
    { name: "Indore Elite", min: 2800, next: null, nextAt: 2800 },
  ];
  let tierInfo = tiers[0];
  for (const tObj of tiers) {
    if (xp >= tObj.min) tierInfo = tObj;
  }
  const tierPct = tierInfo.next
    ? Math.min(100, Math.max(4, Math.round(((xp - tierInfo.min) / (tierInfo.nextAt - tierInfo.min)) * 100)))
    : 100;
  const xpToNext = tierInfo.next ? Math.max(0, tierInfo.nextAt - xp) : 0;

  return {
    totalBookings: active.length,
    upcomingCount: active.filter((b) => b.status === "confirmed" || b.status === "pending_owner").length,
    thisMonthCount,
    totalHours,
    monthlyHours,
    monthlyLoad: Math.round(monthlyLoad * 100) / 100,
    sportCounts,
    distinctSportsCount: distinctSports.size,
    strainScore: strainScore.toFixed(1),
    streakWeeks,
    streakAliveThisWeek,
    xp,
    tierInfo: { ...tierInfo, tierPct, xpToNext },
    badges,
  };
}

async function loadLeaderboardData(sport = "All") {
  state.leaderboardSport = sport || "All";
  try {
    const qs = state.leaderboardSport && state.leaderboardSport !== "All"
      ? `?sport=${encodeURIComponent(state.leaderboardSport)}`
      : "";
    const data = await api(`/api/leaderboard${qs}`);
    state.leaderboard = data;
    if (state.view === "profile") renderProfileHub();
  } catch (e) {}
}

window.setLeaderboardFilter = (sport) => {
  loadLeaderboardData(sport || "All");
};

window.challengeIndoreRivals = () => {
  const stats = computeAthleteStats();
  const prof = getPlayerProfile();
  const lb = state.leaderboard || {};
  const rankStr = lb.you ? `Ranked #${lb.you.rank} in Indore` : `${stats.tierInfo.name} Tier`;
  const msg = `🔥 *PlayPass Indore Challenge* 🔥\n${state.user?.name || "I"} just hit *${rankStr}* (${stats.xp} XP · ${stats.strainScore} Match Strain · ${prof.archetype || "Playmaker"}).\n\nThink you can top my score this month? Book a ${prof.primary_sport || "Turf"} slot & catch me on the leaderboard: ${window.location.origin}`;
  window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
};

function renderMedalSvg(b) {
  const rim = `mrim-${b.id}`;
  const bg = `mbg-${b.id}`;
  const hi = `mhi-${b.id}`;
  const clip = `mclip-${b.id}`;

  const shells = {
    octagon: {
      clipShape: `<polygon points="44,7 70,18 81,44 70,70 44,81 18,70 7,44 18,18"/>`,
      outer: `<polygon points="44,5 71.5,16.5 83,44 71.5,71.5 44,83 16.5,71.5 5,44 16.5,16.5" fill="url(#${bg})" stroke="url(#${rim})" stroke-width="3.2" stroke-linejoin="round"/>
              <polygon points="44,10 68,20 78,44 68,68 44,78 20,68 10,44 20,20" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="1.1"/>`,
    },
    circle: {
      clipShape: `<circle cx="44" cy="44" r="35"/>`,
      outer: `<circle cx="44" cy="44" r="38" fill="url(#${bg})" stroke="url(#${rim})" stroke-width="3.2"/>
              <circle cx="44" cy="44" r="33.5" fill="none" stroke="rgba(255,255,255,0.26)" stroke-width="1.1" stroke-dasharray="3 2"/>`,
    },
    shield: {
      clipShape: `<path d="M44 8 75 18v23c0 19-13.2 31.8-31 38C26.2 72.8 13 60 13 41V18L44 8Z"/>`,
      outer: `<path d="M44 6 77 16.5v24.5c0 20.5-14 34-33 40.5C25 75 11 61.5 11 41V16.5L44 6Z" fill="url(#${bg})" stroke="url(#${rim})" stroke-width="3.2" stroke-linejoin="round"/>
              <path d="M44 11 72 20v21c0 17-11.5 28.5-28 34-16.5-5.5-28-17-28-34V20L44 11Z" fill="none" stroke="rgba(255,255,255,0.24)" stroke-width="1.1"/>`,
    },
    ribbon: {
      clipShape: `<circle cx="44" cy="49" r="29"/>`,
      outer: `<path d="M27 8h13l4 18H31L27 8Z" fill="${b.c2}" opacity="0.9"/>
              <path d="M61 8H48l-4 18h13L61 8Z" fill="${b.c1}" opacity="0.92"/>
              <circle cx="44" cy="49" r="31.5" fill="url(#${bg})" stroke="url(#${rim})" stroke-width="3.2"/>
              <circle cx="44" cy="49" r="27" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="1.1"/>`,
    },
    hex: {
      clipShape: `<polygon points="44,8 75,26 75,62 44,80 13,62 13,26"/>`,
      outer: `<polygon points="44,5.5 77,24.5 77,63.5 44,82.5 11,63.5 11,24.5" fill="url(#${bg})" stroke="url(#${rim})" stroke-width="3.2" stroke-linejoin="round"/>
              <polygon points="44,11 72,27.5 72,60.5 44,77 16,60.5 16,27.5" fill="none" stroke="rgba(255,255,255,0.24)" stroke-width="1.1"/>`,
    },
  };

  const scenes = {
    early: `
      <rect x="6" y="6" width="76" height="44" fill="rgba(255,190,40,0.18)"/>
      <path d="M44 16v7M26 24l5 5M62 24l-5 5M19 42h7M62 42h7" stroke="#ffd60a" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="44" cy="44" r="14" fill="url(#${hi})"/>
      <path d="M6 48 Q44 41 82 48 L82 82 L6 82 Z" fill="#0d5e34"/>
      <path d="M6 55 Q44 48 82 55" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="1.5"/>
      <path d="M22 65 L66 65 M44 48 L44 79" stroke="rgba(255,255,255,0.25)" stroke-width="1.4"/>
      <circle cx="44" cy="60" r="6" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="1.5"/>
    `,
    night: `
      <rect x="6" y="6" width="76" height="76" fill="#0b1528"/>
      <polygon points="22,22 48,66 10,66" fill="rgba(100,210,255,0.22)"/>
      <polygon points="66,22 78,66 40,66" fill="rgba(100,210,255,0.22)"/>
      <line x1="21" y1="22" x2="21" y2="54" stroke="#8ad8ff" stroke-width="2.3" stroke-linecap="round"/>
      <rect x="15" y="19" width="12" height="5" rx="2" fill="#e0f4ff"/>
      <line x1="67" y1="22" x2="67" y2="54" stroke="#8ad8ff" stroke-width="2.3" stroke-linecap="round"/>
      <rect x="61" y="19" width="12" height="5" rx="2" fill="#e0f4ff"/>
      <path d="M47.5 18.5a6.5 6.5 0 1 0 6 8.5 5 5 0 1 1-6-8.5Z" fill="#ffd60a"/>
      <rect x="8" y="53" width="72" height="29" fill="#0e6e3e"/>
      <path d="M12 58h64M26 53l-6 24M62 53l6 24" stroke="rgba(255,255,255,0.4)" stroke-width="1.4"/>
    `,
    squad: `
      <path d="M10 34h68v46H10Z" fill="rgba(5,150,105,0.28)"/>
      <path d="M14 27 L44 37 L74 27 L74 35 L44 45 L14 35 Z" fill="url(#${hi})"/>
      <circle cx="44" cy="24" r="5" fill="#ffffff" opacity="0.92"/>
      <circle cx="30" cy="49" r="3.5" fill="#a7f3d0"/>
      <circle cx="44" cy="54" r="4.2" fill="#ffffff"/>
      <circle cx="58" cy="49" r="3.5" fill="#a7f3d0"/>
      <circle cx="36" cy="65" r="3" fill="#6ee7b7"/>
      <circle cx="52" cy="65" r="3" fill="#6ee7b7"/>
      <path d="M30 49 44 54 58 49 M36 65 44 54 52 65" fill="none" stroke="rgba(255,255,255,0.48)" stroke-width="1.6" stroke-linecap="round"/>
    `,
    run: `
      <path d="M12 58 Q44 40 76 58" fill="none" stroke="rgba(255,214,10,0.45)" stroke-width="5"/>
      <path d="M33 34h22v12a11 11 0 0 1-22 0V34Z" fill="url(#${hi})"/>
      <path d="M33 37h-5.5a3.5 3.5 0 0 0 0 7H33M55 37h5.5a3.5 3.5 0 0 1 0 7H55" fill="none" stroke="#ffd60a" stroke-width="2.4" stroke-linecap="round"/>
      <rect x="41.5" y="56" width="5" height="9" fill="#ffd60a"/>
      <rect x="34" y="64" width="20" height="5" rx="2.5" fill="url(#${hi})"/>
      <path d="M18 46 Q44 37 70 46" fill="none" stroke="#ffffff" stroke-width="2" stroke-dasharray="4 3" opacity="0.8"/>
    `,
    all: `
      <circle cx="44" cy="44" r="24" fill="none" stroke="rgba(192,132,252,0.35)" stroke-width="2" stroke-dasharray="14 6"/>
      <ellipse cx="44" cy="44" rx="26" ry="11" transform="rotate(-28 44 44)" fill="none" stroke="#a5b4fc" stroke-width="2"/>
      <ellipse cx="44" cy="44" rx="26" ry="11" transform="rotate(28 44 44)" fill="none" stroke="#f0abfc" stroke-width="2"/>
      <polygon points="48,19 31,46 43,46 39,69 57,41 45,41" fill="url(#${hi})" stroke="#ffffff" stroke-width="1.4" stroke-linejoin="round"/>
    `,
    review: `
      <circle cx="44" cy="44" r="23" fill="none" stroke="rgba(45,212,191,0.38)" stroke-width="2.2"/>
      <polygon points="44,18 51.5,33.2 68.3,35.6 56.1,47.5 59,64.2 44,56.3 29,64.2 31.9,47.5 19.7,35.6 36.5,33.2" fill="url(#${hi})" stroke="#ffffff" stroke-width="1.3" stroke-linejoin="round"/>
      <path d="M37.5 44.5 42 49l9.5-10" fill="none" stroke="#042f2e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    `,
  };

  const sh = shells[b.shape] || shells.hex;
  return `
    <svg class="medal-svg" viewBox="0 0 88 88" aria-hidden="true">
      <defs>
        <linearGradient id="${rim}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${b.c1}"/>
          <stop offset="50%" stop-color="#ffffff" stop-opacity="0.75"/>
          <stop offset="100%" stop-color="${b.c2}"/>
        </linearGradient>
        <linearGradient id="${bg}" x1="15%" y1="10%" x2="85%" y2="90%">
          <stop offset="0%" stop-color="${b.c1}" stop-opacity="0.34"/>
          <stop offset="100%" stop-color="#0d131a" stop-opacity="0.94"/>
        </linearGradient>
        <linearGradient id="${hi}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fff4b8"/>
          <stop offset="45%" stop-color="${b.c1}"/>
          <stop offset="100%" stop-color="${b.c2}"/>
        </linearGradient>
        <clipPath id="${clip}">${sh.clipShape}</clipPath>
      </defs>
      ${sh.outer}
      <g clip-path="url(#${clip})">
        ${scenes[b.id] || scenes.review}
        <path d="M8 24 Q44 6 80 24 L80 8 L8 8 Z" fill="rgba(255,255,255,0.16)"/>
      </g>
    </svg>
  `;
}

function getPassSkinCatalog(stats, prof) {
  const xp = stats?.xp || 0;
  const matches = stats?.totalBookings || 0;
  const current = prof?.card_skin || "classic";
  return [
    { key: "classic", name: "Classic Kit", desc: "Always unlocked", unlocked: true },
    { key: "volt", name: "Volt Black", desc: "Starter Nike Edition", unlocked: true },
    { key: "turf", name: "Night Pitch", desc: "Unlock: 1 Match", unlocked: matches >= 1 || current === "turf" },
    { key: "crimson", name: "Matchday Red", desc: "Starter Edition", unlocked: true },
    { key: "carbon", name: "Forged Carbon", desc: "Unlock: 300 XP", unlocked: xp >= 300 || current === "carbon" },
    { key: "gold", name: "Champ Gold", desc: "Unlock: 800 XP", unlocked: xp >= 800 || current === "gold" },
    { key: "holo", name: "Iridescent Holo", desc: "Unlock: 1,600 XP", unlocked: xp >= 1600 || current === "holo" },
  ];
}

const SPORT_ROLES_MAP = {
  Football: ["Striker", "Winger", "Playmaker CAM", "Box-to-Box", "Center Back", "Goalkeeper"],
  Cricket: ["Opener", "Finisher", "All-Rounder", "Pace Bowler", "Spinner", "Wicketkeeper"],
  Padel: ["Left Aggressor", "Right Wall", "Net Poacher", "Lob Specialist"],
  Pickleball: ["Net Dinker", "Power Driver", "Mixed Doubles", "Singles Grinder"],
  Running: ["5K Speedster", "10K Pacer", "Half Marathoner", "Track Intervals"],
};

function buildAthletePassCardHtml(prof, stats, { isStudio = false } = {}) {
  const displayName = isStudio ? (prof.display_name || state.user?.name || t("guest_player")) : (state.user ? state.user.name : t("guest_player"));
  const initials = String(displayName || "P").trim().slice(0, 1).toUpperCase();
  const roleLabel = state.user ? (state.user.role || "player").toUpperCase() : "GUEST";
  const homeAreaName = AREA_COORDS_LABELS[prof.home_area] || "Indore";
  const sportEmoji = SPORT_ICONS[prof.primary_sport] || "⚡";
  const homeVenueObj = prof.home_venue_id ? state.venues.find((v) => v.id === Number(prof.home_venue_id)) : null;
  const pinnedBadgeObj = stats.badges.find((b) => b.id === prof.featured_badge) || stats.badges.find((b) => b.earned) || stats.badges[0];
  const watermarkNum = prof.jersey_number ? prof.jersey_number : String(stats.totalBookings || 0).padStart(2, "0");
  const sideLabel = prof.primary_sport === "Running"
    ? (prof.dominant_side === "Trail" ? "Trail" : "Road")
    : `${prof.dominant_side || "Right"}`;
  const clubLine = [
    prof.club_tag ? prof.club_tag : "",
    homeVenueObj ? `🏟️ ${homeVenueObj.name}` : homeAreaName,
  ].filter(Boolean).join(" · ");
  const roleMeta = [
    prof.handle ? `@${prof.handle.replace(/^@+/, "")}` : "",
    prof.position || `${prof.primary_sport} Athlete`,
    sideLabel !== "Road" && sideLabel !== "Trail" ? `${sideLabel}-Sided` : `${sideLabel}`,
  ].filter(Boolean).join(" · ");

  return `
    <div class="athlete-pass-card" data-accent="${esc(prof.avatar_color || "emerald")}" data-skin="${esc(prof.card_skin || "classic")}">
      <div class="pass-jersey-watermark" aria-hidden="true">${esc(watermarkNum)}</div>
      <div>
        <div class="athlete-pass-top">
          <span class="athlete-jersey-chip">${sportEmoji} ${esc(prof.primary_sport)} · ${esc(prof.skill_level)}</span>
          <span class="athlete-edition-code">${prof.jersey_number ? `KIT #${esc(prof.jersey_number)}` : esc(roleLabel)} · ${esc(prof.match_status || "PP-IND")}</span>
        </div>
        <div class="athlete-main-row">
          <div class="athlete-avatar-lg" aria-hidden="true">${esc(initials)}</div>
          <div style="min-width:0;flex:1">
            <div class="athlete-name">${esc(displayName)}</div>
            <div class="athlete-meta-line">${esc(roleMeta)}</div>
            <div class="athlete-meta-line" style="opacity:0.78">${esc(clubLine)}</div>
          </div>
        </div>
        ${prof.bio ? `<div class="athlete-bio-line">“${esc(prof.bio)}”</div>` : ""}
      </div>

      <div>
        <div class="pass-spec-grid">
          <div class="pass-spec-cell">
            <span>ARCHETYPE</span>
            <strong>${esc(prof.archetype || "Playmaker")}</strong>
          </div>
          <div class="pass-spec-cell">
            <span>TIER</span>
            <strong>${esc(stats.tierInfo.name)}</strong>
          </div>
          <div class="pass-spec-cell">
            <span>STREAK</span>
            <strong>${stats.streakWeeks > 0 ? `${stats.streakWeeks}W Active` : "Start W1"}</strong>
          </div>
          <div class="pass-spec-cell">
            <span>SHOWCASE</span>
            <strong>${pinnedBadgeObj ? esc(pinnedBadgeObj.name) : "Trophy"}</strong>
          </div>
        </div>

        <div class="athlete-tier-bar">
          <div class="athlete-tier-head">
            <span>${stats.xp} XP EARNED</span>
            <span>${stats.tierInfo.next ? `${stats.tierInfo.xpToNext} XP TO ${String(stats.tierInfo.next).toUpperCase()}` : "MAX INDORE ELITE"}</span>
          </div>
          <div class="athlete-tier-track"><div class="athlete-tier-fill" style="width:${stats.tierInfo.tierPct}%"></div></div>
        </div>

        ${isStudio ? "" : `
        <div class="athlete-card-actions">
          <button type="button" class="athlete-glass-btn is-solid" onclick="openShareProfileCard()">📤 Share Card</button>
          <button type="button" class="athlete-glass-btn" onclick="openPassStudioModal()">✎ Customize Pass</button>
          <button type="button" class="athlete-glass-btn" onclick="switchView('passes')">QR Passes (${stats.totalBookings})</button>
        </div>`}
      </div>
    </div>
  `;
}

function renderProfileHub() {
  const root = document.getElementById("profile-hub-root");
  if (!root) return;
  const prof = getPlayerProfile();
  const viewSection = document.getElementById("view-profile");
  if (viewSection) viewSection.setAttribute("data-profile-accent", prof.avatar_color || "emerald");
  const stats = computeAthleteStats();
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  const hasPortal = canAccessOwner() || canAccessOrganizer() || canAccessAdmin();
  const displayName = state.user ? state.user.name : t("guest_player");
  const initials = String(displayName || "P").trim().slice(0, 1).toUpperCase();
  const roleLabel = state.user ? (state.user.role || "player").toUpperCase() : "GUEST";
  const homeAreaName = AREA_COORDS_LABELS[prof.home_area] || "Indore";
  const sportEmoji = SPORT_ICONS[prof.primary_sport] || "⚡";
  const goalTarget = Math.max(1, Number(prof.monthly_goal || 4));
  const goalPct = Math.min(100, Math.round((stats.thisMonthCount / goalTarget) * 100));
  const unreadNotifs = (state.notifications || []).filter((n) => !n.is_read).length || (state.notifications || []).length;

  const mixEntries = Object.entries(stats.sportCounts);
  const mixColors = ["#16a34a", "#007aff", "#ea580c", "#8b5cf6", "#0d9488"];
  const mixTotal = mixEntries.reduce((s, [, c]) => s + c, 0) || 1;
  const mixBarHtml = mixEntries.length
    ? `<div class="sport-mix-bar">${mixEntries.map(([, cnt], idx) => `<div class="sport-mix-seg" style="width:${Math.round((cnt / mixTotal) * 100)}%;background:${mixColors[idx % mixColors.length]}"></div>`).join("")}</div>
       <div class="muted sm">${mixEntries.map(([sp, cnt]) => `${esc(sp)}: ${cnt}`).join(" · ")}</div>`
    : `<div class="muted sm" style="margin-top:6px">Book your first turf or run to unlock your live sports breakdown.</div>`;

  const favIdsSet = new Set(prof.favorite_venue_ids.map(Number));
  const favVenues = prof.favorite_venue_ids
    .map((vid) => state.venues.find((v) => v.id === vid))
    .filter(Boolean);

  const quickPinVenues = favVenues.length < 2
    ? state.venues
        .filter((v) => !favIdsSet.has(v.id))
        .slice(0, 2 - favVenues.length)
    : [];

  const favVenuesHtml = `
    ${favVenues.length
      ? favVenues
          .map(
            (v) => `
            <div class="fav-turf-row">
              <img src="${esc(v.image_url)}" alt="${esc(v.name)}" />
              <div class="fav-turf-meta">
                <strong>${esc(v.name)}</strong>
                <span>${esc(v.sport)} · ${esc(v.area)} · ★ ${esc(v.rating)} · ${Number(v.available_slots_count || 0)} open</span>
              </div>
              <button type="button" class="btn btn-primary btn-sm" onclick="openVenueModal(${v.id})">Book</button>
              <button type="button" class="btn btn-outline btn-sm" aria-label="Remove ${esc(v.name)} from favorites" onclick="toggleFavoriteVenue(${v.id})">✕</button>
            </div>`
          )
          .join("")
      : `<div class="muted sm">Tap <strong>♡ Pin</strong> on any venue below or in Explore to lock it in for 1-tap rebooking.</div>`
    }
    ${quickPinVenues.length
      ? `<div class="quick-pin-subhead">RECOMMENDED NEAR ${esc(homeAreaName)}</div>
         ${quickPinVenues
           .map(
             (v) => `
             <div class="fav-turf-row">
               <img src="${esc(v.image_url)}" alt="${esc(v.name)}" />
               <div class="fav-turf-meta">
                 <strong>${esc(v.name)}</strong>
                 <span>${esc(v.sport)} · ${esc(v.area)} · ★ ${esc(v.rating)}</span>
               </div>
               <button type="button" class="btn btn-outline btn-sm" onclick="toggleFavoriteVenue(${v.id})">♡ Pin</button>
               <button type="button" class="btn btn-primary btn-sm" onclick="openVenueModal(${v.id})">Book</button>
             </div>`
           )
           .join("")}`
      : ""
    }
  `;

  const waGroupsHtml = prof.wa_groups.length
    ? prof.wa_groups
        .map(
          (grp, idx) => `
          <div class="wa-group-row">
            <div class="wa-group-info">
              <strong>💬 ${esc(grp.name)} <span class="mini-chip">${SPORT_ICONS[grp.sport] || "⚡"} ${esc(grp.sport || "Football")}</span></strong>
              <span>Default split: ${Number(grp.players_count || 10)} players${grp.invite_url ? " · WhatsApp Link Connected" : ""}</span>
            </div>
            <div class="wa-group-actions">
              <button type="button" class="btn btn-primary btn-sm" onclick="blastMatchPollToGroup(${idx})">📣 Call Game</button>
              ${grp.invite_url ? `<a class="btn btn-outline btn-sm" href="${esc(grp.invite_url)}" target="_blank" rel="noopener">Open Chat</a>` : ""}
              <button type="button" class="btn btn-outline btn-sm" aria-label="Remove ${esc(grp.name)}" onclick="removeWaGroup(${idx})">✕</button>
            </div>
          </div>`
        )
        .join("")
    : `<div class="muted sm">Link your real WhatsApp turf or padel groups (e.g. <em>"Sunday 8AM Turf Boys"</em>) for 1-tap availability polls &amp; ₹ cost splits.</div>`;

  const partnerRows = hasPortal
    ? `
      <div class="section-label">${esc(t("partner_portals"))}</div>
      <div class="apple-list-group">
        ${canAccessOwner() ? `<button type="button" class="apple-list-row" onclick="switchView('owner')"><span class="apple-row-lead"><span class="apple-row-ico ico-green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18"/></svg></span><span><span class="apple-row-title">${esc(t("owner_dash_btn"))}</span><span class="apple-row-sub">Slots, walk-ins, QR desk &amp; payouts</span></span></span><span class="row-val">›</span></button>` : ""}
        ${canAccessOrganizer() ? `<button type="button" class="apple-list-row" onclick="switchView('organizer')"><span class="apple-row-lead"><span class="apple-row-ico ico-coral"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg></span><span><span class="apple-row-title">${esc(t("nav_organizer"))}</span><span class="apple-row-sub">Registrations, Bib scan &amp; fixtures</span></span></span><span class="row-val">›</span></button>` : ""}
        ${canAccessAdmin() ? `<button type="button" class="apple-list-row" onclick="switchView('admin')"><span class="apple-row-lead"><span class="apple-row-ico ico-indigo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg></span><span><span class="apple-row-title">${esc(t("admin_console_btn"))}</span><span class="apple-row-sub">Approvals, settlements &amp; PIN rotation</span></span></span><span class="row-val">›</span></button>` : ""}
      </div>`
    : `
      <div class="section-label">${esc(t("for_owners_orgs"))}</div>
      <div class="apple-list-group">
        <button type="button" class="apple-list-row" onclick="openListTurfModal()">
          <span class="apple-row-lead"><span class="apple-row-ico ico-green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><line x1="12" y1="5" x2="12" y2="19"/></svg></span><span><span class="apple-row-title">${esc(t("footer_list_turf"))}</span><span class="apple-row-sub">Onboard your turf or court on PlayPass</span></span></span>
          <span class="row-val">›</span>
        </button>
        <button type="button" class="apple-list-row" onclick="openHostEventModal()">
          <span class="apple-row-lead"><span class="apple-row-ico ico-coral"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg></span><span><span class="apple-row-title">${esc(t("footer_host_event"))}</span><span class="apple-row-sub">Publish marathons, runs &amp; knockout cups</span></span></span>
          <span class="row-val">›</span>
        </button>
        <button type="button" class="apple-list-row" onclick="openPartnerLoginModal('owner')">
          <span class="apple-row-lead"><span class="apple-row-ico ico-blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/></svg></span><span><span class="apple-row-title">${esc(t("footer_owner_login"))}</span><span class="apple-row-sub">Manage daily board &amp; check-ins</span></span></span>
          <span class="row-val">›</span>
        </button>
        <button type="button" class="apple-list-row" onclick="openPartnerLoginModal('organizer')">
          <span class="apple-row-lead"><span class="apple-row-ico ico-purple"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="16" y1="2" x2="16" y2="6"/></svg></span><span><span class="apple-row-title">${esc(t("footer_org_login"))}</span><span class="apple-row-sub">Participant gate &amp; live fixtures</span></span></span>
          <span class="row-val">›</span>
        </button>
      </div>`;

  const lbData = state.leaderboard || { leaders: [], you: null, total_players: 0 };
  const lbSport = state.leaderboardSport || "All";
  const allLeaders = lbData.leaders || [];
  const nextRival = lbData.you && allLeaders.length
    ? allLeaders.find((r) => r.rank === lbData.you.rank - 1)
    : null;
  const rivalryBannerHtml = lbData.you
    ? `<div class="rivalry-callout">
         <div>
           <strong>Indore Rank #${lbData.you.rank} of ${lbData.total_players} · ${stats.tierInfo.name} (${stats.xp} XP)</strong>
           <span>${nextRival ? `${Math.max(10, nextRival.xp - lbData.you.xp)} XP behind #${nextRival.rank} ${esc(nextRival.name)} — 1 match pushes you up!` : "Holding Top Rank on this board! Share your card to defend it."}</span>
         </div>
         <button type="button" class="btn btn-primary btn-sm" onclick="challengeIndoreRivals()">⚡ Challenge Friends</button>
       </div>`
    : `<div class="rivalry-callout">
         <div>
           <strong>Climb Indore's Athlete Standings</strong>
           <span>Play a match or marathon to claim your Indore Rank &amp; unlock ${stats.tierInfo.next || "Indore Elite"} Tier.</span>
         </div>
         <button type="button" class="btn btn-primary btn-sm" onclick="applyProfileFiltersToExplore()">Book Match →</button>
       </div>`;

  const top3 = allLeaders.slice(0, 3);
  const podiumOrder = top3.length === 3 ? [top3[1], top3[0], top3[2]] : top3;
  const podiumHtml = podiumOrder.length
    ? `<div class="lb-podium">
        ${podiumOrder
          .map((p) => {
            const pInit = String(p.name || "A").trim().slice(0, 1).toUpperCase();
            return `
            <div class="podium-slot rank-${p.rank} ${p.is_me ? "is-me" : ""}">
              <span class="podium-medal-num">#${p.rank}${p.rank === 1 ? " LEADER" : ""}</span>
              <div class="podium-avatar" aria-hidden="true">${esc(pInit)}</div>
              <div class="podium-name">${esc(p.name)}</div>
              <div class="podium-sub">${esc(p.primary_sport)} · ${p.strain} Str</div>
              <div class="podium-xp">${p.xp} XP</div>
            </div>`;
          })
          .join("")}
      </div>`
    : "";

  const restLeaders = allLeaders.slice(3, 7);
  const lbRowsHtml = allLeaders.length
    ? `${podiumHtml}${
        restLeaders.length
          ? `<div class="lb-list">${restLeaders
              .map(
                (e) => `
              <div class="lb-row ${e.is_me ? "is-me" : ""}">
                <span class="lb-rank">#${e.rank}</span>
                <div class="lb-meta">
                  <strong>${esc(e.name)}${e.jersey_number ? ` <span class="mini-chip">#${esc(e.jersey_number)}</span>` : ""}${e.is_me ? ` <span class="mini-chip">You</span>` : ""}</strong>
                  <span>${SPORT_ICONS[e.primary_sport] || "⚡"} ${esc(e.primary_sport)} · ${esc(e.archetype)} · ${esc(e.tier)}</span>
                </div>
                <div class="lb-score-col">
                  <strong>${e.xp} XP</strong>
                  <span>${e.strain} Strain · ${e.matches}G</span>
                </div>
              </div>`
              )
              .join("")}</div>`
          : ""
      }`
    : `<div class="muted sm">Loading Indore athlete standings...</div>`;

  const pinnedBadgeObj = stats.badges.find((b) => b.id === prof.featured_badge) || stats.badges.find((b) => b.earned) || stats.badges[0];
  const closestGoalBadge = stats.badges.find((b) => !b.earned);
  const watermarkNum = prof.jersey_number ? prof.jersey_number : String(stats.totalBookings || 0).padStart(2, "0");

  const earnedCount = stats.badges.filter((b) => b.earned).length;
  const hoursTarget = Math.max(4, Math.round(goalTarget * 1.5));
  const ringGamesPct = Math.min(100, Math.round((stats.thisMonthCount / Math.max(1, goalTarget)) * 100));
  const ringHoursPct = Math.min(100, Math.round((stats.totalHours / hoursTarget) * 100));
  const ringBadgesPct = Math.min(100, Math.round((earnedCount / stats.badges.length) * 100));
  const strainNum = Number(stats.strainScore || 0);
  const readinessLabel = strainNum >= 14 ? "Peak Form" : strainNum >= 6 ? "Optimal Load" : "Fresh & Ready";

  const progRatio = (b) => {
    if (b.earned) return 100;
    const parts = String(b.prog || "0/1").split("/");
    const num = parseFloat(parts[0]) || 0;
    const den = parseFloat(parts[1]) || 1;
    return Math.max(4, Math.min(100, Math.round((num / den) * 100)));
  };

  root.innerHTML = `
    <div class="profile-masthead">
      <div>
        <div class="profile-spec-kicker">PLAYPASS ATHLETE EDITION // INDORE · 22.7°N</div>
        <h2>${state.user ? esc(displayName) : "ATHLETE LOCKER"}</h2>
        <p>${esc(stats.tierInfo.name)} Tier · ${stats.xp} XP · ${prof.handle ? `@${esc(prof.handle.replace(/^@+/, ""))} · ` : ""}${esc(homeAreaName)}</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn btn-outline" onclick="applyProfileFiltersToExplore()">Explore For Me →</button>
        <button type="button" class="btn ${state.user ? "btn-outline" : "btn-primary"}" onclick="openAuthModal()">${esc(state.user ? t("sign_out_switch") : t("sign_in"))}</button>
      </div>
    </div>

    <div class="profile-hero-bento">
      ${buildAthletePassCardHtml(prof, stats)}

      <div class="play-goal-card">
        <div class="goal-header">
          <div>
            <div class="section-kicker" style="margin-bottom:2px">PERFORMANCE TELEMETRY</div>
            <strong>${stats.thisMonthCount} / ${goalTarget} games this month</strong>
          </div>
          <div class="stepper-box">
            <button type="button" class="stepper-btn" aria-label="Decrease monthly goal" onclick="stepMonthlyGoal(-1)">-</button>
            <strong style="padding:0 6px">${goalTarget}</strong>
            <button type="button" class="stepper-btn" aria-label="Increase monthly goal" onclick="stepMonthlyGoal(1)">+</button>
          </div>
        </div>

        <div class="fitness-rings-row">
          <div class="fitness-ring-svg-wrap" aria-label="Activity rings showing ${ringGamesPct}% games, ${ringHoursPct}% turf hours, ${ringBadgesPct}% medals">
            <svg viewBox="0 0 144 144" width="144" height="144">
              <circle cx="72" cy="72" r="61" fill="none" stroke="rgba(255,55,95,0.16)" stroke-width="11"/>
              <circle cx="72" cy="72" r="47" fill="none" stroke="rgba(0,230,118,0.16)" stroke-width="11"/>
              <circle cx="72" cy="72" r="33" fill="none" stroke="rgba(10,132,255,0.16)" stroke-width="11"/>
              <g transform="rotate(-90 72 72)">
                <circle cx="72" cy="72" r="61" fill="none" stroke="#ff375f" stroke-width="11" stroke-linecap="round" stroke-dasharray="${(2 * Math.PI * 61).toFixed(1)}" stroke-dashoffset="${((2 * Math.PI * 61) * (1 - ringGamesPct / 100)).toFixed(1)}"/>
                <circle cx="72" cy="72" r="47" fill="none" stroke="#00e676" stroke-width="11" stroke-linecap="round" stroke-dasharray="${(2 * Math.PI * 47).toFixed(1)}" stroke-dashoffset="${((2 * Math.PI * 47) * (1 - ringHoursPct / 100)).toFixed(1)}"/>
                <circle cx="72" cy="72" r="33" fill="none" stroke="#0a84ff" stroke-width="11" stroke-linecap="round" stroke-dasharray="${(2 * Math.PI * 33).toFixed(1)}" stroke-dashoffset="${((2 * Math.PI * 33) * (1 - ringBadgesPct / 100)).toFixed(1)}"/>
              </g>
            </svg>
            <div class="fitness-ring-center">
              <strong>${stats.strainScore}</strong>
              <span>STRAIN</span>
            </div>
          </div>
          <div class="fitness-legend-col">
            <div class="whoop-strain-pill" role="button" tabindex="0" onclick="openStrainInfoModal()" title="How Match Strain is calculated">
              <span class="ring-dot" style="margin-right:0;background:#4ade80"></span>
              <span>Strain ${stats.strainScore} · ${readinessLabel}</span>
              <span class="strain-info-q">ⓘ</span>
            </div>
            <div class="ring-metric-row">
              <div class="ring-metric-line"><span><span class="ring-dot" style="background:#ff375f"></span>Games</span><strong>${stats.thisMonthCount}/${goalTarget}</strong></div>
              <div class="ring-mini-bar"><span style="width:${ringGamesPct}%;background:#ff375f"></span></div>
            </div>
            <div class="ring-metric-row">
              <div class="ring-metric-line"><span><span class="ring-dot" style="background:#00e676"></span>Turf Hrs</span><strong>${stats.totalHours}/${hoursTarget}h</strong></div>
              <div class="ring-mini-bar"><span style="width:${ringHoursPct}%;background:#00e676"></span></div>
            </div>
            <div class="ring-metric-row">
              <div class="ring-metric-line"><span><span class="ring-dot" style="background:#0a84ff"></span>Awards</span><strong>${earnedCount}/${stats.badges.length}</strong></div>
              <div class="ring-mini-bar"><span style="width:${ringBadgesPct}%;background:#0a84ff"></span></div>
            </div>
          </div>
        </div>

        <div class="strain-formula-note">Monthly Strain (0–21): sport-weighted hours on Borg curve (${stats.monthlyHours}h · ${stats.monthlyLoad} load). <button type="button" class="link-inline-btn" onclick="openStrainInfoModal()">How it's calculated →</button></div>

        <div class="telemetry-kpi-grid">
          <button type="button" class="telemetry-kpi-cell" onclick="switchView('passes')">
            <span>Matches</span>
            <strong>${stats.totalBookings}</strong>
          </button>
          <button type="button" class="telemetry-kpi-cell" onclick="switchView('passes')">
            <span>Turf Hours</span>
            <strong style="color:#4ade80">${stats.totalHours}h</strong>
          </button>
          <button type="button" class="telemetry-kpi-cell" onclick="openNotificationsModal()">
            <span>Alerts</span>
            <strong style="color:#60a5fa">${unreadNotifs}</strong>
          </button>
        </div>
        ${mixBarHtml}
      </div>
    </div>

    <div class="profile-compete-bento">
      <div class="profile-panel-card">
        <div class="profile-panel-head">
          <div>
            <div class="section-kicker" style="margin-bottom:2px">COMPETE IN INDORE</div>
            <h3>City Leaderboard</h3>
          </div>
          <div class="apple-seg-inline" role="group" aria-label="Leaderboard sport filter">
            <button type="button" class="${lbSport === "All" ? "active" : ""}" onclick="setLeaderboardFilter('All')">All Indore</button>
            <button type="button" class="${lbSport !== "All" ? "active" : ""}" onclick="setLeaderboardFilter('${esc(prof.primary_sport)}')">${esc(prof.primary_sport)}</button>
          </div>
        </div>
        ${rivalryBannerHtml}
        <div class="profile-card-body-grow">${lbRowsHtml}</div>
        ${closestGoalBadge ? `<div class="muted sm" style="margin-top:12px">🎯 Next unlock: <strong>${esc(closestGoalBadge.name)}</strong> (${esc(closestGoalBadge.hint)}) · +150 XP</div>` : ""}
      </div>

      <div class="profile-panel-card">
        <div class="profile-panel-head">
          <div>
            <div class="section-kicker" style="margin-bottom:2px">ATHLETE MEDALLIONS</div>
            <h3>Trophy Case</h3>
          </div>
          <div style="display:flex;gap:8px;align-items:center">
            <span class="mini-chip">${earnedCount}/${stats.badges.length} Earned</span>
            <button type="button" class="btn btn-outline btn-sm" onclick="openShareProfileCard()">📤 Share</button>
          </div>
        </div>
        <div class="badges-grid awards-grid profile-card-body-grow">
          ${stats.badges
            .map(
              (b) => `
            <div class="award-medal-card ${b.earned ? "is-earned" : "is-locked"}">
              <div class="medal-recess"><div class="medal-svg-wrap">${renderMedalSvg(b)}</div></div>
              <div>
                <strong>${esc(b.name)}</strong>
                <span>${esc(b.hint)}</span>
              </div>
              <div class="medal-prog-track">
                <div class="medal-prog-bar"><span style="width:${progRatio(b)}%"></span></div>
                <div class="medal-prog-label">${b.earned ? "✓ UNLOCKED" : esc(b.prog)}</div>
              </div>
            </div>`
            )
            .join("")}
        </div>
      </div>
    </div>

    <div class="profile-action-bento">
      <div class="profile-panel-card">
        <div class="profile-panel-head">
          <div>
            <div class="section-kicker" style="margin-bottom:2px">REAL GROUP CHATS</div>
            <h3>Linked WhatsApp Groups (${prof.wa_groups.length}/8)</h3>
          </div>
          <span class="muted sm">1-tap polls &amp; ₹ splits</span>
        </div>
        <div class="fav-turfs-list profile-card-body-grow" style="margin-bottom:12px">${waGroupsHtml}</div>
        <form class="stack-form" onsubmit="addWaGroup(event)" style="gap:8px;margin-top:0">
          <div class="wag-form-row-top">
            <input type="text" id="prof-wag-name" placeholder="Group name (e.g. Sunday Turf)" maxlength="50" required />
            <input type="url" id="prof-wag-link" placeholder="chat.whatsapp.com/... link" maxlength="120" />
          </div>
          <div class="wag-form-row-bot">
            <select id="prof-wag-sport">
              ${["Football", "Cricket", "Pickleball", "Padel", "Running"].map((s) => `<option value="${s}" ${prof.primary_sport === s ? "selected" : ""}>${SPORT_ICONS[s] || ""} ${s}</option>`).join("")}
            </select>
            <input type="number" id="prof-wag-players" value="10" min="2" max="22" placeholder="Players" />
            <button type="submit" class="btn btn-primary btn-sm">+ Link Group</button>
          </div>
        </form>
      </div>

      <div class="profile-panel-card">
        <div class="profile-panel-head">
          <div>
            <div class="section-kicker" style="margin-bottom:2px">HOME COURTS</div>
            <h3>Saved Turfs &amp; Quick Rebook</h3>
          </div>
          <button type="button" class="btn btn-outline btn-sm" onclick="switchView('discover')">+ Browse</button>
        </div>
        <div class="fav-turfs-list profile-card-body-grow">${favVenuesHtml}</div>
      </div>
    </div>

    <div class="profile-prefs-bento">
      <div>
        <div class="section-label">App Preferences &amp; Smart Autofill</div>
        <div class="apple-list-group" style="margin-bottom:0">
          <div class="apple-list-row" style="cursor:default">
            <span class="apple-row-lead">
              <span class="apple-row-ico ico-green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-6-5.33-6-10a6 6 0 1 1 12 0c0 4.67-6 10-6 10z"/><circle cx="12" cy="11" r="2.5"/></svg></span>
              <span><span class="apple-row-title">Home Area · ${esc(homeAreaName)}</span><span class="apple-row-sub">Event Kit: Tee ${esc(prof.tshirt_size)} · Blood ${esc(prof.blood_group)}</span></span>
            </span>
            <button type="button" class="btn btn-outline btn-sm" onclick="openEventKitModal()">Edit</button>
          </div>

          <button type="button" class="apple-list-row" onclick="openNotificationsModal()">
            <span class="apple-row-lead">
              <span class="apple-row-ico ico-coral"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg></span>
              <span><span class="apple-row-title">Notifications &amp; Reminders</span><span class="apple-row-sub">Booking confirmations &amp; alerts</span></span>
            </span>
            <span class="row-val"><span class="apple-count-badge">${unreadNotifs}</span> ›</span>
          </button>

          <div class="apple-list-row" style="cursor:default">
            <span class="apple-row-lead">
              <span class="apple-row-ico ico-indigo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.5 13A8.5 8.5 0 1 1 11 3.5 6.8 6.8 0 0 0 20.5 13z"/></svg></span>
              <span><span class="apple-row-title">${esc(t("theme_word"))}</span><span class="apple-row-sub">${isDark ? esc(t("theme_dark")) : esc(t("theme_light"))} appearance</span></span>
            </span>
            <button type="button" class="apple-switch" role="switch" aria-checked="${isDark ? "true" : "false"}" aria-label="Toggle Dark Appearance" onclick="document.getElementById('btn-theme').click(); renderProfileHub();"></button>
          </div>

          <div class="apple-list-row" style="cursor:default">
            <span class="apple-row-lead">
              <span class="apple-row-ico ico-blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg></span>
              <span><span class="apple-row-title">${esc(t("language_word"))}</span><span class="apple-row-sub">English / हिंदी</span></span>
            </span>
            <div class="apple-seg-inline" role="group" aria-label="Language toggle">
              <button type="button" class="${state.lang !== "hi" ? "active" : ""}" onclick="if(state.lang!=='en'){applyLang('en');renderProfileHub();}">EN</button>
              <button type="button" class="${state.lang === "hi" ? "active" : ""}" onclick="if(state.lang!=='hi'){applyLang('hi');renderProfileHub();}">हिंदी</button>
            </div>
          </div>
        </div>
      </div>

      <div>
        ${partnerRows}
        <div class="apple-list-group" style="margin-bottom:0">
          <button type="button" class="apple-list-row" onclick="openPolicyModal('contact')">
            <span class="apple-row-lead">
              <span class="apple-row-ico ico-teal"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg></span>
              <span><span class="apple-row-title">Help, Refunds &amp; Support</span><span class="apple-row-sub">100% refund policy &amp; WhatsApp helpline</span></span>
            </span>
            <span class="row-val">›</span>
          </button>
        </div>
      </div>
    </div>
  `;
}

let _studioDraft = null;

function renderPassStudioModal() {
  if (!_studioDraft) return;
  const stats = computeAthleteStats();
  const skins = getPassSkinCatalog(stats, getPlayerProfile());
  const activeSkinObj = skins.find((s) => s.key === _studioDraft.card_skin) || skins[0];
  const roles = SPORT_ROLES_MAP[_studioDraft.primary_sport] || SPORT_ROLES_MAP.Football;
  const sides = _studioDraft.primary_sport === "Running" ? ["Road", "Trail"] : ["Right", "Left", "Both"];

  const previewHtml = buildAthletePassCardHtml(_studioDraft, stats, { isStudio: true });
  const skinLockedNote = activeSkinObj && !activeSkinObj.unlocked
    ? `<div class="muted sm" style="margin-top:6px;color:var(--coral-text)">🔒 Previewing <strong>${esc(activeSkinObj.name)}</strong> (${esc(activeSkinObj.desc)} to equip permanently).</div>`
    : "";

  showModal(`
    <div class="modal-content" style="padding-top:26px">
      <div class="section-kicker">ATHLETE PASS STUDIO</div>
      <h2 style="margin:0 0 12px">Build Your Player Card</h2>
      <div class="studio-wrap">
        <div class="studio-preview-box">${previewHtml}</div>
        ${skinLockedNote}

        <div class="form-row">
          <label>Player Name <input type="text" value="${esc(_studioDraft.display_name || "")}" maxlength="80" oninput="updateStudioDraft({display_name:this.value}, false)" /></label>
          <label>@Handle <input type="text" value="${esc(_studioDraft.handle || "")}" placeholder="aarav_10" maxlength="22" oninput="updateStudioDraft({handle:this.value.replace(/^@+/,'')}, false)" /></label>
        </div>

        <div class="form-row">
          <label>Kit # (0–99) <input type="text" value="${esc(_studioDraft.jersey_number || "")}" placeholder="10" maxlength="2" oninput="updateStudioDraft({jersey_number:this.value.replace(/\\D/g,'').slice(0,2)}, false)" /></label>
          <label>Crew / Club Name <input type="text" value="${esc(_studioDraft.club_tag || "")}" placeholder="Palasia United" maxlength="28" oninput="updateStudioDraft({club_tag:this.value}, false)" /></label>
        </div>

        <div>
          <div class="studio-section-title">Primary Sport &amp; Signature Role</div>
          <div class="studio-chip-row" style="margin-bottom:8px">
            ${["Football", "Cricket", "Padel", "Pickleball", "Running"].map((sp) => `<button type="button" class="studio-chip ${_studioDraft.primary_sport === sp ? "active" : ""}" onclick="updateStudioDraft({primary_sport:'${sp}', position:'${(SPORT_ROLES_MAP[sp] || [])[0] || ""}', dominant_side:'${sp === "Running" ? "Road" : "Right"}'}, true)">${SPORT_ICONS[sp] || ""} ${sp}</button>`).join("")}
          </div>
          <div class="studio-chip-row">
            ${roles.map((r) => `<button type="button" class="studio-chip ${_studioDraft.position === r ? "active" : ""}" onclick="updateStudioDraft({position:'${esc(r)}'}, true)">${esc(r)}</button>`).join("")}
          </div>
        </div>

        <div class="form-row">
          <div>
            <div class="studio-section-title">${_studioDraft.primary_sport === "Running" ? "Preferred Terrain" : "Strong Foot / Hand"}</div>
            <div class="studio-chip-row">
              ${sides.map((sd) => `<button type="button" class="studio-chip ${(_studioDraft.dominant_side || "Right") === sd ? "active" : ""}" onclick="updateStudioDraft({dominant_side:'${sd}'}, true)">${sd}</button>`).join("")}
            </div>
          </div>
          <div>
            <div class="studio-section-title">Match Status</div>
            <div class="studio-chip-row">
              ${["Open to Play", "Looking for Squad", "Weekend Regular", "Matchday Ready"].map((st) => `<button type="button" class="studio-chip ${(_studioDraft.match_status || "Open to Play") === st ? "active" : ""}" onclick="updateStudioDraft({match_status:'${st}'}, true)">${st}</button>`).join("")}
            </div>
          </div>
        </div>

        <div>
          <div class="studio-section-title">Playstyle Archetype</div>
          <div class="studio-chip-row">
            ${["Playmaker", "Clutch Striker", "Brick Wall", "All-Rounder", "Pace Setter", "Night Grinder", "Box Dominator", "Net Boss"].map((ar) => `<button type="button" class="studio-chip ${(_studioDraft.archetype || "Playmaker") === ar ? "active" : ""}" onclick="updateStudioDraft({archetype:'${ar}'}, true)">⚡ ${ar}</button>`).join("")}
          </div>
        </div>

        <div class="form-row">
          <label>Home Turf Ground
            <select onchange="updateStudioDraft({home_venue_id:Number(this.value||0)}, true)">
              <option value="0">None selected</option>
              ${state.venues.map((v) => `<option value="${v.id}" ${Number(_studioDraft.home_venue_id || 0) === v.id ? "selected" : ""}>${esc(v.name)} (${esc(v.area)})</option>`).join("")}
            </select>
          </label>
          <label>Pinned Showcase Trophy
            <select onchange="updateStudioDraft({featured_badge:this.value}, true)">
              <option value="">Auto Showcase</option>
              ${stats.badges.map((bd) => `<option value="${bd.id}" ${_studioDraft.featured_badge === bd.id ? "selected" : ""}>${esc(bd.name)}${bd.earned ? " ✓" : " (Chasing)"}</option>`).join("")}
            </select>
          </label>
        </div>

        <div>
          <div class="studio-section-title">Card Finish (Earn Prestige Kits As You Play)</div>
          <div class="studio-skin-grid">
            ${skins.map((sk) => `<button type="button" class="studio-skin-tile ${_studioDraft.card_skin === sk.key ? "active" : ""} ${sk.unlocked ? "" : "is-locked"}" onclick="updateStudioDraft({card_skin:'${sk.key}'}, true)"><strong>${sk.unlocked ? "" : "🔒 "}${esc(sk.name)}</strong><span>${esc(sk.desc)}</span></button>`).join("")}
          </div>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <div>
            <div class="studio-section-title">Spotlight Palette</div>
            <div class="color-swatches-row">
              ${[["emerald", "#047857"], ["blue", "#0369a1"], ["coral", "#b91c1c"], ["indigo", "#4338ca"], ["graphite", "#374151"]]
                .map(([key, hex]) => `<button type="button" class="swatch-btn ${_studioDraft.avatar_color === key ? "active" : ""}" style="background:${hex}" aria-label="Accent ${key}" onclick="updateStudioDraft({avatar_color:'${key}'}, true)"></button>`)
                .join("")}
            </div>
          </div>
          <button type="button" class="btn btn-primary" onclick="saveStudioDraft()">Save Athlete Pass</button>
        </div>
      </div>
    </div>
  `);
}

window.openPassStudioModal = () => {
  const cur = getPlayerProfile();
  _studioDraft = {
    ...cur,
    display_name: state.user?.name || "PlayPass Athlete",
  };
  renderPassStudioModal();
};

window.updateStudioDraft = (patch, fullRerender = true) => {
  if (!_studioDraft) return;
  Object.assign(_studioDraft, patch);
  if (fullRerender) {
    renderPassStudioModal();
  } else {
    const stats = computeAthleteStats();
    const box = document.querySelector(".studio-preview-box");
    if (box) box.innerHTML = buildAthletePassCardHtml(_studioDraft, stats, { isStudio: true });
  }
};

window.saveStudioDraft = async () => {
  if (!_studioDraft) return;
  const stats = computeAthleteStats();
  const skins = getPassSkinCatalog(stats, getPlayerProfile());
  const chosenSkin = skins.find((s) => s.key === _studioDraft.card_skin);
  let skinNote = "";
  if (chosenSkin && !chosenSkin.unlocked) {
    _studioDraft.card_skin = getPlayerProfile().card_skin || "classic";
    skinNote = ` (${chosenSkin.name} kept locked until ${chosenSkin.desc.replace("Unlock: ", "")})`;
  }
  const toSave = { ..._studioDraft };
  closeModal();
  await savePlayerProfile(toSave, { toastMsg: `Athlete Pass saved!${skinNote}` });
  loadLeaderboardData(state.leaderboardSport || "All");
};

window.openEventKitModal = () => {
  const prof = getPlayerProfile();
  showModal(`
    <div class="modal-content" style="padding-top:26px">
      <div class="section-kicker">CHECKOUT &amp; RUNNER AUTOFILL</div>
      <h2 style="margin:0 0 12px">Home Area &amp; Event Kit</h2>
      <form class="stack-form" onsubmit="saveEventKitForm(event)">
        <label>Home Indore Area
          <select id="prof-kit-area">
            ${Object.entries(AREA_COORDS_LABELS).map(([coord, lbl]) => `<option value="${coord}" ${prof.home_area === coord ? "selected" : ""}>${esc(lbl)}</option>`).join("")}
          </select>
        </label>
        <div class="form-row">
          <label>T-Shirt Size
            <select id="prof-kit-tshirt">
              ${["XS", "S", "M", "L", "XL", "XXL"].map((sz) => `<option value="${sz}" ${prof.tshirt_size === sz ? "selected" : ""}>${sz}</option>`).join("")}
            </select>
          </label>
          <label>Blood Group
            <select id="prof-kit-blood">
              ${["O+", "A+", "B+", "AB+", "O-", "A-", "B-", "AB-"].map((bg) => `<option value="${bg}" ${prof.blood_group === bg ? "selected" : ""}>${bg}</option>`).join("")}
            </select>
          </label>
        </div>
        <label>Emergency Contact (Auto-filled in Marathon Waivers) <input type="tel" id="prof-kit-emerg" value="${esc(prof.emergency_contact || "")}" placeholder="10-digit family mobile" maxlength="10" /></label>
        <button type="submit" class="btn btn-primary">Save Preferences</button>
      </form>
    </div>
  `);
};

window.saveEventKitForm = async (e) => {
  e.preventDefault();
  const patch = {
    home_area: document.getElementById("prof-kit-area")?.value || "22.7244,75.8839",
    tshirt_size: document.getElementById("prof-kit-tshirt")?.value || "M",
    blood_group: document.getElementById("prof-kit-blood")?.value || "O+",
    emergency_contact: document.getElementById("prof-kit-emerg")?.value.trim() || "",
  };
  closeModal();
  await savePlayerProfile(patch, { toastMsg: "Home area & Event Kit defaults saved!" });
};

window.toggleProfileEdit = (editing) => {
  if (editing) openPassStudioModal();
  else closeModal();
};

window.stepMonthlyGoal = (delta) => {
  const cur = Number(getPlayerProfile().monthly_goal || 4);
  const next = Math.max(1, Math.min(30, cur + delta));
  savePlayerProfile({ monthly_goal: next }, { toastMsg: `Monthly target set to ${next} games.` });
};

window.addWaGroup = async (e) => {
  e.preventDefault();
  const name = document.getElementById("prof-wag-name")?.value.trim();
  if (!name) return;
  const rawUrl = (document.getElementById("prof-wag-link")?.value || "").trim();
  const cleanUrl = /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9_-]{8,48}$/.test(rawUrl) ? rawUrl : "";
  if (rawUrl && !cleanUrl) {
    showToast("Paste a valid https://chat.whatsapp.com/... invite link or leave link blank.");
    return;
  }
  const sport = document.getElementById("prof-wag-sport")?.value || getPlayerProfile().primary_sport || "Football";
  const players_count = Math.max(2, Math.min(22, Number(document.getElementById("prof-wag-players")?.value || 10)));
  const prof = getPlayerProfile();
  const nextGroups = [...prof.wa_groups, { name, invite_url: cleanUrl, sport, players_count }].slice(0, 8);
  await savePlayerProfile({ wa_groups: nextGroups }, { toastMsg: `Linked "${name}" WhatsApp group!` });
};

window.removeWaGroup = async (idx) => {
  const prof = getPlayerProfile();
  const nextGroups = prof.wa_groups.filter((_, i) => i !== idx);
  await savePlayerProfile({ wa_groups: nextGroups }, { toastMsg: "WhatsApp group unlinked." });
};

window.blastMatchPollToGroup = (idx) => {
  const prof = getPlayerProfile();
  const grp = (prof.wa_groups || [])[idx];
  if (!grp) return;
  const area = AREA_COORDS_LABELS[prof.home_area] || "Indore";
  const msg = `🔥 *${grp.name} — Who's IN for ${grp.sport}?*\n📍 Area: ${area}\n👥 Target Squad: ${grp.players_count} players\n📲 Book & check live open slots on PlayPass:\n${window.location.origin}\n\nReply IN with your preferred time!`;
  window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
};

window.applyProfileFiltersToExplore = () => {
  const prof = getPlayerProfile();
  applySavedAreaPreference(prof.home_area);
  switchView("discover");
  setDiscoverTab("venues");
  if (prof.primary_sport && prof.primary_sport !== "Running") {
    state.sport = prof.primary_sport;
    document.querySelectorAll("#sport-pills .pill").forEach((p) => p.classList.toggle("active", p.dataset.sport === prof.primary_sport));
  }
  loadAllData();
  showToast(`Filtered for ${prof.primary_sport} near ${AREA_COORDS_LABELS[prof.home_area] || "you"}!`);
};

window.openProfileSheet = () => {
  switchView("profile");
};

window.openStrainInfoModal = () => {
  const stats = computeAthleteStats();
  showModal(`
    <div class="modal-content" style="padding-top:26px">
      <div class="section-kicker">TELEMETRY MODEL</div>
      <h2 style="margin:0 0 8px">How Match Strain Works</h2>
      <p class="muted sm" style="margin:0 0 14px">Modeled on the 0.0–21.0 WHOOP Borg scale using your active bookings this calendar month so it scales realistically without saturating after a few games.</p>
      <div class="split-box sm" style="display:flex;flex-direction:column;gap:8px">
        <div><strong>1. Weighted Monthly Load (${stats.monthlyLoad}):</strong> Each booking this month adds <code>(hours &times; sport_intensity &times; time_grit)</code>.</div>
        <div><strong>2. Sport Multipliers:</strong> Running/Events <strong>1.50&times;</strong> · Football/Squash <strong>1.35&times;</strong> · Badminton <strong>1.30&times;</strong> · Padel <strong>1.20&times;</strong> · Pickleball <strong>1.15&times;</strong> · Box Cricket <strong>1.05&times;</strong> (+8% grit for Dawn 6–10 AM or Floodlight 7 PM+ slots).</div>
        <div><strong>3. Logarithmic Curve:</strong> <code>Strain = 21 &times; (1 &minus; e<sup>&minus;0.22 &times; load</sup>)</code> &rarr; currently <strong>${stats.strainScore} / 21.0</strong> from <strong>${stats.monthlyHours}h</strong> played this month.</div>
      </div>
    </div>
  `);
};

const SHARE_ACCENT_PALETTES = {
  emerald: { primary: "#00c853", secondary: "#0b8043", glow: "rgba(0, 214, 100, 0.34)" },
  blue: { primary: "#0a84ff", secondary: "#0040dd", glow: "rgba(10, 132, 255, 0.36)" },
  coral: { primary: "#ff6b35", secondary: "#c93b10", glow: "rgba(255, 107, 53, 0.36)" },
  indigo: { primary: "#5e5ce6", secondary: "#3634a3", glow: "rgba(94, 92, 230, 0.36)" },
  graphite: { primary: "#a1a1aa", secondary: "#48484a", glow: "rgba(161, 161, 170, 0.28)" },
};

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawAthleteShareCanvas() {
  const canvas = document.getElementById("athlete-share-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const prof = getPlayerProfile();
  const stats = computeAthleteStats();
  const pal = SHARE_ACCENT_PALETTES[prof.avatar_color] || SHARE_ACCENT_PALETTES.emerald;
  const W = canvas.width;
  const H = canvas.height;
  const name = state.user?.name || "PlayPass Athlete";
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || "").join("") || "PP";
  const handle = prof.handle ? `@${prof.handle.replace(/^@+/, "")}` : "Indore Player";
  const areaLabel = AREA_COORDS_LABELS[prof.home_area] || "Indore";
  const goalTarget = Math.max(1, Number(prof.monthly_goal || 6));
  const hoursTarget = Math.max(4, Math.round(goalTarget * 1.5));
  const earnedCount = stats.badges.filter((b) => b.earned).length;
  const gamesPct = Math.min(1, stats.thisMonthCount / goalTarget);
  const hoursPct = Math.min(1, stats.totalHours / hoursTarget);
  const medalsPct = Math.min(1, earnedCount / Math.max(1, stats.badges.length));

  // 1. Deep dark stadium background + spotlight
  ctx.fillStyle = "#06090c";
  ctx.fillRect(0, 0, W, H);

  const g1 = ctx.createRadialGradient(W * 0.8, H * 0.14, 30, W * 0.8, H * 0.14, 580);
  g1.addColorStop(0, pal.glow);
  g1.addColorStop(1, "rgba(6, 9, 12, 0)");
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);

  const g2 = ctx.createRadialGradient(W * 0.16, H * 0.85, 20, W * 0.16, H * 0.85, 500);
  g2.addColorStop(0, "rgba(10, 132, 255, 0.22)");
  g2.addColorStop(1, "rgba(6, 9, 12, 0)");
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural grid
  ctx.strokeStyle = "rgba(255, 255, 255, 0.04)";
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 60) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }
  for (let y = 0; y < H; y += 60) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }

  // Outer card frame
  drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 44);
  ctx.fillStyle = "rgba(16, 20, 26, 0.88)";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
  ctx.stroke();

  // Giant Nike-style jersey watermark
  const cardWatermark = prof.jersey_number ? prof.jersey_number : String(stats.totalBookings || 0).padStart(2, "0");
  ctx.fillStyle = "rgba(255, 255, 255, 0.045)";
  ctx.font = "900 220px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(cardWatermark, W - 72, 300);
  ctx.textAlign = "left";

  // Header badge & PlayPass mark
  const skinColors = {
    volt: "#a3e635",
    gold: "#eab308",
    holo: "#a855f7",
    carbon: "#64748b",
    turf: "#10b981",
    crimson: "#ef4444",
  };
  const badgeCol = skinColors[prof.card_skin] || pal.primary;
  ctx.fillStyle = badgeCol;
  drawRoundedRect(ctx, 88, 92, 260, 38, 19);
  ctx.fill();
  ctx.fillStyle = (prof.card_skin === "gold" || prof.card_skin === "volt" || (!prof.card_skin || prof.card_skin === "classic") && (prof.avatar_color || "emerald") === "emerald") ? "#04120a" : "#ffffff";
  ctx.font = "800 16px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(`PLAYPASS · ${String(stats.tierInfo.name).toUpperCase()}`, 108, 117);

  ctx.fillStyle = "rgba(255,255,255,0.68)";
  ctx.font = "700 18px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(`${stats.xp} XP · ${(prof.club_tag || areaLabel).toUpperCase().slice(0, 22)}`, W - 88, 117);
  ctx.textAlign = "left";

  // Initials Avatar + Identity
  const avGrad = ctx.createLinearGradient(88, 168, 200, 280);
  avGrad.addColorStop(0, badgeCol);
  avGrad.addColorStop(1, pal.secondary);
  drawRoundedRect(ctx, 88, 168, 112, 112, 32);
  ctx.fillStyle = avGrad;
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 44px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(initials, 144, 240);
  ctx.textAlign = "left";

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 42px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(name.slice(0, 20), 224, 212);

  ctx.fillStyle = "rgba(255,255,255,0.78)";
  ctx.font = "600 21px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(`${handle} · ${prof.archetype || "Playmaker"} · ${prof.primary_sport || "Football"}`, 224, 248);

  if (prof.bio) {
    ctx.fillStyle = "rgba(255,255,255,0.58)";
    ctx.font = "500 19px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(`“${prof.bio.slice(0, 48)}”`, 224, 279);
  }

  // Concentric Activity Rings Panel
  drawRoundedRect(ctx, 88, 322, W - 176, 320, 32);
  ctx.fillStyle = "rgba(255, 255, 255, 0.045)";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.10)";
  ctx.stroke();

  const cx = 246;
  const cy = 482;
  const rings = [
    { r: 108, pct: gamesPct, color: "#ff375f", track: "rgba(255,55,95,0.18)" },
    { r: 81, pct: hoursPct, color: "#00d664", track: "rgba(0,214,100,0.18)" },
    { r: 54, pct: medalsPct, color: "#0a84ff", track: "rgba(10,132,255,0.18)" },
  ];
  rings.forEach((rg) => {
    ctx.beginPath();
    ctx.arc(cx, cy, rg.r, 0, Math.PI * 2);
    ctx.strokeStyle = rg.track;
    ctx.lineWidth = 20;
    ctx.stroke();
    if (rg.pct > 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, rg.r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * rg.pct);
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = 20;
      ctx.lineCap = "round";
      ctx.stroke();
    }
  });

  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.font = "800 30px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(stats.strainScore, cx, cy + 7);
  ctx.fillStyle = "rgba(255,255,255,0.62)";
  ctx.font = "700 13px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText("STRAIN", cx, cy + 27);
  ctx.textAlign = "left";

  // Ring Legend Right Column
  const lx = 406;
  ctx.fillStyle = pal.primary;
  ctx.font = "800 18px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(`MATCH STRAIN ${stats.strainScore} / 21.0`, lx, 386);

  const legend = [
    { color: "#ff375f", label: "Monthly Games", val: `${stats.thisMonthCount} / ${goalTarget} games`, y: 444 },
    { color: "#00d664", label: "Turf Hours", val: `${stats.totalHours}h logged`, y: 506 },
    { color: "#0a84ff", label: "Awards Unlocked", val: `${earnedCount} / ${stats.badges.length} medals`, y: 568 },
  ];
  legend.forEach((row) => {
    ctx.fillStyle = row.color;
    ctx.beginPath();
    ctx.arc(lx + 10, row.y - 7, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.72)";
    ctx.font = "600 20px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(row.label, lx + 30, row.y);
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 22px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(row.val, W - 122, row.y);
    ctx.textAlign = "left";
  });

  // 3 KPI Tiles Row
  const kpis = [
    { label: "MATCHES", val: String(stats.totalBookings) },
    { label: "TURF HOURS", val: `${stats.totalHours}h` },
    { label: "SPORTS", val: String(stats.distinctSportsCount || 1) },
  ];
  const tileW = (W - 176 - 32) / 3;
  kpis.forEach((k, idx) => {
    const tx = 88 + idx * (tileW + 16);
    drawRoundedRect(ctx, tx, 676, tileW, 134, 24);
    ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.font = "700 15px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(k.label, tx + 24, 718);
    ctx.fillStyle = idx === 1 ? pal.primary : "#ffffff";
    ctx.font = "800 44px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(k.val, tx + 24, 778);
  });

  // Trophy Hex Row
  ctx.fillStyle = "rgba(255,255,255,0.62)";
  ctx.font = "700 16px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText("TROPHY CASE", 88, 862);

  const hexStep = (W - 176) / stats.badges.length;
  stats.badges.forEach((b, i) => {
    const hx = 88 + hexStep * i + hexStep / 2;
    const hy = 934;
    const hr = 42;
    ctx.beginPath();
    for (let s = 0; s < 6; s++) {
      const ang = (Math.PI / 3) * s - Math.PI / 2;
      const px = hx + hr * Math.cos(ang);
      const py = hy + hr * Math.sin(ang);
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = b.earned ? "rgba(255, 255, 255, 0.12)" : "rgba(255, 255, 255, 0.03)";
    ctx.fill();
    ctx.strokeStyle = b.earned ? b.c1 : "rgba(255,255,255,0.16)";
    ctx.lineWidth = b.earned ? 3 : 1.5;
    ctx.stroke();

    ctx.fillStyle = b.earned ? b.c1 : "rgba(255,255,255,0.35)";
    ctx.font = "700 15px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(b.earned ? "★" : b.prog, hx, hy + 6);
    ctx.fillStyle = b.earned ? "#ffffff" : "rgba(255,255,255,0.45)";
    ctx.font = "600 13px -apple-system, BlinkMacSystemFont, sans-serif";
    const shortMap = { early: "Dawn", night: "Lights", squad: "Skipper", run: "Podium", all: "Dual", review: "Insider" };
    ctx.fillText(shortMap[b.id] || b.name.split(" ")[0], hx, hy + 64);
  });
  ctx.textAlign = "left";

  // Footer
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.font = "600 17px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText("PLAYPASS · INDORE SPORTS EDITION", 88, H - 78);
  ctx.textAlign = "right";
  ctx.fillText("playpass-indore.onrender.com", W - 88, H - 78);
  ctx.textAlign = "left";
}

window.openShareProfileCard = () => {
  const prof = getPlayerProfile();
  const stats = computeAthleteStats();
  showModal(`
    <div class="modal-content" style="padding-top:26px">
      <div class="section-kicker">ATHLETE COLLECTOR CARD</div>
      <h2 style="margin:0 0 6px">Share Your PlayPass Card</h2>
      <p class="muted sm" style="margin:0 0 14px">High-resolution PNG pass synced with your live Strain, Activity Rings &amp; Trophy medals.</p>
      <div class="share-card-preview-wrap">
        <canvas id="athlete-share-canvas" class="share-card-canvas" width="900" height="1120"></canvas>
        <div class="cta-row" style="width:100%;justify-content:center;flex-wrap:wrap">
          <button type="button" class="btn btn-primary" onclick="nativeShareAthleteCard()">📤 Share Image</button>
          <button type="button" class="btn btn-outline" onclick="downloadAthleteShareCard()">↓ Download PNG</button>
          <button type="button" class="btn btn-outline" onclick="whatsappShareAthleteCard()">💬 WhatsApp</button>
        </div>
      </div>
    </div>
  `);
  requestAnimationFrame(drawAthleteShareCanvas);
};

window.downloadAthleteShareCard = () => {
  const canvas = document.getElementById("athlete-share-canvas");
  if (!canvas) return;
  const url = canvas.toDataURL("image/png");
  const a = document.createElement("a");
  a.href = url;
  a.download = `playpass-athlete-${(getPlayerProfile().handle || "card").replace(/[^a-z0-9_-]/gi, "")}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  showToast("Athlete Card PNG downloaded!");
};

window.nativeShareAthleteCard = async () => {
  const canvas = document.getElementById("athlete-share-canvas");
  if (!canvas) return;
  const stats = computeAthleteStats();
  const name = state.user?.name || "PlayPass Athlete";
  const shareText = `${name} on PlayPass · Match Strain ${stats.strainScore} · ${stats.totalBookings} matches · ${stats.totalHours}h logged`;
  try {
    if (navigator.share && canvas.toBlob) {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
      if (blob) {
        const file = new File([blob], "playpass-athlete-card.png", { type: "image/png" });
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share({ title: "My PlayPass Athlete Card", text: shareText, files: [file] });
          return;
        }
      }
      await navigator.share({ title: "My PlayPass Athlete Card", text: shareText, url: window.location.origin });
      return;
    }
  } catch (err) {
    if (err && err.name === "AbortError") return;
  }
  window.downloadAthleteShareCard();
};

window.whatsappShareAthleteCard = () => {
  const stats = computeAthleteStats();
  const prof = getPlayerProfile();
  const name = state.user?.name || "PlayPass Athlete";
  const earned = stats.badges.filter((b) => b.earned).length;
  const msg = `Check out my PlayPass Athlete Card! 🏆\n${name} (${prof.primary_sport || "Football"} · ${AREA_COORDS_LABELS[prof.home_area] || "Indore"})\n• Matches: ${stats.totalBookings} (${stats.totalHours}h turf time)\n• Match Strain: ${stats.strainScore}/21.0\n• Medals Earned: ${earned}/${stats.badges.length}\nBook a game: ${window.location.origin}`;
  window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
};

const EVENT_PRESETS = {
  marathon: {
    title: "Indore Sunday 5K & 10K Run",
    category: "Marathon",
    sport: "Running",
    venue_name: "Regional Park, Pipliyapala",
    event_time: "06:00 AM - 09:00 AM",
    collect_runner_kit: true,
    categories: [
      { name: "5K Fun Run", price: 499, capacity: 120 },
      { name: "10K Timed Run", price: 799, capacity: 80 },
    ],
  },
  turf_cup: {
    title: "Indore Night 5v5 Turf Knockout Cup",
    category: "Competition",
    sport: "Football",
    venue_name: "Skyline Arena, Vijay Nagar",
    event_time: "06:00 PM - 11:00 PM",
    collect_runner_kit: false,
    categories: [
      { name: "Open 5v5 Squad", price: 2400, capacity: 16 },
      { name: "Corporate 5v5", price: 2800, capacity: 12 },
    ],
  },
  racket_open: {
    title: "Indore Pickleball & Padel Weekend Open",
    category: "Competition",
    sport: "Pickleball",
    venue_name: "Scheme 140 Courts",
    event_time: "04:00 PM - 09:30 PM",
    collect_runner_kit: false,
    categories: [
      { name: "Open Singles", price: 699, capacity: 24 },
      { name: "Mixed / Men's Doubles", price: 1199, capacity: 24 },
    ],
  },
};

function renderEventCategoryBuilder(containerId, rows) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const list = rows && rows.length ? rows : [{ name: "Standard Entry", price: 499, capacity: 80 }];
  el.innerHTML = list
    .map(
      (c, i) => `
      <div class="cat-builder-row">
        <input type="text" class="cb-name" placeholder="Category (e.g. 5K / Open Doubles)" value="${esc(c.name || "")}" required />
        <input type="number" class="cb-price" placeholder="₹ Fee" min="0" value="${esc(c.price ?? 499)}" required />
        <input type="number" class="cb-cap" placeholder="Spots" min="5" value="${esc(c.capacity ?? 60)}" required />
        <button type="button" class="icon-btn" style="width:32px;height:32px" ${list.length <= 1 ? "disabled" : ""} onclick="removeEventCategoryRow('${containerId}', ${i})" title="Remove">×</button>
      </div>`
    )
    .join("");
}

function readEventCategoryBuilder(containerId) {
  const el = document.getElementById(containerId);
  if (!el) return [];
  return Array.from(el.querySelectorAll(".cat-builder-row"))
    .map((row) => ({
      name: row.querySelector(".cb-name")?.value.trim() || "",
      price: parseInt(row.querySelector(".cb-price")?.value || "499", 10),
      capacity: parseInt(row.querySelector(".cb-cap")?.value || "60", 10),
    }))
    .filter((c) => c.name);
}

window.addEventCategoryRow = (formId = "add-event-form") => {
  const containerId = formId === "public-host-event-form" ? "modal-categories-builder" : "org-categories-builder";
  const cur = readEventCategoryBuilder(containerId);
  if (cur.length >= 6) {
    showToast("Maximum 6 categories per event.");
    return;
  }
  cur.push({ name: `Division ${cur.length + 1}`, price: 699, capacity: 40 });
  renderEventCategoryBuilder(containerId, cur);
};

window.removeEventCategoryRow = (containerId, idx) => {
  const cur = readEventCategoryBuilder(containerId);
  if (cur.length <= 1) return;
  cur.splice(idx, 1);
  renderEventCategoryBuilder(containerId, cur);
};

window.applyEventPreset = (presetKey, formId = "add-event-form") => {
  const p = EVENT_PRESETS[presetKey];
  const form = document.getElementById(formId);
  if (!p || !form) return;
  const setVal = (name, val) => {
    const inp = form.querySelector(`[name="${name}"]`);
    if (inp) inp.value = val;
  };
  setVal("title", p.title);
  setVal("category", p.category);
  setVal("sport", p.sport);
  setVal("venue_name", p.venue_name);
  setVal("event_time", p.event_time);
  const dt = form.querySelector('[name="event_date"]');
  if (dt && !dt.value) dt.value = todayIso(5);
  const kitChk = form.querySelector('[name="collect_runner_kit"]');
  if (kitChk) kitChk.checked = Boolean(p.collect_runner_kit);
  const containerId = formId === "public-host-event-form" ? "modal-categories-builder" : "org-categories-builder";
  renderEventCategoryBuilder(containerId, p.categories);
};

window.openHostEventModal = () => {
  showModal(`
    <div class="modal-content" style="padding-top:26px">
      <div class="section-kicker">EVENT ORGANIZER ONBOARDING</div>
      <h2 style="margin:0 0 6px">Host a Run, Marathon or Cup</h2>
      <p class="muted sm" style="margin:0 0 12px">Pick a template, add race distances or team divisions, accept instant UPI/Card registrations via Razorpay (90% weekly payout), and get your Organizer PIN.</p>
      <div class="org-preset-row">
        <button type="button" class="code-chip" onclick="applyEventPreset('marathon', 'public-host-event-form')">🏃 5K / 10K Run</button>
        <button type="button" class="code-chip" onclick="applyEventPreset('turf_cup', 'public-host-event-form')">⚽ Turf Cup</button>
        <button type="button" class="code-chip" onclick="applyEventPreset('racket_open', 'public-host-event-form')">🏓 Racket Open</button>
      </div>
      <form id="public-host-event-form" class="split-box" style="margin-top:10px" onsubmit="submitPublicHostEvent(event)">
        <div class="form-row">
          <label>Event Title <input type="text" name="title" placeholder="Indore Sunday 10K" required /></label>
          <label>Category
            <select name="category">
              <option value="Marathon">Marathon</option>
              <option value="Run Club">Run Club</option>
              <option value="Competition" selected>Competition</option>
            </select>
          </label>
        </div>
        <div class="form-row">
          <label>Sport
            <select name="sport">
              <option>Running</option>
              <option>Football</option>
              <option>Pickleball</option>
              <option>Padel</option>
              <option>Cricket</option>
            </select>
          </label>
          <label>City
            <select name="city">
              <option value="Indore">Indore (Live)</option>
              <option value="Bhopal">Bhopal (Onboarding)</option>
              <option value="Dewas">Dewas (Onboarding)</option>
            </select>
          </label>
        </div>
        <div class="form-row">
          <label>Location / Venue <input type="text" name="venue_name" placeholder="Regional Park / Scheme 140" required /></label>
          <label>Event Date <input type="date" name="event_date" value="${todayIso(7)}" required /></label>
        </div>
        <div class="form-row">
          <label>Timings <input type="text" name="event_time" value="06:00 AM - 09:00 AM" required /></label>
          <label>Payout UPI ID (Weekly Settlement) <input type="text" name="organizer_upi_id" placeholder="organizer@okaxis" /></label>
        </div>
        <div class="form-row">
          <label>Organizer Name <input type="text" name="organizer_name" value="${esc(state.user?.name || "")}" placeholder="Malwa Runners Club" required /></label>
          <label>Organizer Phone (For Login &amp; WA) <input type="tel" name="organizer_phone" value="${esc(state.user?.phone || "")}" placeholder="98260XXXXX" required /></label>
        </div>
        <div style="margin:8px 0">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px">
            <strong style="font-size:0.82rem">Entry Categories</strong>
            <button type="button" class="btn btn-outline" style="padding:4px 10px;font-size:0.75rem" onclick="addEventCategoryRow('public-host-event-form')">+ Add Category</button>
          </div>
          <div id="modal-categories-builder" class="cat-builder-list"></div>
        </div>
        <label style="flex-direction:row;align-items:center;gap:8px;margin-bottom:8px">
          <input type="checkbox" name="collect_runner_kit" /> Collect Runner T-Shirt Size &amp; Blood Group
        </label>
        <button type="submit" class="btn btn-coral">Submit Event &amp; Get Organizer PIN →</button>
      </form>
    </div>
  `);
  applyEventPreset("marathon", "public-host-event-form");
};

window.submitPublicHostEvent = async (e) => {
  e.preventDefault();
  const payload = Object.fromEntries(new FormData(e.target).entries());
  payload.collect_runner_kit = e.target.querySelector('[name="collect_runner_kit"]')?.checked || false;
  payload.permissions_confirmed = true;
  payload.categories = readEventCategoryBuilder("modal-categories-builder");
  try {
    const res = await api("/api/events", { method: "POST", body: JSON.stringify(payload) });
    if (res.approval_status === "approved") {
      closeModal();
      showToast("Event published live on PlayPass!");
      await loadAllData();
    } else {
      showModal(`
        <div class="modal-content" style="padding-top:26px">
          <div class="section-kicker">EVENT SUBMITTED FOR REVIEW</div>
          <h2 style="margin:0 0 8px">Submitted! Save Your Organizer PIN</h2>
          <p class="muted sm">Once approved by PlayPass Admin, sign in via <strong>Organizer Login</strong> using your mobile number and this 6-digit PIN:</p>
          <div class="policy-box" style="text-align:center;font-size:1.35rem;font-weight:800;letter-spacing:0.12em">${esc(res.organizer_pin || "Check Admin")}</div>
          <button type="button" class="btn btn-primary" style="margin-top:12px" onclick="closeModal(); loadAllData();">Done</button>
        </div>
      `);
    }
  } catch (err) {
    showToast(err.message);
  }
};

/* EVENT REGISTRATION, MARATHON & TOURNAMENT MODAL */
window.openEventModal = (eventId) => {
  const e = state.events.find((x) => x.id === eventId);
  if (!e) return;
  const cats = e.categories || [];
  const firstOpenCat = cats.find((c) => c.spots_left > 0) || cats[0] || null;
  const prof = getPlayerProfile();
  state.eventModal = {
    event: e,
    activeTab: "register", // "register" | "info"
    categoryId: firstOpenCat ? firstOpenCat.id : null,
    entryType: (e.details?.tournament_format?.entry_types || ["Solo"])[0],
    skillLevel: "Open",
    splitMode: "captain_pays",
    payMethod: isPilotMode() ? "Pay at Venue / Organizer Desk" : "GPay (UPI Intent)",
    tshirtSize: prof.tshirt_size || "M",
    confirmedBooking: null,
  };
  renderEventModal();
};

window.setEventTshirt = (sz) => {
  if (!state.eventModal) return;
  state.eventModal.tshirtSize = sz;
  renderEventModal();
};

window.autoSyncEventSig = (nameVal) => {
  const sigEl = document.getElementById("ev-waiver-sig");
  if (sigEl && (!sigEl.dataset.edited || !sigEl.value.trim())) {
    sigEl.value = nameVal;
  }
};

window.switchEventModalTab = (tab) => {
  state.eventModal.activeTab = tab;
  renderEventModal();
};

window.selectEventCategory = (catId) => {
  state.eventModal.categoryId = catId;
  renderEventModal();
};

window.setEventEntryType = (t) => {
  state.eventModal.entryType = t;
  renderEventModal();
};

window.setEventSplitMode = (mode) => {
  state.eventModal.splitMode = mode;
  renderEventModal();
};

window.setEventPayMethod = (pm) => {
  state.eventModal.payMethod = pm;
  renderEventModal();
};

function renderEventModal() {
  const em = state.eventModal;
  if (!em) return;
  const e = state.events.find((x) => x.id === em.event.id) || em.event;
  const d = e.details || {};
  const cats = e.categories || [];
  const activeCat = cats.find((c) => c.id === em.categoryId) || cats[0];
  const isTournament = e.category === "Competition";
  const unitPrice = activeCat ? activeCat.price : e.price;
  const spotsLeft = activeCat ? activeCat.spots_left : e.tickets_left;
  const nextBibEstimate = activeCat ? `${isTournament ? "TEAM-" : ""}${activeCat.bib_start + activeCat.sold}` : "Auto";

  const catsHtml = cats.length
    ? cats
        .map(
          (c) => `
          <button type="button" class="court-card ${c.id === activeCat?.id ? "active" : ""}" ${c.spots_left <= 0 ? "disabled" : `onclick="selectEventCategory(${c.id})"`}>
            <strong>${esc(c.name)} · ₹${c.price}</strong>
            <span>${c.spots_left > 0 ? `${c.spots_left} spots left` : "Sold Out"} · ${esc(c.age_rule)}</span>
          </button>`
        )
        .join("")
    : "";

  const pilot = isPilotMode();
  const payMethods = pilot
    ? ["Pay at Venue / Organizer Desk", "Direct UPI to Organizer (₹0 Fee)"]
    : ["GPay (UPI Intent)", "PhonePe (UPI)", "Paytm (UPI)", "Card / Netbanking"];
  if (!payMethods.includes(em.payMethod)) em.payMethod = payMethods[0];
  const isEvPayAtVenue = em.payMethod.includes("Pay at Venue");
  const isEvDirectUpi = em.payMethod.includes("Direct UPI");
  const organizerUpi = e.organizer_upi_id || d.organizer_upi_id || (d.organizer_phone ? `${String(d.organizer_phone).replace(/\D/g, "").slice(-10)}@upi` : "");
  const convFee = getConvenienceFee();
  const rosterCount = em.entryType === "Squad" ? 7 : em.entryType === "Doubles" ? 2 : 1;
  const payNowSlot = isEvPayAtVenue
    ? 0
    : isTournament && em.splitMode === "split_per_player" && rosterCount > 1
    ? Math.round((unitPrice / rosterCount) / 10) * 10
    : unitPrice;
  const totalPayNow = payNowSlot + (isEvPayAtVenue ? 0 : convFee);
  const needsRunnerKit = d.collect_runner_kit !== undefined ? Boolean(d.collect_runner_kit) : e.category === "Marathon";

  if (em.confirmedBooking) {
    const b = em.confirmedBooking;
    const orgWaHref = b.organizer_phone || d.organizer_phone ? buildOwnerWhatsAppUrl({ ...b, owner_name: d.organizer_name, organizer_phone: b.organizer_phone || d.organizer_phone }) : "";
    const upiHref = organizerUpi ? buildUpiDeepLink({ upiId: organizerUpi, payeeName: d.organizer_name || e.title, amount: b.total_amount || b.amount_due_at_venue || unitPrice, note: `PlayPass ${b.booking_code}` }) : "";
    showModal(`
      <div class="modal-content" style="padding-top:26px">
        <div class="confirm-screen">
          <div class="confirm-header-row">
            <span class="confirm-check-circle" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4L19 7"/></svg>
            </span>
            <div class="confirm-badge">ENTRY CONFIRMED · ${esc(b.bib_number || b.booking_code)}</div>
          </div>
          <h2 style="margin:6px 0 4px">${esc(e.title)}</h2>
          <p class="muted sm" style="margin:0 0 14px">${esc(b.category_name || (activeCat ? activeCat.name : "Entry"))} · ${esc(formatHumanDate(e.event_date))} · ${esc(e.event_time)}</p>
          <div class="confirm-qr-row">
            <div class="qr-box">${renderQrSvg(b.booking_code, 108)}</div>
            <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:8px">
              <div><strong>Pass Code:</strong> <code>${esc(b.booking_code)}</code> · <strong>Bib / Entry ID:</strong> <code>${esc(b.bib_number || nextBibEstimate)}</code></div>
              <div class="muted sm">${b.amount_due_at_venue > 0 ? `Pay ₹${b.amount_due_at_venue} at Organizer Desk` : `₹${b.total_amount} · ${esc(b.payment_method)}`}</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                ${orgWaHref ? `<a class="btn btn-primary" href="${orgWaHref}" target="_blank" rel="noopener">💬 Message Organizer on WA</a>` : ""}
                ${upiHref && isEvDirectUpi ? `<a class="btn btn-outline" href="${upiHref}">📲 Open UPI App</a>` : ""}
                <button type="button" class="btn btn-outline" onclick="downloadIcsPass(${b.id})">📅 Add to Calendar</button>
                <button type="button" class="btn btn-dark" onclick="closeModal(); switchView('passes');">View in My Bookings →</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `);
    return;
  }

  const participantFormHtml = isTournament
    ? `
      <div class="booking-options-grid">
        <div class="opt-card">
          <span class="opt-label">Entry Type</span>
          <div class="segmented-group segmented-group-3" style="min-height:42px">
            ${(d.tournament_format?.entry_types || ["Solo", "Doubles", "Squad"])
              .map((et) => `<button type="button" class="seg-btn ${em.entryType === et ? "active" : ""}" onclick="setEventEntryType('${et}')">${et}</button>`)
              .join("")}
          </div>
        </div>
        <div class="opt-card">
          <span class="opt-label">Skill Division</span>
          <select id="ev-skill">
            <option>Beginner</option>
            <option>Intermediate</option>
            <option selected>Open</option>
          </select>
        </div>
      </div>
      <div class="form-row">
        <label>Captain / Player Name <input type="text" id="ev-name" value="${esc(state.user?.name || "")}" placeholder="Full name" oninput="autoSyncEventSig(this.value)" required /></label>
        <label>Mobile (WhatsApp Entry Pass) <input type="tel" id="ev-phone" value="${esc(state.user?.phone || "")}" placeholder="98260XXXXX" required /></label>
      </div>
      ${
        em.entryType !== "Solo"
          ? `
        <div class="form-row" style="margin-top:8px">
          <label>Team / Pair Name <input type="text" id="ev-team" placeholder="Indore Strikers" /></label>
          <label>Roster Size <input type="number" id="ev-roster-count" min="2" max="12" value="${rosterCount}" /></label>
        </div>
        <label style="margin-top:8px">Teammates (Optional) <input type="text" id="ev-roster-names" placeholder="Player 1, Player 2..." /></label>
        <div class="opt-card" style="margin-top:8px">
          <span class="opt-label">Entry Fee Split Option</span>
          <div class="payment-tabs" style="margin:0">
            <button type="button" class="pay-tab ${em.splitMode === "captain_pays" ? "active" : ""}" onclick="setEventSplitMode('captain_pays')">Captain Pays Full (₹${unitPrice})</button>
            <button type="button" class="pay-tab ${em.splitMode === "split_per_player" ? "active" : ""}" onclick="setEventSplitMode('split_per_player')">Pay Share Now (₹${Math.round((unitPrice / rosterCount) / 10) * 10})</button>
          </div>
        </div>`
          : ""
      }
    `
    : needsRunnerKit
    ? `
      <div class="form-row">
        <label>Runner Full Name <input type="text" id="ev-name" value="${esc(state.user?.name || "")}" placeholder="Name on Race Bib" oninput="autoSyncEventSig(this.value)" required /></label>
        <label>Mobile (WhatsApp Bib &amp; QR) <input type="tel" id="ev-phone" value="${esc(state.user?.phone || "")}" placeholder="98260XXXXX" required /></label>
      </div>
      <div style="margin-top:8px">
        <span class="opt-label">T-Shirt Size</span>
        <div class="tshirt-pill-row">
          ${["XS", "S", "M", "L", "XL", "XXL"].map((sz) => `<button type="button" class="fchip ${em.tshirtSize === sz ? "active" : ""}" onclick="setEventTshirt('${sz}')">${sz}</button>`).join("")}
        </div>
      </div>
      <div class="booking-options-grid" style="margin-top:8px">
        <label>Emergency Contact <input type="tel" id="ev-emergency" value="${esc(getPlayerProfile().emergency_contact || "")}" placeholder="Family mobile" /></label>
        <label>Age <input type="number" id="ev-age" min="8" max="85" value="25" /></label>
        <label>Gender
          <select id="ev-gender">
            <option>Male</option>
            <option>Female</option>
            <option>Other</option>
          </select>
        </label>
        <label>Blood Group
          <select id="ev-blood">
            ${["O+", "A+", "B+", "AB+", "O-", "A-", "B-", "AB-"].map((bg) => `<option ${getPlayerProfile().blood_group === bg ? "selected" : ""}>${bg}</option>`).join("")}
          </select>
        </label>
      </div>
      ${
        d.bib_collection
          ? `<div class="rain-policy-box" style="margin-top:8px;margin-bottom:0">
              <strong>🏷️ Bib #${esc(nextBibEstimate)} · Kit Pickup:</strong> ${esc(d.bib_collection.date)} (${esc(d.bib_collection.time)}) at ${esc(d.bib_collection.location)}.
            </div>`
          : ""
      }
    `
    : `
      <div class="form-row">
        <label>Participant Name <input type="text" id="ev-name" value="${esc(state.user?.name || "")}" placeholder="Full name" oninput="autoSyncEventSig(this.value)" required /></label>
        <label>Mobile (WhatsApp Entry Pass) <input type="tel" id="ev-phone" value="${esc(state.user?.phone || "")}" placeholder="98260XXXXX" required /></label>
      </div>
      <div class="muted sm" style="margin-top:6px">Instant 2-step pass — no lengthy kit forms required for this community event.</div>
    `;

  const registerTabHtml = `
    ${catsHtml ? `<div class="section-label" style="margin-top:4px">1. Choose Category / Distance</div><div class="court-tabs">${catsHtml}</div>` : ""}

    <div class="split-box">
      <div class="section-label" style="margin-top:0">2. Participant Details</div>
      ${participantFormHtml}

      <div class="policy-box" style="margin-top:10px">
        <label class="split-toggle" style="margin-bottom:6px">
          <input type="checkbox" id="ev-waiver-chk" checked />
          <span>Health &amp; Safety Waiver: I confirm I am fit to participate and agree to organizer rules.</span>
        </label>
        <label>E-Signature (Auto-filled from name)
          <input type="text" id="ev-waiver-sig" value="${esc(state.user?.name || "")}" oninput="this.dataset.edited='1'" placeholder="Full name" required />
        </label>
      </div>

      <div class="section-label">3. Payment (${pilot ? "₹0 Direct UPI / Desk Pilot" : "UPI / Card"})</div>
      <div class="payment-tabs">
        ${payMethods.map((pm) => `<button type="button" class="pay-tab ${em.payMethod === pm ? "active" : ""}" onclick="setEventPayMethod('${esc(pm)}')">${esc(pm)}</button>`).join("")}
      </div>
      ${
        isEvDirectUpi && organizerUpi
          ? `<div class="split-box" style="margin:6px 0;background:var(--surface)">
               <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
                 <span>Organizer UPI: <code>${esc(organizerUpi)}</code></span>
                 <button type="button" class="btn btn-outline" style="padding:4px 10px;font-size:0.75rem" onclick="copyUpiId('${esc(organizerUpi)}')">Copy UPI</button>
               </div>
               <label style="margin-top:6px">UTR Ref (Optional) <input type="text" id="ev-utr-ref" placeholder="Last 6 digits after UPI pay" /></label>
             </div>`
          : ""
      }
      <div class="muted sm" style="margin-top:6px">${esc(d.refund_policy || "100% refund up to 48 hrs before event.")}</div>
    </div>

    <div class="checkout-summary">
      <div>
        <span class="sm muted">${esc(activeCat ? activeCat.name : e.title)} · ID ${esc(nextBibEstimate)}</span>
        <div style="font-size:1.35rem;font-weight:700">${isEvPayAtVenue ? `Pay ₹${unitPrice} at Desk` : `Pay Now ₹${totalPayNow}`}</div>
      </div>
      <button type="button" class="btn btn-coral" ${spotsLeft <= 0 ? "disabled" : ""} onclick="submitEventBooking(${e.id}, ${totalPayNow})">${spotsLeft <= 0 ? "Sold Out" : isEvPayAtVenue ? "Lock Spot (₹0 Now) →" : `Confirm Entry (₹${totalPayNow}) →`}</button>
    </div>
  `;

  const kitTiles = (d.kit_contents || [])
    .map((k) => `<div class="facility-tile"><div class="fac-icon-badge">🎁</div><div><strong>${esc(k)}</strong><span>Included</span></div></div>`)
    .join("");
  const prizesHtml = (d.prizes || []).map((p) => `<span class="mini-chip">🏆 ${esc(p)}</span>`).join("");
  const fixturesHtml = (d.fixtures || []).length
    ? d.fixtures
        .map(
          (f) => `<div class="stack-row"><div><strong>${esc(f.round)}</strong> · ${esc(f.match)}<div class="muted sm">${esc(f.court)} · ${esc(f.time)}</div></div><span class="mini-chip">${esc(f.score)}</span></div>`
        )
        .join("")
    : "";

  const infoTabHtml = `
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
      ${d.organizer_verified ? `<span class="best-for-tag">✓ Verified Organizer: ${esc(d.organizer_name)}</span>` : ""}
      ${d.permissions_confirmed ? `<span class="best-for-tag">✓ Police &amp; Municipal Permissions Confirmed</span>` : ""}
      ${d.medical_insurance ? `<span class="mini-chip">🚑 ${esc(d.medical_insurance)}</span>` : ""}
    </div>

    <p class="sm muted" style="margin:0 0 12px">${esc(e.description)}</p>

    <div class="detail-specs-grid">
      <div class="detail-spec-box"><span>Timings</span><strong>Report ${esc(d.reporting_time || "30m prior")} · ${esc(e.event_time)}</strong></div>
      <div class="detail-spec-box"><span>Registration Closes</span><strong>${esc(formatHumanDate(d.registration_closes || e.event_date))}</strong></div>
      <div class="detail-spec-box"><span>Eligibility</span><strong>${esc(d.eligibility || "Open to all")}</strong></div>
      <div class="detail-spec-box"><span>Parking</span><strong>${esc(d.parking_info || "On-site parking")}</strong></div>
    </div>

    <div class="location-map-card">
      <div>
        <strong style="font-size:0.88rem">📍 ${esc(d.start_finish || e.venue_name)}</strong>
        <div class="muted sm">${esc(d.hydration_medical || "Hydration & medical points available")}</div>
      </div>
      <a class="btn btn-outline" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.venue_name + ', ' + e.city)}" target="_blank" rel="noopener">Route / Map ↗</a>
    </div>

    <div class="section-label">What Participants Get (Kit &amp; Prizes)</div>
    <div class="facility-tiles-grid">${kitTiles}</div>
    ${prizesHtml ? `<div class="chip-row" style="margin-bottom:12px">${prizesHtml}</div>` : ""}

    ${
      isTournament && d.tournament_format
        ? `<div class="section-label">Format, Rules &amp; Live Fixtures</div>
           <div class="detail-specs-grid">
             <div class="detail-spec-box"><span>Format</span><strong>${esc(d.tournament_format.format)}</strong></div>
             <div class="detail-spec-box"><span>Match Duration</span><strong>${esc(d.tournament_format.match_duration)}</strong></div>
             <div class="detail-spec-box"><span>Officials</span><strong>${esc(d.tournament_format.referees)}</strong></div>
             <div class="detail-spec-box"><span>Ball Standard</span><strong>${esc(d.tournament_format.ball_standard)}</strong></div>
           </div>
           <div class="stack-list" style="margin-bottom:12px">${fixturesHtml}</div>
           <div class="rain-policy-box"><strong>🏆 Results:</strong> ${esc(d.published_results || "Scores posted live.")}</div>`
        : ""
    }

    <div class="rain-policy-box">
      <strong>⏱️ Cut-off:</strong> ${esc(d.cutoff_times || "Standard schedule")} · <strong>☔ Rain:</strong> ${esc(d.rain_policy || "Rescheduled in severe weather")} · <strong>💳 Payouts:</strong> ${esc(d.settlement_policy || "Post-event settlement")}
    </div>

    <div class="owner-chat-card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
        <div>
          <strong style="font-size:0.85rem">Organizer: ${esc(d.organizer_name || "Event Host")}</strong>
          <div class="muted sm">Sponsors: ${esc((d.sponsors || ["PlayPass"]).join(" · "))} · Past: ${esc((d.past_events || []).join(", "))}</div>
        </div>
        <a class="btn btn-outline" href="tel:${esc(d.organizer_phone || "9826055101")}">📞 Call Organizer</a>
      </div>
    </div>
  `;

  showModal(`
    <div class="modal-hero modal-hero-compact">
      <img src="${esc(e.image_url)}" alt="${esc(e.title)}" />
      <div class="modal-hero-scrim">
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <span class="tag tag-coral">${esc(e.category)} · ${esc(e.sport)}</span>
          <span class="tag tag-emerald">${e.tickets_left} spots left</span>
        </div>
        <div class="modal-title-row" style="margin-top:6px">
          <div class="modal-sport-emblem">${SPORT_ICONS[e.sport] || "🏆"}</div>
          <div>
            <h2>${esc(e.title)}</h2>
            <div class="modal-sub-light">📍 ${esc(e.venue_name)}, ${esc(e.city)} · ${esc(formatHumanDate(e.event_date))}</div>
          </div>
        </div>
      </div>
    </div>
    <div class="modal-content">
      <div class="modal-tabs">
        <button type="button" class="modal-tab-btn ${em.activeTab === "register" ? "active" : ""}" onclick="switchEventModalTab('register')">⚡ Register &amp; Pay</button>
        <button type="button" class="modal-tab-btn ${em.activeTab === "info" ? "active" : ""}" onclick="switchEventModalTab('info')">📋 Info, Kit, Route &amp; Fixtures</button>
      </div>
      ${em.activeTab === "register" ? registerTabHtml : infoTabHtml}
    </div>
  `);
}

window.submitEventBooking = async (eventId, expectedPayNow = 0) => {
  const em = state.eventModal;
  const e = state.events.find((x) => x.id === eventId) || em.event;
  const name = document.getElementById("ev-name")?.value.trim();
  const phone = document.getElementById("ev-phone")?.value.trim() || "";
  const waiverChk = document.getElementById("ev-waiver-chk")?.checked;
  const waiverSig = document.getElementById("ev-waiver-sig")?.value.trim();

  if (!name) {
    showToast("Please enter participant / captain name.");
    return;
  }
  if (!waiverChk || !waiverSig) {
    showToast("Please accept the health declaration & type your e-signature.");
    return;
  }

  try {
    localStorage.setItem("playpass_last_pay", em.payMethod);
  } catch (err) {}

  const payload = {
    kind: "event",
    event_id: eventId,
    category_id: em.categoryId,
    spots_booked: 1,
    customer_name: name,
    customer_phone: phone,
    email: "",
    user_id: state.user?.id || null,
    payment_method: em.payMethod,
    utr_ref: document.getElementById("ev-utr-ref")?.value.trim() || "",
    waiver_accepted: true,
    waiver_signature: waiverSig || name,
    entry_type: em.entryType,
    skill_level: document.getElementById("ev-skill")?.value || "Open",
    team_name: document.getElementById("ev-team")?.value.trim() || "",
    roster_count: parseInt(document.getElementById("ev-roster-count")?.value || "1", 10),
    roster_members: document.getElementById("ev-roster-names")?.value.trim() || "",
    split_mode: em.splitMode,
    age: parseInt(document.getElementById("ev-age")?.value || "25", 10),
    gender: document.getElementById("ev-gender")?.value || "Prefer not to say",
    emergency_contact: document.getElementById("ev-emergency")?.value.trim() || phone,
    blood_group: document.getElementById("ev-blood")?.value || "O+",
    tshirt_size: em.tshirtSize || "M",
  };

  try {
    const res = isPilotMode()
      ? await api("/api/bookings", { method: "POST", body: JSON.stringify(payload) })
      : await runPaymentCheckout({
          amountInr: expectedPayNow || e.price + getConvenienceFee(),
          title: e.title,
          customerName: name,
          customerPhone: phone,
          bookingPayload: payload,
        });
    rememberGuestBookingCode(res.booking.booking_code, res.booking.guest_token);
    em.confirmedBooking = res.booking;
    await loadAllData();
    showToast(`Entry confirmed (${res.booking.bib_number || res.booking.booking_code})!`);
    renderEventModal();
  } catch (err) {
    showToast(err.message);
  }
};

/* MY BOOKINGS + REVIEWS + DISPUTES */
function renderPasses() {
  const list = document.getElementById("passes-list");
  const empty = document.getElementById("passes-empty");
  const visibleBookings = getVisibleMyBookings();
  const isHi = state.lang === "hi";
  document.getElementById("my-bookings-subtitle").textContent = state.user
    ? isHi
      ? `${state.user.name} (${state.user.phone}) के लिए ${visibleBookings.length} बुकिंग दिख रही हैं।`
      : `Showing ${visibleBookings.length} booking${visibleBookings.length === 1 ? "" : "s"} for ${state.user.name} (${state.user.phone}).`
    : visibleBookings.length
    ? isHi
      ? `इस डिवाइस पर ${visibleBookings.length} बुकिंग दिख रही हैं। सिंक करने के लिए साइन इन करें।`
      : `Showing ${visibleBookings.length} booking${visibleBookings.length === 1 ? "" : "s"} from this device. Sign in to sync across devices.`
    : t("my_bookings_empty_line");

  if (!visibleBookings.length) {
    list.innerHTML = "";
    empty.classList.remove("hidden");
    return;
  }
  empty.classList.add("hidden");

  list.innerHTML = visibleBookings
    .map((b) => {
      const title = b.kind === "event" ? b.event_title : b.venue_name;
      const sub = b.kind === "event" ? `${b.event_venue}, ${b.event_city}` : `${b.court_name || ""} · ${b.venue_area || ""}, ${b.venue_city || ""}`;
      const reviewSection =
        b.kind === "venue" && b.status === "checked_in"
          ? b.user_rating
            ? `<span class="mini-chip">★ ${esc(t("rated_word"))} ${b.user_rating}/5</span>`
            : `<button class="btn btn-primary" onclick="openReviewModal(${b.id}, '${esc(title)}')">${esc(t("rate_venue"))}</button>`
          : "";

      const statusText =
        b.status === "pending_owner"
          ? t("status_awaiting_owner")
          : b.status === "confirmed"
          ? t("status_confirmed")
          : b.status === "checked_in"
          ? t("status_checked_in")
          : b.status === "cancelled"
          ? t("status_cancelled")
          : b.status.replace("_", " ");
      const ownerWaLink = (b.owner_phone || b.organizer_phone) ? buildOwnerWhatsAppUrl(b) : "";
      const paidSummary = b.total_amount > 0
        ? `${esc(t("paid_word"))} <strong>₹${b.total_amount}</strong>${b.amount_due_at_venue > 0 ? ` · ${esc(t("due_at_venue"))}: <strong>₹${b.amount_due_at_venue}</strong>` : ""}`
        : `${esc(t("pay_at_venue"))}: <strong>₹${b.amount_due_at_venue || b.slot_amount}</strong>`;

      return `
        <article class="pass-card">
          <div class="pass-top">
            <div>
              <div class="pass-code">${esc(b.booking_code)} · ${esc(b.booking_source.toUpperCase())}</div>
              <div style="font-weight:700;margin-top:3px">${esc(title)}</div>
              <div class="pass-pay-ref">${esc(b.payment_method)} · Ref: ${esc(b.payment_ref)}</div>
            </div>
            <span class="pass-status status-${esc(b.status)}">${esc(statusText)}</span>
          </div>
          <div class="pass-body">
            <div class="qr-box">${renderQrSvg(b.booking_code, 100)}</div>
            <div class="pass-details">
              <p><strong>${esc(b.customer_name)}</strong>${b.bib_number ? ` · <span class="mini-chip">${esc(t("bib_id_word"))}: ${esc(b.bib_number)}</span>` : ""}</p>
              <p>${esc(sub)}${b.category_name ? ` · ${esc(b.category_name)}` : ""}${b.tshirt_size && b.kind === "event" ? ` · Tee: ${esc(b.tshirt_size)}` : ""}</p>
              ${b.team_name ? `<p>${esc(t("team_word"))}: <strong>${esc(b.team_name)}</strong> (${esc(b.reg_approval || "approved")})</p>` : ""}
              <p>📅 <strong>${esc(formatHumanDate(b.booking_date))}</strong> · ⏰ <strong>${esc(b.slot_time)}</strong>${b.kind === "venue" ? ` (${b.duration_mins || 60} ${esc(t("min_word"))} · ${b.players_count || 10} ${esc(t("players_word"))})` : ""}</p>
              <p>${paidSummary}${b.refund_amount > 0 ? ` · ${esc(t("refund_word"))} ₹${b.refund_amount} (${esc(b.refund_status)})` : ""}</p>
              ${b.dispute_status !== "none" ? `<p><span class="pass-status status-${esc(b.dispute_status)}">${esc(t("dispute_word"))}: ${esc(b.dispute_status)}</span></p>` : ""}
            </div>
          </div>
          <div class="pass-actions">
            <div style="display:flex;gap:7px;flex-wrap:wrap">
              ${b.status === "pending_owner" && ownerWaLink ? `<a class="btn btn-primary" href="${ownerWaLink}" target="_blank" rel="noopener">${esc(t("send_to_owner"))}</a>` : ""}
              ${b.kind === "venue" ? `<button class="btn ${b.status === "pending_owner" ? "btn-outline" : "btn-primary"}" onclick="rebookNextWeek(${b.id})">${esc(t("rebook_next_week"))}</button>` : ""}
              ${b.kind === "venue" ? `<button class="btn btn-outline" onclick="openSplitModal(${b.id})">${esc(t("split_btn"))}</button>` : ""}
              <button class="btn btn-outline" onclick="shareBookingWhatsApp(${b.id})">${esc(t("team_share"))}</button>
              <button class="btn btn-outline" onclick="openReceiptModal(${b.id})">${esc(t("receipt_btn"))}</button>
              ${reviewSection}
              ${b.dispute_status === "none" ? `<button class="btn btn-outline" onclick="openDisputeModal(${b.id})">${esc(t("support_btn"))}</button>` : ""}
            </div>
            ${
              b.status === "confirmed" || b.status === "pending_owner"
                ? `<button class="btn btn-danger-outline" onclick="cancelPass(${b.id})">${esc(t("cancel_btn"))}</button>`
                : `<span class="sm muted">${esc(b.status === "checked_in" ? t("completed_word") : t("cancelled_word"))}</span>`
            }
          </div>
        </article>
      `;
    })
    .join("");
}

window.cancelPass = async (bookingId) => {
  try {
    const res = await api(`/api/bookings/${bookingId}/cancel`, { method: "POST", body: "{}" });
    const refMsg = res.booking.refund_amount > 0 ? ` Refund of ₹${res.booking.refund_amount} initiated.` : "";
    showToast(`Booking cancelled and slot reopened.${refMsg}`);
    await loadAllData();
  } catch (err) {
    showToast(err.message);
  }
};

window.openReviewModal = (bookingId, venueName) => {
  showModal(`
    <div class="modal-content" style="padding-top:26px">
      <div class="section-kicker">COMPLETED BOOKING REVIEW</div>
      <h2 style="margin:0 0 8px">Rate ${esc(venueName)}</h2>
      <div class="split-box">
        <label>Rating (1 to 5 Stars)
          <select id="rev-rating">
            <option value="5">★★★★★ (5 - Excellent Turf &amp; Lights)</option>
            <option value="4">★★★★☆ (4 - Good Experience)</option>
            <option value="3">★★★☆☆ (3 - Average)</option>
            <option value="2">★★☆☆☆ (2 - Below Average)</option>
            <option value="1">★☆☆☆☆ (1 - Poor)</option>
          </select>
        </label>
        <label style="margin-top:10px">Your Review
          <input type="text" id="rev-comment" placeholder="How was the grass quality, lighting, and check-in?" required />
        </label>
      </div>
      <button type="button" class="btn btn-primary" onclick="submitReview(${bookingId})">Submit Rating</button>
    </div>
  `);
};

window.submitReview = async (bookingId) => {
  const rating = parseInt(document.getElementById("rev-rating").value, 10);
  const comment = document.getElementById("rev-comment").value.trim();
  try {
    await api(`/api/bookings/${bookingId}/review`, { method: "POST", body: JSON.stringify({ rating, comment }) });
    closeModal();
    showToast("Thank you! Your rating is now live on the venue page.");
    await loadAllData();
  } catch (err) {
    showToast(err.message);
  }
};

window.openDisputeModal = (bookingId) => {
  showModal(`
    <div class="modal-content" style="padding-top:26px">
      <div class="section-kicker">SUPPORT &amp; DISPUTES</div>
      <h2 style="margin:0 0 8px">Report Booking Issue</h2>
      <div class="split-box">
        <label>Describe the issue
          <input type="text" id="disp-note" placeholder="e.g., Floodlights were off / Slot was occupied / Refund delay" required />
        </label>
      </div>
      <button type="button" class="btn btn-coral" onclick="submitDispute(${bookingId})">Send to Admin Support</button>
    </div>
  `);
};

window.submitDispute = async (bookingId) => {
  const note = document.getElementById("disp-note").value.trim();
  try {
    await api(`/api/bookings/${bookingId}/dispute`, { method: "POST", body: JSON.stringify({ note }) });
    closeModal();
    showToast("Dispute flagged for Admin review.");
    await loadAllData();
  } catch (err) {
    showToast(err.message);
  }
};

/* OWNER DASHBOARD */
window.switchOwnerTab = (tabKey = "overview") => {
  state.ownerTab = tabKey;
  document.querySelectorAll("#owner-sidebar [data-owner-tab]").forEach((b) => {
    b.classList.toggle("active", b.dataset.ownerTab === tabKey);
  });
  document.querySelectorAll("#view-owner .owner-tab-pane").forEach((pane) => {
    pane.classList.toggle("active", pane.dataset.ownerPane === tabKey);
  });
  if (tabKey === "availability") renderOwnerDayBoard().catch(() => {});
  if (tabKey === "bookings") window.renderOwnerBookingsManage();
};

window.renderOwnerBookingsManage = () => {
  const host = document.getElementById("owner-manage-bookings-list");
  if (!host || !state.owner) return;
  const f = document.getElementById("owner-bookings-status-filter")?.value || "all";
  const rows = (state.owner.bookings || []).filter((b) => f === "all" || b.status === f);
  host.innerHTML = rows.length
    ? rows
        .map((b) => {
          const isPending = b.status === "pending_owner";
          const wa = buildPlayerPassWhatsAppUrl(b);
          return `
            <div class="stack-row">
              <div>
                <strong>${esc(b.booking_code)} · ${esc(b.customer_name)}</strong>
                <span class="mini-chip">${esc(b.booking_source.toUpperCase())}</span>
                <span class="pass-status status-${esc(b.status)}">${esc(isPending ? "Pending Confirm" : b.status.replace("_", " "))}</span>
                <div class="muted sm">${esc(b.venue_name)} (${esc(b.court_name || "")}) · ${esc(formatHumanDate(b.booking_date))} ${esc(b.slot_time)} · ₹${b.slot_amount} (${esc(b.payment_method)})</div>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap">
                ${isPending ? `<button type="button" class="btn btn-primary" onclick="ownerConfirmBooking(${b.id}, 'confirm')">✓ Confirm</button>` : ""}
                ${isPending ? `<button type="button" class="btn btn-danger-outline" onclick="ownerConfirmBooking(${b.id}, 'reject')">✕ Reject</button>` : ""}
                ${b.status === "confirmed" ? `<button type="button" class="btn btn-outline" onclick="quickOwnerCheckin('${esc(b.booking_code)}')">✓ Check In</button>` : ""}
                ${wa ? `<a class="btn btn-outline" href="${wa}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ""}
              </div>
            </div>`;
        })
        .join("")
    : `<div class="muted sm">No bookings match this filter.</div>`;
};

async function loadOwnerOverview() {
  if (!canAccessOwner()) return;
  const qs = state.ownerVenueFilter ? `?venue_id=${state.ownerVenueFilter}` : "";
  const ov = await api(`/api/owner/overview${qs}`);
  state.owner = ov;

  const venueFilterEl = document.getElementById("owner-venue-filter");
  venueFilterEl.innerHTML = `<option value="">All My Venues</option>` +
    ov.venues.map((v) => `<option value="${v.id}" ${String(v.id) === String(state.ownerVenueFilter) ? "selected" : ""}>${esc(v.name)} (${esc(v.city)}) [${esc(v.approval_status)}]</option>`).join("");

  const k = ov.kpis;
  document.getElementById("owner-kpis").innerHTML = `
    <div class="kpi-card"><span>Today's Earnings</span><strong>₹${(k.today_gross || 0).toLocaleString("en-IN")}</strong></div>
    <div class="kpi-card"><span>Next 7 Days Booked</span><strong>₹${(k.week_gross || 0).toLocaleString("en-IN")}</strong></div>
    <div class="kpi-card"><span>Online + Reserved (${k.online_count + k.walkin_count})</span><strong>₹${(k.online_gross + k.walkin_gross).toLocaleString("en-IN")}</strong></div>
    <div class="kpi-card"><span>Pending Payout</span><strong>₹${(k.pending_settlement || 0).toLocaleString("en-IN")}</strong></div>
    <div class="kpi-card"><span>Commission (10%)</span><strong>₹${k.commission_total.toLocaleString("en-IN")}</strong></div>
  `;

  const courtsOpts = ov.courts.map((c) => `<option value="${c.id}">${esc(c.venue_name)} — ${esc(c.name)}</option>`).join("");
  document.getElementById("walkin-court-id").innerHTML = courtsOpts;
  document.getElementById("block-court-id").innerHTML = courtsOpts;

  const boardCourtSel = document.getElementById("owner-board-court");
  const boardDateEl = document.getElementById("owner-board-date");
  if (boardCourtSel && boardDateEl) {
    if (!state.ownerBoardCourtId && ov.courts.length) state.ownerBoardCourtId = ov.courts[0].id;
    if (!state.ownerBoardDate) state.ownerBoardDate = todayIso(0);
    boardCourtSel.innerHTML = courtsOpts;
    boardCourtSel.value = String(state.ownerBoardCourtId);
    boardDateEl.value = state.ownerBoardDate;
    renderOwnerDayBoard().catch(() => {});
  }

  document.getElementById("walkin-slot").innerHTML = TIME_SLOTS.map((t) => `<option value="${t}">${t}</option>`).join("");
  document.getElementById("block-time").innerHTML = `<option value="ALL_DAY">ALL DAY (Block Full Date)</option>` + TIME_SLOTS.map((t) => `<option value="${t}">${t}</option>`).join("");
  if (!document.getElementById("walkin-date").value) document.getElementById("walkin-date").value = todayIso(0);
  if (!document.getElementById("block-date").value) document.getElementById("block-date").value = todayIso(0);

  const pricingSel = document.getElementById("pricing-venue-id");
  const venueOpts = ov.venues.map((v) => `<option value="${v.id}">${esc(v.name)} (${esc(v.city)})</option>`).join("");
  if (pricingSel) pricingSel.innerHTML = venueOpts;
  const settingsSel = document.getElementById("settings-venue-id");
  if (settingsSel) settingsSel.innerHTML = venueOpts;
  syncPricingInputs();

  const ovSumEl = document.getElementById("owner-overview-summary");
  if (ovSumEl) {
    const todayStrOv = todayIso(0);
    const todayCount = ov.bookings.filter((b) => b.booking_date === todayStrOv && b.status !== "cancelled").length;
    const pendingConfirmCount = ov.bookings.filter((b) => b.status === "pending_owner").length;
    ovSumEl.innerHTML = `
      <div class="stack-row"><div><strong>Active Venues &amp; Courts</strong><div class="muted sm">${ov.venues.length} venue(s) · ${ov.courts.length} pitch(es) / court(s)</div></div><button type="button" class="btn btn-outline" onclick="switchOwnerTab('venues')">Manage →</button></div>
      <div class="stack-row"><div><strong>Today's Scheduled Sessions</strong><div class="muted sm">${todayCount} booking(s) scheduled today</div></div><button type="button" class="btn btn-outline" onclick="switchOwnerTab('checkin')">Check-In Desk →</button></div>
      <div class="stack-row"><div><strong>Pending Owner Confirmations</strong><div class="muted sm">${pendingConfirmCount} booking(s) awaiting confirmation</div></div><button type="button" class="btn btn-outline" onclick="switchOwnerTab('bookings')">Review →</button></div>
    `;
  }

  const venuesGridEl = document.getElementById("owner-venues-grid");
  if (venuesGridEl) {
    venuesGridEl.innerHTML = ov.venues.length
      ? ov.venues
          .map((v) => {
            const vCourts = ov.courts.filter((c) => c.venue_id === v.id);
            return `
              <div class="stack-row">
                <div>
                  <strong>${esc(v.name)}</strong> <span class="mini-chip">${esc(v.sport)} · ${esc(v.city)}</span>
                  <span class="pass-status status-${esc(v.approval_status)}">${esc(v.approval_status)}</span>
                  <div class="muted sm">${esc(v.area)} · Off-Peak ₹${v.price_per_hour}/hr · Peak ₹${v.peak_price_per_hour}/hr · ${vCourts.length} court(s): ${esc(vCourts.map((c) => c.name).join(", ") || "Main Pitch")}</div>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap">
                  <button type="button" class="btn btn-outline" onclick="switchOwnerTab('pricing')">Edit Pricing</button>
                  <button type="button" class="btn btn-outline" onclick="switchOwnerTab('availability')">Slot Board</button>
                </div>
              </div>`;
          })
          .join("")
      : `<div class="muted sm">No venues linked to this account yet. Submit a new venue below.</div>`;
  }

  const revSumEl = document.getElementById("owner-revenue-summary");
  if (revSumEl) {
    const grossTotal = (k.online_gross || 0) + (k.walkin_gross || 0);
    const settledNet = Math.max(0, (k.online_gross || 0) - (k.commission_total || 0) - (k.pending_settlement || 0));
    revSumEl.innerHTML = `
      <div class="kpi-card"><span>Gross Slot Volume</span><strong>₹${grossTotal.toLocaleString("en-IN")}</strong></div>
      <div class="kpi-card"><span>Online Razorpay Share</span><strong>₹${(k.online_gross || 0).toLocaleString("en-IN")}</strong></div>
      <div class="kpi-card"><span>Walk-In / Counter (0% Fee)</span><strong>₹${(k.walkin_gross || 0).toLocaleString("en-IN")}</strong></div>
      <div class="kpi-card"><span>Platform Commission (10%)</span><strong>₹${(k.commission_total || 0).toLocaleString("en-IN")}</strong></div>
      <div class="kpi-card"><span>Pending Settlement</span><strong>₹${(k.pending_settlement || 0).toLocaleString("en-IN")}</strong></div>
      <div class="kpi-card"><span>Settled Online Payout</span><strong style="color:var(--success)">₹${settledNet.toLocaleString("en-IN")}</strong></div>
    `;
  }
  window.renderOwnerBookingsManage();

  const cleanPhone = (p) => String(p || "").replace(/\D/g, "").slice(-10);
  const regularsMap = new Map();
  ov.bookings.forEach((b) => {
    const ph = cleanPhone(b.customer_phone);
    const nm = String(b.customer_name || "").replace(/^Walk-In:\s*/i, "").trim();
    if (ph.length === 10 && nm && nm !== "Counter Guest" && nm !== "Phone / Walk-In" && !regularsMap.has(ph)) {
      regularsMap.set(ph, nm);
    }
  });
  state.ownerRegulars = regularsMap;
  const regListEl = document.getElementById("owner-regulars-list");
  if (regListEl) {
    regListEl.innerHTML = Array.from(regularsMap.entries())
      .map(([ph, nm]) => `<option value="${esc(ph)}">${esc(nm)}</option>`)
      .join("");
  }

  const todayStr = todayIso(0);
  const todayArrivals = ov.bookings
    .filter((b) => b.booking_date === todayStr && b.status !== "cancelled")
    .sort((a, b) => {
      if (a.status === "checked_in" && b.status !== "checked_in") return 1;
      if (b.status === "checked_in" && a.status !== "checked_in") return -1;
      return String(a.slot_time || "").localeCompare(String(b.slot_time || ""));
    });

  const arrivalsEl = document.getElementById("checkin-arrivals-list");
  if (arrivalsEl) {
    arrivalsEl.innerHTML = todayArrivals.length
      ? todayArrivals
          .map((b) => {
            const isChecked = b.status === "checked_in";
            const isPending = b.status === "pending_owner";
            const dueAmt = b.amount_due_at_venue > 0 ? `Collect ₹${b.amount_due_at_venue}` : b.payment_status === "pay_at_venue" ? `Collect ₹${b.slot_amount}` : "Paid";
            return `
              <div class="arrival-row ${isChecked ? "checked" : ""}">
                <div class="arrival-meta">
                  <div class="arrival-top">
                    <strong>${esc(b.slot_time)}</strong>
                    <code>${esc(b.booking_code)}</code>
                    <span class="mini-chip">${esc(dueAmt)}</span>
                  </div>
                  <div class="muted sm">${esc(b.customer_name)}${b.customer_phone ? ` · ${esc(b.customer_phone)}` : ""} · ${esc(b.court_name || b.venue_name)}</div>
                </div>
                ${
                  isChecked
                    ? `<span class="pass-status status-checked_in">Checked In</span>`
                    : isPending
                    ? `<button type="button" class="btn btn-outline" onclick="ownerConfirmBooking(${b.id}, 'confirm')">Confirm First</button>`
                    : `<button type="button" class="btn btn-primary" onclick="quickOwnerCheckin('${esc(b.booking_code)}')">✓ Check In</button>`
                }
              </div>`;
          })
          .join("")
      : `<div class="sm muted">No arrivals scheduled for today yet.</div>`;
  }

  const pendingCodes = ov.bookings.filter((b) => b.status === "confirmed").slice(0, 6);
  document.getElementById("checkin-quick-codes").innerHTML = pendingCodes.length
    ? `<span class="sm muted">Pending:</span> ` +
      pendingCodes.map((b) => `<button type="button" class="code-chip" onclick="document.getElementById('checkin-code').value='${esc(b.booking_code)}'">${esc(b.booking_code)}</button>`).join("")
    : `<span class="sm muted">No pending arrivals.</span>`;

  document.getElementById("blocked-list").innerHTML = ov.blocked_slots.length
    ? ov.blocked_slots.map((bs) => `<div class="blocked-item"><span><strong>${esc(bs.venue_name)}</strong> (${esc(bs.court_name)}) · ${esc(bs.booking_date)} ${esc(bs.slot_time)}</span><span>${esc(bs.reason)}</span></div>`).join("")
    : `<span class="sm muted">No dates or slots currently blocked.</span>`;

  document.getElementById("owner-notifs-list").innerHTML = ov.notifications.length
    ? ov.notifications.map((n) => `<div class="notif-item"><strong>${esc(n.title)}</strong> <span class="mini-chip">${esc(n.channel)}</span><div class="muted sm">${esc(n.message)}</div></div>`).join("")
    : `<span class="sm muted">No owner alerts yet.</span>`;

  document.getElementById("owner-bookings-body").innerHTML = ov.bookings
    .map((b) => {
      const playerWaUrl = buildPlayerPassWhatsAppUrl(b);
      const isPendingConfirm = b.status === "pending_owner";
      return `
      <tr>
        <td><code>${esc(b.booking_code)}</code></td>
        <td><span class="mini-chip">${esc(b.booking_source.toUpperCase())}</span></td>
        <td>${esc(b.customer_name)}<div class="muted sm">${esc(b.customer_phone || "")}</div></td>
        <td>${esc(b.venue_name)} · ${esc(formatHumanDate(b.booking_date))} ${esc(b.slot_time)}</td>
        <td>₹${b.slot_amount}</td>
        <td>₹${b.commission_amount}</td>
        <td><strong>₹${b.net_venue_payout}</strong></td>
        <td><span class="pass-status status-${esc(b.payout_status)}">${esc(b.payout_status)} ${b.payout_ref ? `(${esc(b.payout_ref)})` : ""}</span></td>
        <td><span class="pass-status status-${esc(b.status)}">${esc(isPendingConfirm ? "Pending Confirm" : b.status.replace("_", " "))}</span></td>
        <td>
          <div style="display:flex;gap:5px;flex-wrap:wrap">
            ${isPendingConfirm ? `<button type="button" class="btn btn-primary" style="padding:4px 9px;font-size:0.75rem" onclick="ownerConfirmBooking(${b.id}, 'confirm')">✓ Confirm</button>` : ""}
            ${isPendingConfirm ? `<button type="button" class="btn btn-danger-outline" style="padding:4px 9px;font-size:0.75rem" onclick="ownerConfirmBooking(${b.id}, 'reject')">✕</button>` : ""}
            ${playerWaUrl ? `<a class="btn btn-outline" style="padding:4px 9px;font-size:0.75rem" href="${playerWaUrl}" target="_blank" rel="noopener">💬 WA</a>` : ""}
          </div>
        </td>
      </tr>`;
    })
    .join("");
}

async function renderOwnerDayBoard() {
  const boardEl = document.getElementById("owner-day-board");
  if (!boardEl || !state.owner) return;
  const courtId = state.ownerBoardCourtId || state.owner.courts[0]?.id;
  const dateIso = state.ownerBoardDate || todayIso(0);
  const court = state.owner.courts.find((c) => c.id === courtId);
  if (!court) return;

  const res = await api(`/api/venues/${court.venue_id}/slots?date=${dateIso}`);
  const cData = res.courts.find((c) => c.id === courtId) || res.courts[0];
  if (!cData) return;

  boardEl.innerHTML = cData.slots
    .map((s) => {
      const bookingStatus = s.meta?.booking_status;
      const effStatus = isSlotPassedNow(dateIso, s.slot_time) ? "past" : s.status;
      const label =
        effStatus === "available"
          ? `Open · ₹${s.price}`
          : effStatus === "held"
          ? "Player Checkout (Held)"
          : effStatus === "walkin"
          ? "Reserved (Walk-In)"
          : effStatus === "booked"
          ? bookingStatus === "pending_owner"
            ? "Pending Confirm"
            : "Online Booked"
          : effStatus === "blocked"
          ? "Blocked (Tap Unblock)"
          : effStatus === "past"
          ? "Not Available"
          : "Closed";
      const cls = effStatus === "walkin" || effStatus === "booked" ? "booked" : effStatus;
      const disabled = effStatus === "past" || effStatus === "closed" || effStatus === "held";
      const timeLbl = s.start_label || String(s.slot_time).split("-")[0].trim();
      return `
        <button type="button" class="slot-btn ${cls}" ${disabled ? "disabled" : `onclick="ownerTapSlot('${s.slot_time}', '${effStatus}', ${s.price})"`}>
          <strong>${esc(timeLbl)}</strong>
          <span>${esc(label)}</span>
        </button>`;
    })
    .join("");
}

window.ownerTapSlot = async (slotTime, status, price) => {
  const courtId = state.ownerBoardCourtId || state.owner?.courts[0]?.id;
  const dateIso = state.ownerBoardDate || todayIso(0);
  if (status === "blocked") {
    await api("/api/owner/block-slot", {
      method: "POST",
      body: JSON.stringify({ court_id: courtId, booking_date: dateIso, slot_time: slotTime, reason: "Maintenance" }),
    });
    showToast(`Unblocked ${slotTime} — open for players!`);
    await loadAllData();
    return;
  }
  if (status === "available") {
    const fastMode = document.getElementById("owner-fast-reserve")?.checked;
    if (fastMode) {
      try {
        const res = await api("/api/owner/walkin", {
          method: "POST",
          body: JSON.stringify({
            court_id: courtId,
            booking_date: dateIso,
            slot_time: slotTime,
            customer_name: "Phone / Walk-In",
            customer_phone: "",
            payment_method: "Cash at Venue",
            duration_mins: 60,
            repeat_weeks: 1,
          }),
        });
        showToast(`Fast-locked ${slotTime} (${res.booking.booking_code})! Synced live.`);
        await loadAllData();
      } catch (err) {
        showToast(err.message);
        renderOwnerDayBoard().catch(() => {});
      }
      return;
    }

    const startLbl = String(slotTime).split("-")[0].trim();
    showModal(`
      <div class="modal-content" style="padding-top:26px">
        <div class="section-kicker">QUICK OWNER ACTION</div>
        <h2 style="margin:0 0 6px">From ${esc(startLbl)} · ${esc(formatHumanDate(dateIso))}</h2>
        <p class="muted sm" style="margin:0 0 12px">Base rate ₹${price}/hr. Reserve for a counter/phone customer or block:</p>
        <div class="split-box">
          <div class="form-row">
            <label>Phone (Regulars Auto-Fill) <input type="tel" id="oq-phone" list="owner-regulars-list" placeholder="98260XXXXX" oninput="autoFillRegularName(this.value, 'oq-name')" /></label>
            <label>Customer / Team Name <input type="text" id="oq-name" placeholder="Counter Guest" value="Counter Guest" /></label>
          </div>
          <div class="form-row">
            <label>Duration
              <select id="oq-duration">
                <option value="60" selected>1 Hour (60 min)</option>
                <option value="90">1.5 Hours (90 min)</option>
                <option value="120">2 Hours (120 min)</option>
              </select>
            </label>
            <label>Repeat Weekly
              <select id="oq-repeat">
                <option value="1" selected>Once</option>
                <option value="2">2 Weeks</option>
                <option value="4">4 Weeks</option>
              </select>
            </label>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn btn-primary" onclick="ownerQuickWalkin('${slotTime}')">✓ Mark Reserved by Venue</button>
            <button type="button" class="btn btn-outline" onclick="ownerQuickBlock('${slotTime}')">🚧 Block Slot</button>
          </div>
        </div>
      </div>
    `);
    return;
  }
  const bk = (state.owner?.bookings || []).find(
    (b) => b.court_id === courtId && b.booking_date === dateIso && b.status !== "cancelled" && slotBookingOverlaps(b, slotTime)
  );
  const playerWa = bk ? buildPlayerPassWhatsAppUrl(bk) : "";
  showModal(`
    <div class="modal-content" style="padding-top:26px">
      <div class="section-kicker">SLOT BOOKING DETAILS</div>
      <h2 style="margin:0 0 6px">${esc(slotTime)} · ${esc(bk ? bk.customer_name : "Booked Player")}</h2>
      <p class="muted sm" style="margin:0 0 12px">${bk ? `Code: ${esc(bk.booking_code)} · ₹${bk.slot_amount} · ${esc(bk.payment_method)} · Phone: ${esc(bk.customer_phone || "N/A")}` : "Booked slot"}</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        ${bk?.status === "pending_owner" ? `<button type="button" class="btn btn-primary" onclick="ownerConfirmBooking(${bk.id}, 'confirm'); closeModal();">✓ Confirm Slot</button>` : ""}
        ${bk?.customer_phone ? `<a class="btn btn-outline" href="tel:${esc(bk.customer_phone)}">📞 Call Customer</a>` : ""}
        ${playerWa ? `<a class="btn btn-dark" href="${playerWa}" target="_blank" rel="noopener">💬 Send Pass on WhatsApp</a>` : ""}
        ${bk && (bk.status === "confirmed" || bk.status === "pending_owner") ? `<button type="button" class="btn btn-danger-outline" onclick="ownerConfirmBooking(${bk.id}, 'reject'); closeModal();">Release / Cancel</button>` : ""}
      </div>
    </div>
  `);
};

window.ownerConfirmBooking = async (bookingId, action = "confirm") => {
  try {
    await api(`/api/owner/bookings/${bookingId}/confirm`, {
      method: "POST",
      body: JSON.stringify({ action, mark_paid: action === "confirm" }),
    });
    showToast(action === "confirm" ? "Booking confirmed! You can send the WhatsApp pass now." : "Booking released & slot reopened.");
    await loadAllData();
  } catch (err) {
    showToast(err.message);
  }
};

window.autoFillRegularName = (phoneVal, nameInputId) => {
  const ph = String(phoneVal || "").replace(/\D/g, "").slice(-10);
  const found = state.ownerRegulars?.get(ph);
  const nameEl = document.getElementById(nameInputId);
  if (found && nameEl && (!nameEl.value.trim() || nameEl.value === "Counter Guest")) {
    nameEl.value = found;
  }
};

window.ownerQuickWalkin = async (slotTime) => {
  const courtId = state.ownerBoardCourtId || state.owner?.courts[0]?.id;
  const dateIso = state.ownerBoardDate || todayIso(0);
  const name = document.getElementById("oq-name")?.value.trim() || "Counter Guest";
  const phone = document.getElementById("oq-phone")?.value.trim() || "";
  const durationMins = parseInt(document.getElementById("oq-duration")?.value || "60", 10);
  const repeatWeeks = parseInt(document.getElementById("oq-repeat")?.value || "1", 10);
  try {
    const res = await api("/api/owner/walkin", {
      method: "POST",
      body: JSON.stringify({
        court_id: courtId,
        booking_date: dateIso,
        slot_time: slotTime,
        customer_name: name,
        customer_phone: phone,
        payment_method: "Direct UPI at Counter",
        duration_mins: durationMins,
        repeat_weeks: repeatWeeks,
      }),
    });
    closeModal();
    const cnt = res.created_count || 1;
    showToast(cnt > 1 ? `Locked ${cnt} weekly slots (${res.booking.slot_time})! Synced live.` : `Locked ${res.booking.slot_time} (${res.booking.booking_code})!`);
    await loadAllData();
  } catch (err) {
    showToast(err.message);
  }
};

let activeQrStream = null;
let activeQrTimer = null;

function stopQrCamera() {
  if (activeQrTimer) {
    clearInterval(activeQrTimer);
    activeQrTimer = null;
  }
  if (activeQrStream) {
    activeQrStream.getTracks().forEach((tr) => tr.stop());
    activeQrStream = null;
  }
}

async function performOwnerCheckin(rawCode) {
  const resBox = document.getElementById("checkin-result");
  const cleanMatch = String(rawCode || "").trim().toUpperCase().match(/\b([A-Z]{2}-\d{4,8})\b/);
  const code = cleanMatch ? cleanMatch[1] : String(rawCode || "").trim().toUpperCase();
  if (!code) return;
  try {
    const res = await api("/api/owner/checkin", { method: "POST", body: JSON.stringify({ booking_code: code }) });
    if (resBox) {
      resBox.className = "checkin-result ok";
      resBox.textContent = res.already_checked_in
        ? `Pass ${res.booking.booking_code} (${res.booking.customer_name}) already checked in.`
        : `Checked In: ${res.booking.booking_code} (${res.booking.customer_name}). Player can now rate & review.`;
    }
    showToast(res.already_checked_in ? `Already checked in: ${res.booking.booking_code}` : `Checked in ${res.booking.customer_name}!`);
    await loadAllData();
  } catch (err) {
    if (resBox) {
      resBox.className = "checkin-result err";
      resBox.textContent = err.message;
    }
    showToast(err.message);
  }
}

window.quickOwnerCheckin = (code) => {
  const inp = document.getElementById("checkin-code");
  if (inp) inp.value = code;
  performOwnerCheckin(code);
};

window.openQrCameraModal = async () => {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showToast("Camera access unavailable on this browser. Click Check In on Today's Arrivals or type the 6-digit code.");
    return;
  }
  showModal(`
    <div class="modal-content" style="padding-top:26px">
      <div class="section-kicker">CAMERA / WEBCAM QR CHECK-IN</div>
      <h2 style="margin:0 0 6px">Point Camera at Player QR Pass</h2>
      <p class="muted sm" style="margin:0 0 12px">Works on smartphone camera or laptop webcam — or close and click Check In on Today's Arrivals list.</p>
      <div class="qr-scanner-box">
        <video id="qr-video-preview" playsinline muted autoplay></video>
        <div class="qr-scan-frame"></div>
      </div>
      <div id="qr-scan-status" class="muted sm" style="margin-top:8px">Starting camera...</div>
    </div>
  `);
  const videoEl = document.getElementById("qr-video-preview");
  const statusEl = document.getElementById("qr-scan-status");
  try {
    activeQrStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    if (videoEl) {
      videoEl.srcObject = activeQrStream;
      await videoEl.play().catch(() => {});
    }
  } catch (err) {
    if (statusEl) statusEl.textContent = "Camera permission blocked. Use Today's Arrivals 1-click button or enter PP-XXXXXX manually.";
    return;
  }

  if (typeof window.BarcodeDetector !== "function") {
    if (statusEl) {
      statusEl.textContent = "Live QR decoding is unavailable in this browser. Read the code under the player QR and enter it in the Check In box.";
    }
    return;
  }

  const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
  if (statusEl) statusEl.textContent = "Scanning for PlayPass QR code...";
  activeQrTimer = setInterval(async () => {
    if (!videoEl || videoEl.readyState < 2) return;
    try {
      const codes = await detector.detect(videoEl);
      if (codes && codes.length) {
        const val = codes[0].rawValue || "";
        const match = val.toUpperCase().match(/\b([A-Z]{2}-\d{4,8})\b/);
        const extracted = match ? match[1] : val.trim();
        if (extracted) {
          closeModal();
          const inp = document.getElementById("checkin-code");
          if (inp) inp.value = extracted;
          await performOwnerCheckin(extracted);
        }
      }
    } catch (e) {}
  }, 320);
};

window.ownerQuickBlock = async (slotTime) => {
  const courtId = state.ownerBoardCourtId || state.owner?.courts[0]?.id;
  const dateIso = state.ownerBoardDate || todayIso(0);
  await api("/api/owner/block-slot", {
    method: "POST",
    body: JSON.stringify({ court_id: courtId, booking_date: dateIso, slot_time: slotTime, reason: "Maintenance" }),
  });
  closeModal();
  showToast(`Slot ${slotTime} blocked!`);
  await loadAllData();
};

/* DEDICATED EVENT ORGANIZER STUDIO */
window.switchOrganizerTab = (tabKey = "overview") => {
  state.organizerTab = tabKey;
  document.querySelectorAll("#organizer-sidebar [data-org-tab]").forEach((b) => {
    b.classList.toggle("active", b.dataset.orgTab === tabKey);
  });
  document.querySelectorAll("#view-organizer .org-tab-pane").forEach((pane) => {
    pane.classList.toggle("active", pane.dataset.orgPane === tabKey);
  });
};

window.selectOrganizerEvent = (eventId) => {
  const sel = document.getElementById("org-event-select");
  if (sel) {
    sel.value = String(eventId);
    loadOrganizerEventDesk();
  }
};

async function loadOrganizerOverview() {
  if (!canAccessOrganizer()) return;
  const ov = await api("/api/organizer/overview");
  state.organizerOverview = ov;
  const k = ov.kpis || {};
  const kpiEl = document.getElementById("organizer-kpis");
  if (kpiEl) {
    kpiEl.innerHTML = `
      <div class="kpi-card"><span>My Events</span><strong>${k.events_count || 0}</strong></div>
      <div class="kpi-card"><span>Total Entries</span><strong>${k.registrations_count || 0}</strong></div>
      <div class="kpi-card"><span>Pending Approvals</span><strong>${k.pending_approvals || 0}</strong></div>
      <div class="kpi-card"><span>Gate Checked In</span><strong>${k.checked_in_count || 0}</strong></div>
      <div class="kpi-card"><span>Entry Volume</span><strong>₹${(k.gross_revenue || 0).toLocaleString("en-IN")}</strong></div>
    `;
  }

  const builderEl = document.getElementById("org-categories-builder");
  if (builderEl && !builderEl.children.length) {
    applyEventPreset("turf_cup", "add-event-form");
  }
  const newDt = document.getElementById("new-event-date");
  if (newDt && !newDt.value) newDt.value = todayIso(5);
  const addForm = document.getElementById("add-event-form");
  if (addForm && state.user) {
    const phEl = addForm.querySelector('[name="organizer_phone"]');
    const nmEl = addForm.querySelector('[name="organizer_name"]');
    if (phEl && !phEl.value) phEl.value = state.user.phone || "";
    if (nmEl && !nmEl.value) nmEl.value = state.user.name || "";
  }

  const sel = document.getElementById("org-event-select");
  if (sel) {
    const evs = ov.events || [];
    if (!evs.length) {
      sel.innerHTML = `<option value="">No events yet — publish one below</option>`;
      return;
    }
    const currentId = evs.some((x) => String(x.id) === sel.value) ? sel.value : String(evs[0].id);
    sel.innerHTML = evs.map((ev) => `<option value="${ev.id}" ${String(ev.id) === currentId ? "selected" : ""}>${esc(ev.title)} (${ev.tickets_sold}/${ev.total_tickets})</option>`).join("");
    const manageEl = document.getElementById("org-manage-events-list");
    if (manageEl) {
      manageEl.innerHTML = evs
        .map(
          (ev) => `
          <div class="stack-row">
            <div>
              <strong>${esc(ev.title)}</strong> <span class="mini-chip">${esc(ev.category)} · ${esc(ev.sport)}</span>
              <span class="pass-status status-${esc(ev.approval_status || "approved")}">${esc(ev.approval_status || "approved")}</span>
              <div class="muted sm">${esc(ev.venue_name)}, ${esc(ev.city)} · ${esc(formatHumanDate(ev.event_date))} · ${ev.tickets_sold}/${ev.total_tickets} spots filled</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button type="button" class="btn ${String(ev.id) === currentId ? "btn-primary" : "btn-outline"}" onclick="selectOrganizerEvent(${ev.id})">${String(ev.id) === currentId ? "✓ Active Event" : "Select Event"}</button>
              <button type="button" class="btn btn-outline" onclick="selectOrganizerEvent(${ev.id}); switchOrganizerTab('participants')">Roster &amp; Check-In</button>
            </div>
          </div>`
        )
        .join("");
    }
  }
  await loadOrganizerEventDesk();
}

async function performOrganizerCheckin(rawCode) {
  const resBox = document.getElementById("org-checkin-result");
  const cleanMatch = String(rawCode || "").trim().toUpperCase().match(/\b(EV-\d{4,8}|TEAM-\d{1,6}|\d{3,6})\b/);
  const code = cleanMatch ? cleanMatch[1] : String(rawCode || "").trim().toUpperCase();
  const eventId = parseInt(document.getElementById("org-event-select")?.value || "0", 10) || null;
  if (!code) return;
  try {
    const res = await api("/api/organizer/checkin", {
      method: "POST",
      body: JSON.stringify({ booking_code: code, event_id: eventId }),
    });
    const reg = res.registration || {};
    if (resBox) {
      resBox.className = "checkin-result ok";
      resBox.textContent = res.already_checked_in
        ? `${reg.participant_name} (${reg.bib_number || reg.booking_code}) is already checked in.`
        : `Checked In: ${reg.participant_name} · Bib/ID ${reg.bib_number || reg.booking_code} (${reg.category_name}).`;
    }
    showToast(res.already_checked_in ? `Already checked in: ${reg.bib_number || reg.booking_code}` : `Checked in ${reg.participant_name}!`);
    await loadOrganizerOverview();
  } catch (err) {
    if (resBox) {
      resBox.className = "checkin-result err";
      resBox.textContent = err.message;
    }
    showToast(err.message);
  }
}

window.quickOrgCheckin = (code) => {
  const inp = document.getElementById("org-checkin-code");
  if (inp) inp.value = code;
  performOrganizerCheckin(code);
};

window.openOrgQrScanner = async () => {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showToast("Camera access unavailable. Type EV-code or Bib # or click Check In in the table.");
    return;
  }
  showModal(`
    <div class="modal-content" style="padding-top:26px">
      <div class="section-kicker">ORGANIZER GATE QR SCANNER</div>
      <h2 style="margin:0 0 6px">Scan Participant Bib / Entry QR</h2>
      <p class="muted sm" style="margin:0 0 12px">Hold participant QR pass in front of smartphone camera or laptop webcam.</p>
      <div class="qr-scanner-box">
        <video id="qr-video-preview" playsinline muted autoplay></video>
        <div class="qr-scan-frame"></div>
      </div>
      <div id="qr-scan-status" class="muted sm" style="margin-top:8px">Starting camera...</div>
    </div>
  `);
  const videoEl = document.getElementById("qr-video-preview");
  const statusEl = document.getElementById("qr-scan-status");
  try {
    activeQrStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    if (videoEl) {
      videoEl.srcObject = activeQrStream;
      await videoEl.play().catch(() => {});
    }
  } catch (err) {
    if (statusEl) statusEl.textContent = "Camera blocked. Click Check In next to any participant or type their EV-code / Bib #.";
    return;
  }
  if (typeof window.BarcodeDetector !== "function") {
    if (statusEl) statusEl.textContent = "Live QR decoding unavailable in this browser. Enter Bib # or EV-code manually.";
    return;
  }
  const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
  if (statusEl) statusEl.textContent = "Scanning participant QR pass...";
  activeQrTimer = setInterval(async () => {
    if (!videoEl || videoEl.readyState < 2) return;
    try {
      const codes = await detector.detect(videoEl);
      if (codes && codes.length) {
        const val = codes[0].rawValue || "";
        const match = val.toUpperCase().match(/\b(EV-\d{4,8}|TEAM-\d{1,6}|\d{3,6})\b/);
        const extracted = match ? match[1] : val.trim();
        if (extracted) {
          closeModal();
          const inp = document.getElementById("org-checkin-code");
          if (inp) inp.value = extracted;
          await performOrganizerCheckin(extracted);
        }
      }
    } catch (e) {}
  }, 320);
};

async function loadOrganizerEventDesk() {
  const sel = document.getElementById("org-event-select");
  if (!sel || !sel.value) return;
  const eventId = parseInt(sel.value, 10);
  if (!eventId) return;
  const catSel = document.getElementById("org-cat-filter");
  const catFilter = catSel.dataset.forEvent === String(eventId) ? catSel.value : "";

  const qs = catFilter ? `?category_id=${catFilter}` : "";
  const org = await api(`/api/events/${eventId}/organizer${qs}`);

  catSel.dataset.forEvent = String(eventId);
  catSel.innerHTML =
    `<option value="">All Categories</option>` +
    org.categories.map((c) => `<option value="${c.id}" ${String(c.id) === catFilter ? "selected" : ""}>${esc(c.name)} (${c.sold}/${c.capacity})</option>`).join("");

  document.getElementById("btn-export-csv").href = `/api/events/${eventId}/participants.csv`;

  const ts = org.tshirt_totals || {};
  document.getElementById("org-tshirt-totals").innerHTML =
    `<span class="cluster-label">T-Shirt Totals:</span>` +
    Object.entries(ts)
      .map(([sz, cnt]) => `<span class="mini-chip"><strong>${esc(sz)}:</strong> ${cnt}</span>`)
      .join("");

  document.getElementById("org-registrations-body").innerHTML = org.registrations.length
    ? org.registrations
        .map((r) => {
          const isCheckedIn = r.booking_status === "checked_in";
          const waDigits = String(r.phone || "").replace(/\D/g, "").slice(-10);
          const waUrl =
            waDigits.length === 10
              ? `https://wa.me/91${waDigits}?text=${encodeURIComponent(
                  `Hi ${r.participant_name}, your entry (${r.bib_number || r.booking_code}) for ${org.event.title} (${r.category_name}) is ${r.approval_status.toUpperCase()}!`
                )}`
              : "";
          return `
        <tr>
          <td><code>${esc(r.bib_number || r.booking_code)}</code><div class="muted sm">${esc(r.booking_code)}</div></td>
          <td><strong>${esc(r.participant_name)}</strong>${r.team_name ? `<div class="muted sm">Team: ${esc(r.team_name)} (${r.roster_count})</div>` : ""}<div class="muted sm">${esc(r.phone)}</div></td>
          <td>${esc(r.category_name)}<div class="muted sm">${esc(r.entry_type)} · ${esc(r.skill_level)}</div></td>
          <td>${esc(r.tshirt_size)} · ${esc(r.blood_group)}</td>
          <td>✓ ${esc(r.waiver_signature)}</td>
          <td><span class="pass-status status-${esc(r.payment_status)}">${esc(r.payment_status)}</span>${r.due_at_desk > 0 ? `<div class="muted sm">Due: ₹${r.due_at_desk}</div>` : ""}</td>
          <td>
            <div style="display:flex;gap:5px;align-items:center;flex-wrap:wrap">
              <span class="pass-status status-${esc(isCheckedIn ? "checked_in" : r.approval_status)}">${esc(isCheckedIn ? "checked in" : r.approval_status)}</span>
              ${!isCheckedIn ? `<button type="button" class="btn btn-primary" style="padding:4px 9px;font-size:0.74rem" onclick="quickOrgCheckin('${esc(r.booking_code)}')">✓ Check In</button>` : ""}
              ${r.approval_status !== "approved" ? `<button class="btn btn-outline" style="padding:4px 9px;font-size:0.74rem" onclick="orgApproveTeam(${r.id}, 'approved')">Approve</button>` : ""}
              ${r.approval_status !== "rejected" ? `<button class="btn btn-danger-outline" style="padding:4px 9px;font-size:0.74rem" onclick="orgApproveTeam(${r.id}, 'rejected')">Reject</button>` : ""}
              ${waUrl ? `<a class="btn btn-outline" style="padding:4px 8px;font-size:0.74rem" href="${waUrl}" target="_blank" rel="noopener">💬 WA</a>` : ""}
            </div>
          </td>
        </tr>`;
        })
        .join("")
    : `<tr><td colspan="7" class="muted">No registrations yet in this category.</td></tr>`;

  const det = org.event.details || {};
  const fixList = (det.fixtures || [])
    .map((f) => `<div class="stack-row"><div><strong>${esc(f.round)}</strong> · ${esc(f.match)} (${esc(f.court)} · ${esc(f.time)})</div><span class="mini-chip">${esc(f.score)}</span></div>`)
    .join("");
  document.getElementById("org-fixtures-box").innerHTML = `
    <div style="font-weight:800;font-size:0.9rem;margin-bottom:8px">Fixtures &amp; Results Publisher (${esc(org.event.title)})</div>
    <div class="stack-list" style="margin-bottom:10px">${fixList || `<span class="sm muted">No fixtures added yet.</span>`}</div>
    <div class="form-row">
      <label>Round <input type="text" id="fix-round" placeholder="Final / Semi-Final" /></label>
      <label>Matchup <input type="text" id="fix-match" placeholder="Team A vs Team B" /></label>
    </div>
    <div class="form-row" style="margin-top:8px">
      <label>Court / Pitch <input type="text" id="fix-court" placeholder="Pitch A" /></label>
      <label>Time &amp; Score <input type="text" id="fix-time-score" placeholder="08:30 PM | 3 - 1" /></label>
    </div>
    <label style="margin-top:8px">Published Results Summary
      <input type="text" id="fix-results" value="${esc(det.published_results || "")}" />
    </label>
    <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
      <button type="button" class="btn btn-dark" onclick="orgSaveFixture(${eventId})">+ Add Match &amp; Publish Results</button>
    </div>
  `;

  const regAppEl = document.getElementById("org-registrations-approvals");
  if (regAppEl) {
    regAppEl.innerHTML = org.registrations.length
      ? org.registrations
          .map(
            (r) => `
            <div class="stack-row">
              <div>
                <strong>${esc(r.participant_name)}</strong> ${r.team_name ? `· <span class="mini-chip">${esc(r.team_name)} (${r.roster_count})</span>` : ""}
                <span class="pass-status status-${esc(r.approval_status)}">${esc(r.approval_status)}</span>
                <div class="muted sm"><code>${esc(r.bib_number || r.booking_code)}</code> · ${esc(r.category_name)} · ${esc(r.entry_type)} (${esc(r.skill_level)}) · ${esc(r.phone)}</div>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap">
                ${r.approval_status !== "approved" ? `<button type="button" class="btn btn-primary" onclick="orgApproveTeam(${r.id}, 'approved')">✓ Approve</button>` : ""}
                ${r.approval_status !== "rejected" ? `<button type="button" class="btn btn-danger-outline" onclick="orgApproveTeam(${r.id}, 'rejected')">Reject</button>` : ""}
              </div>
            </div>`
          )
          .join("")
      : `<div class="muted sm">No registrations for this event yet.</div>`;
  }

  const payBodyEl = document.getElementById("org-payments-body");
  if (payBodyEl) {
    payBodyEl.innerHTML = org.registrations.length
      ? org.registrations
          .map(
            (r) => `
            <tr>
              <td><code>${esc(r.booking_code)}</code><div class="muted sm">${esc(r.bib_number || "—")}</div></td>
              <td><strong>${esc(r.participant_name)}</strong><div class="muted sm">${esc(r.phone)}</div></td>
              <td>${esc(r.category_name)}</td>
              <td><span class="pass-status status-${esc(r.payment_status)}">${esc(r.payment_status)}</span></td>
              <td>${r.due_at_desk > 0 ? `<strong>₹${r.due_at_desk}</strong>` : "₹0"}</td>
              <td><span class="pass-status status-${esc(r.booking_status === "checked_in" ? "checked_in" : r.approval_status)}">${esc(r.booking_status === "checked_in" ? "Checked In" : r.approval_status)}</span></td>
            </tr>`
          )
          .join("")
      : `<tr><td colspan="6" class="muted">No payment entries for this event yet.</td></tr>`;
  }

  const analyticsEl = document.getElementById("org-analytics-box");
  if (analyticsEl) {
    const totalCap = Math.max(1, Number(org.event.total_tickets || 0));
    const totalSold = Number(org.event.tickets_sold || 0);
    const fillPct = Math.min(100, Math.round((totalSold / totalCap) * 100));
    const regs = org.registrations || [];
    const checkedCount = regs.filter((r) => r.booking_status === "checked_in").length;
    const paidCount = regs.filter((r) => r.payment_status === "paid").length;
    const checkinRate = regs.length ? Math.round((checkedCount / regs.length) * 100) : 0;
    const catBars = (org.categories || [])
      .map((c) => {
        const pct = Math.min(100, Math.round(((c.sold || 0) / Math.max(1, c.capacity || 1)) * 100));
        return `
          <div class="analytics-bar-row">
            <div class="analytics-bar-head"><span>${esc(c.name)} (₹${c.price})</span><span>${c.sold}/${c.capacity} (${pct}%)</span></div>
            <div class="analytics-bar-track"><div class="analytics-bar-fill" style="width:${pct}%"></div></div>
          </div>`;
      })
      .join("");
    analyticsEl.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card"><span>Event Fill Rate</span><strong>${fillPct}% (${totalSold}/${totalCap})</strong></div>
        <div class="kpi-card"><span>Confirmed Paid Entries</span><strong>${paidCount} / ${regs.length}</strong></div>
        <div class="kpi-card"><span>Gate Check-In Rate</span><strong>${checkinRate}% (${checkedCount})</strong></div>
        <div class="kpi-card"><span>Categories Active</span><strong>${(org.categories || []).length}</strong></div>
      </div>
      <div class="panel">
        <h3>Category Capacity Breakdown · ${esc(org.event.title)}</h3>
        <div class="stack-list">${catBars || `<div class="muted sm">No categories defined.</div>`}</div>
      </div>
    `;
  }
}

window.orgApproveTeam = async (regId, status) => {
  await api(`/api/organizer/registrations/${regId}/approval`, { method: "POST", body: JSON.stringify({ status }) });
  showToast(`Participant / Team marked as ${status}.`);
  await loadOrganizerEventDesk();
  await loadAllData();
};

window.orgSaveFixture = async (eventId) => {
  const match = document.getElementById("fix-match")?.value.trim();
  const round = document.getElementById("fix-round")?.value.trim() || "Match";
  const court = document.getElementById("fix-court")?.value.trim() || "Main Pitch";
  const ts = document.getElementById("fix-time-score")?.value.trim() || "07:00 PM | Upcoming";
  const [time, score] = ts.includes("|") ? ts.split("|").map((s) => s.trim()) : [ts, "Upcoming"];
  const published_results = document.getElementById("fix-results")?.value.trim() || "";
  await api(`/api/organizer/events/${eventId}/fixtures`, {
    method: "POST",
    body: JSON.stringify({ round, match, court, time, score, published_results }),
  });
  showToast("Fixtures & results updated!");
  await loadAllData();
};

function syncPricingInputs(source = "pricing") {
  const pricingSel = document.getElementById("pricing-venue-id");
  const settingsSel = document.getElementById("settings-venue-id");
  const vid = parseInt((source === "settings" ? settingsSel?.value : pricingSel?.value) || pricingSel?.value || settingsSel?.value || "0", 10);
  if (pricingSel && vid) pricingSel.value = String(vid);
  if (settingsSel && vid) settingsSel.value = String(vid);
  const v = state.owner?.venues.find((x) => x.id === vid);
  if (v) {
    const offEl = document.getElementById("pricing-offpeak");
    const pkEl = document.getElementById("pricing-peak");
    if (offEl) offEl.value = v.price_per_hour;
    if (pkEl) pkEl.value = v.peak_price_per_hour;
    const pEl = document.getElementById("pricing-owner-phone");
    const uEl = document.getElementById("pricing-owner-upi");
    if (pEl) pEl.value = v.owner_phone || "";
    if (uEl) uEl.value = v.owner_upi_id || "";
  }
}

/* ADMIN CONSOLE */
async function loadAdminOverview() {
  if (!canAccessAdmin()) return;
  const [adm, cfg] = await Promise.all([api("/api/admin/overview"), state.config ? Promise.resolve(state.config) : api("/api/config")]);
  state.admin = adm;
  state.config = cfg;
  const a = adm.analytics;

  const intBox = document.getElementById("admin-integrations-box");
  if (intBox && cfg) {
    const payModeLabel = cfg.razorpay_enabled
      ? "RAZORPAY LIVE"
      : cfg.is_pilot
      ? "₹0 DIRECT UPI PILOT"
      : "RAZORPAY SANDBOX";
    const payStatusLabel = cfg.razorpay_enabled
      ? "✓ Razorpay Live Checkout"
      : cfg.is_pilot
      ? "Pay at Venue + Direct UPI"
      : "Razorpay Ready (Add .env keys)";
    intBox.innerHTML = `
      <div class="kpi-card"><span>Payment Mode</span><strong>${payModeLabel}</strong></div>
      <div class="kpi-card"><span>Gateway Status</span><strong>${payStatusLabel}</strong></div>
      <div class="kpi-card"><span>Player Fee / MDR</span><strong>₹${Number(cfg.convenience_fee_inr || 0)} fee · ~${Number(cfg.gateway_fee_pct || 2.36)}% MDR</strong></div>
      <div class="kpi-card"><span>Verification (${esc(cfg.sms_provider)})</span><strong>${cfg.sms_enabled ? "✓ Live Carrier" : "QuickVerify (₹0)"}</strong></div>
      <div class="kpi-card"><span>WhatsApp Dispatch</span><strong>${cfg.whatsapp_enabled ? "✓ Cloud API Live" : "wa.me Direct Links (₹0)"}</strong></div>
    `;
  }

  document.getElementById("admin-kpis").innerHTML = `
    <div class="kpi-card"><span>Total Platform GMV</span><strong>₹${a.total_gmv.toLocaleString("en-IN")}</strong></div>
    <div class="kpi-card"><span>Online / Walk-In</span><strong>${a.online_bookings} / ${a.walkin_bookings}</strong></div>
    <div class="kpi-card"><span>Gross Commission (10%)</span><strong>₹${a.platform_commission.toLocaleString("en-IN")}</strong></div>
    <div class="kpi-card"><span>Est. Razorpay MDR (${Number(a.gateway_fee_pct || 2.36)}%)</span><strong>- ₹${(a.est_gateway_fee || 0).toLocaleString("en-IN")}</strong></div>
    <div class="kpi-card"><span>Your Net Profit</span><strong style="color:var(--accent-text)">₹${(a.net_platform_profit || 0).toLocaleString("en-IN")}</strong></div>
    <div class="kpi-card"><span>Pending Owner Payouts</span><strong>₹${a.pending_payouts.toLocaleString("en-IN")}</strong></div>
    <div class="kpi-card"><span>Pending Approvals / Disputes</span><strong>${a.pending_approvals} / ${a.open_disputes}</strong></div>
  `;

  document.getElementById("admin-venues-list").innerHTML = adm.venues
    .map(
      (v) => `
      <div class="stack-row">
        <div>
          <strong>${esc(v.name)}</strong> (${esc(v.city)} · ${esc(v.sport)})
          <div class="muted sm">Owner: ${esc(v.owner_name)} (${esc(v.owner_phone)}) · PIN: <code>${v.pin_configured ? "PBKDF2 Hashed" : "Unset"}</code> · UPI: <code>${esc(v.owner_upi_id || "—")}</code> · <span class="pass-status status-${esc(v.approval_status)}">${esc(v.approval_status)}</span></div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button type="button" class="btn btn-outline btn-sm" onclick="adminResetVenuePin(${v.id}, '${esc(v.name)}')">Rotate PIN</button>
          ${v.approval_status !== "approved" ? `<button class="btn btn-primary" onclick="adminApproveVenue(${v.id}, 'approved')">Approve</button>` : ""}
          ${v.approval_status !== "rejected" ? `<button class="btn btn-danger-outline" onclick="adminApproveVenue(${v.id}, 'rejected')">Pause</button>` : ""}
        </div>
      </div>`
    )
    .join("");

  const evListEl = document.getElementById("admin-events-list");
  if (evListEl) {
    evListEl.innerHTML = (adm.events || []).length
      ? adm.events
          .map(
            (ev) => `
          <div class="stack-row">
            <div>
              <strong>${esc(ev.title)}</strong> (${esc(ev.city)} · ${esc(ev.sport)})
              <div class="muted sm">Organizer: ${esc(ev.organizer_phone || "—")} · PIN: <code>${ev.pin_configured ? "PBKDF2 Hashed" : "Unset"}</code> · UPI: <code>${esc(ev.organizer_upi_id || "—")}</code> · <span class="pass-status status-${esc(ev.approval_status || "approved")}">${esc(ev.approval_status || "approved")}</span></div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button type="button" class="btn btn-outline btn-sm" onclick="adminResetEventPin(${ev.id}, '${esc(ev.title)}')">Rotate PIN</button>
              ${ev.approval_status !== "approved" ? `<button class="btn btn-primary" onclick="adminApproveEvent(${ev.id}, 'approved')">Approve</button>` : ""}
              ${ev.approval_status !== "rejected" ? `<button class="btn btn-danger-outline" onclick="adminApproveEvent(${ev.id}, 'rejected')">Pause</button>` : ""}
            </div>
          </div>`
          )
          .join("")
      : `<div class="muted sm">No events found.</div>`;
  }

  document.getElementById("admin-bookings-body").innerHTML = adm.bookings
    .map((b) => {
      const target = b.kind === "event" ? b.event_title : b.venue_name;
      const canSettle = b.booking_source === "online" && b.status !== "cancelled" && b.payout_status === "pending";
      const hasDispute = b.dispute_status === "open";
      return `
        <tr>
          <td><code>${esc(b.booking_code)}</code></td>
          <td><strong>${esc(b.customer_name)}</strong><div class="muted sm">${esc(target)} · ${esc(b.booking_date)}</div></td>
          <td>₹${b.total_amount} <div class="muted sm">Net: ₹${b.net_venue_payout}</div></td>
          <td><span class="pass-status status-${esc(b.payout_status)}">${esc(b.payout_status)} ${b.payout_ref ? `(${esc(b.payout_ref)})` : ""}</span></td>
          <td>
            ${b.refund_amount > 0 ? `<span class="pass-status status-${esc(b.refund_status)}">Refund ₹${b.refund_amount} (${esc(b.refund_status)})</span>` : `<span class="muted sm">No refund</span>`}
            ${b.dispute_status !== "none" ? `<div class="sm" style="margin-top:3px"><span class="pass-status status-${esc(b.dispute_status)}">${esc(b.dispute_status)}</span> ${esc(b.dispute_note)}</div>` : ""}
          </td>
          <td>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              ${canSettle ? `<button class="btn btn-primary" onclick="adminSettlePayout(${b.id})">Settle Payout</button>` : ""}
              ${hasDispute || b.refund_status === "initiated" ? `<button class="btn btn-coral" onclick="adminResolve(${b.id}, ${b.slot_amount})">Resolve &amp; Refund</button>` : ""}
            </div>
          </td>
        </tr>`;
    })
    .join("");
}

window.adminApproveVenue = async (venueId, status) => {
  await api(`/api/admin/venues/${venueId}/approval`, { method: "POST", body: JSON.stringify({ status }) });
  showToast(`Venue marked as ${status}.`);
  await loadAllData();
};

window.adminApproveEvent = async (eventId, status) => {
  await api(`/api/admin/events/${eventId}/approval`, { method: "POST", body: JSON.stringify({ status }) });
  showToast(`Event marked as ${status}.`);
  await loadAllData();
};

window.adminResetVenuePin = async (venueId, venueName) => {
  const res = await api(`/api/admin/venues/${venueId}/reset-pin`, { method: "POST", body: "{}" });
  showModal(`
    <div class="modal-content" style="padding-top:26px">
      <div class="section-kicker">ONE-TIME ROTATED OWNER PIN</div>
      <h2 style="margin:0 0 8px">${esc(venueName)}</h2>
      <p class="muted sm">Share this new 6-digit PIN securely with owner (+91 ${esc(res.owner_phone)}). Only its salted PBKDF2 hash is stored on the server.</p>
      <div class="policy-box" style="text-align:center;font-size:1.45rem;font-weight:700;letter-spacing:0.14em">${esc(res.new_pin)}</div>
      <button type="button" class="btn btn-primary" style="width:100%" onclick="closeModal()">Done</button>
    </div>
  `);
  await loadAllData();
};

window.adminResetEventPin = async (eventId, eventTitle) => {
  const res = await api(`/api/admin/events/${eventId}/reset-pin`, { method: "POST", body: "{}" });
  showModal(`
    <div class="modal-content" style="padding-top:26px">
      <div class="section-kicker">ONE-TIME ROTATED ORGANIZER PIN</div>
      <h2 style="margin:0 0 8px">${esc(eventTitle)}</h2>
      <p class="muted sm">Share this new 6-digit PIN securely with organizer (+91 ${esc(res.organizer_phone)}). Only its salted PBKDF2 hash is stored on the server.</p>
      <div class="policy-box" style="text-align:center;font-size:1.45rem;font-weight:700;letter-spacing:0.14em">${esc(res.new_pin)}</div>
      <button type="button" class="btn btn-primary" style="width:100%" onclick="closeModal()">Done</button>
    </div>
  `);
  await loadAllData();
};

window.adminSettlePayout = async (bookingId) => {
  const res = await api(`/api/admin/bookings/${bookingId}/settle`, { method: "POST", body: "{}" });
  showToast(`Payout settled (${res.booking.payout_ref})! Owner notified.`);
  await loadAllData();
};

window.adminResolve = async (bookingId, defaultRefund) => {
  await api(`/api/admin/bookings/${bookingId}/resolve`, { method: "POST", body: JSON.stringify({ refund_amount: defaultRefund }) });
  showToast("Dispute resolved and refund processed.");
  await loadAllData();
};

/* THEME & PORTAL SIDEBAR */
window.togglePortalSidebar = (btn) => {
  const shell = btn?.closest(".portal-shell");
  const layout = shell?.querySelector(".portal-layout");
  if (!layout) return;
  const collapsed = layout.classList.toggle("sidebar-collapsed");
  btn.setAttribute("aria-expanded", collapsed ? "false" : "true");
};

function getPreferredTheme() {
  try {
    const saved = localStorage.getItem("playpass_theme");
    if (saved === "light" || saved === "dark") return saved;
  } catch (e) {}
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(theme, persistManual = false) {
  const mode = theme === "light" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", mode);
  if (persistManual) {
    try {
      localStorage.setItem("playpass_theme", mode);
    } catch (e) {}
  }
  const btn = document.getElementById("btn-theme");
  if (btn) {
    btn.innerHTML =
      mode === "dark"
        ? `<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><line x1="12" y1="2.5" x2="12" y2="4.5"/><line x1="12" y1="19.5" x2="12" y2="21.5"/><line x1="5.28" y1="5.28" x2="6.7" y2="6.7"/><line x1="17.3" y1="17.3" x2="18.72" y2="18.72"/><line x1="2.5" y1="12" x2="4.5" y2="12"/><line x1="19.5" y1="12" x2="21.5" y2="12"/><line x1="5.28" y1="18.72" x2="6.7" y2="17.3"/><line x1="17.3" y1="6.7" x2="18.72" y2="5.28"/></svg>`
        : `<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20.5 13A8.5 8.5 0 1 1 11 3.5 6.8 6.8 0 0 0 20.5 13z"/></svg>`;
    btn.title = mode === "dark" ? "Switch to Light Theme" : "Switch to Dark Theme";
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", mode === "dark" ? "#000000" : "#ffffff");
}

/* LISTENERS */
function initEventListeners() {
  document.addEventListener(
    "pointerdown",
    (e) => {
      const target = e.target instanceof Element ? e.target.closest("button, a, .card, [role='button'], [onclick]") : null;
      if (target) _lastTapTarget = target;
    },
    { capture: true, passive: true }
  );
  renderAuthChip();
  state.filterDate = todayIso(0);
  renderDiscoverDateStrip();
  window.addEventListener("resize", () => {
    document.querySelectorAll(".date-cards-strip, .date-strip").forEach((s) => updateStripChevronState(s));
  });
  applyTheme(getPreferredTheme(), false);

  if (window.matchMedia) {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (ev) => {
      try {
        if (localStorage.getItem("playpass_theme")) return;
      } catch (e) {}
      applyTheme(ev.matches ? "dark" : "light", false);
    });
  }

  document.getElementById("btn-theme")?.addEventListener("click", () => {
    const cur = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    const next = cur === "dark" ? "light" : "dark";
    applyTheme(next, true);
    showToast(next === "dark" ? t("theme_switched_dark") : t("theme_switched_light"));
  });

  document.getElementById("btn-lang")?.addEventListener("click", () => {
    const next = state.lang === "hi" ? "en" : "hi";
    applyLang(next);
    showToast(next === "hi" ? "भाषा हिंदी में बदल गई" : "Language switched to English");
  });
  applyLang(state.lang);

  const brandHome = document.getElementById("brand-home");
  brandHome.addEventListener("click", () => switchView("discover"));
  brandHome.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      switchView("discover");
    }
  });
  document.getElementById("btn-go-discover").addEventListener("click", () => switchView("discover"));
  document.getElementById("btn-auth").addEventListener("click", openAuthModal);
  document.getElementById("btn-notifs").addEventListener("click", openNotificationsModal);

  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!btn.dataset.view && !btn.dataset.jumpTab) return;
      if (btn.dataset.jumpTab) {
        state.tab = btn.dataset.jumpTab;
        switchView("discover");
        setDiscoverTab(btn.dataset.jumpTab);
        return;
      }
      switchView(btn.dataset.view);
    });
  });

  document.querySelectorAll("#owner-sidebar [data-owner-tab]").forEach((btn) => {
    btn.addEventListener("click", () => window.switchOwnerTab(btn.dataset.ownerTab));
  });

  document.querySelectorAll("#organizer-sidebar [data-org-tab]").forEach((btn) => {
    btn.addEventListener("click", () => window.switchOrganizerTab(btn.dataset.orgTab));
  });

  window.addEventListener("popstate", () => {
    const route = resolveRoutePath();
    if (route.tab) state.tab = route.tab;
    switchView(route.view, { push: false });
    if (route.view === "discover") setDiscoverTab(state.tab);
  });

  document.querySelectorAll(".m-nav-btn[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      switchView(btn.dataset.view);
      if (btn.dataset.mobTab) setDiscoverTab(btn.dataset.mobTab);
      document.querySelectorAll(".m-nav-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
    });
  });

  const toggleMoreFilters = (open) => {
    const vf = document.getElementById("venue-filters");
    const sb = document.getElementById("sort-bar");
    const adv = document.getElementById("advanced-filters-sheet");
    const sp = document.getElementById("sort-pills");
    const trigger = document.getElementById("btn-mobile-filters");
    vf?.classList.toggle("mobile-more-open", open);
    sb?.classList.toggle("mobile-more-open", open);
    adv?.classList.toggle("mobile-open", open);
    sp?.classList.toggle("mobile-open", open);
    if (trigger) trigger.setAttribute("aria-expanded", open ? "true" : "false");
  };
  document.getElementById("btn-mobile-filters")?.addEventListener("click", () => {
    const isOpen = document.getElementById("advanced-filters-sheet")?.classList.contains("mobile-open");
    toggleMoreFilters(!isOpen);
  });
  document.getElementById("btn-mobile-clear-inline")?.addEventListener("click", () => {
    document.getElementById("btn-reset-filters")?.click();
  });

  document.getElementById("view-mode-toggle")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-view-mode]");
    if (!btn) return;
    state.viewMode = btn.dataset.viewMode;
    document.querySelectorAll("#view-mode-toggle [data-view-mode]").forEach((b) => b.classList.toggle("active", b === btn));
    renderDiscover();
    if (state.viewMode === "map") {
      document.getElementById("discover-map")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  });

  document.querySelectorAll(".metric-pill").forEach((card) => {
    card.addEventListener("click", () => {
      setDiscoverTab(card.dataset.jumpTab);
      document.querySelector(".discover-toolbar").scrollIntoView({ behavior: "smooth" });
    });
  });

  document.querySelectorAll(".subtab").forEach((tabBtn) => {
    tabBtn.addEventListener("click", () => setDiscoverTab(tabBtn.dataset.tab));
  });

  document.getElementById("city-quick-pills").addEventListener("click", (e) => {
    const btn = e.target.closest(".qcity");
    if (btn) setCityFilter(btn.dataset.city);
  });
  document.getElementById("city-filter").addEventListener("change", (e) => setCityFilter(e.target.value));

  document.getElementById("discover-date-strip").addEventListener("click", (e) => {
    const card = e.target.closest(".date-card");
    if (!card) return;
    state.filterDate = card.dataset.date;
    renderDiscoverDateStrip();
    loadAllData();
  });

  document.getElementById("btn-open-calendar").addEventListener("click", (e) => {
    e.stopPropagation();
    window.toggleCalendarPopover("discover", e.currentTarget);
  });

  document.addEventListener("click", (e) => {
    if (!e.target.isConnected) return;
    if (!e.target.closest(".verified-badge-wrap")) {
      document.querySelectorAll(".verified-badge-wrap.is-open").forEach((el) => {
        el.classList.remove("is-open");
        el.querySelector("button")?.setAttribute("aria-expanded", "false");
      });
    }
    if (
      !e.target.closest("#global-calendar-popover") &&
      !e.target.closest("#btn-open-calendar") &&
      !e.target.closest(".modal-cal-trigger")
    ) {
      closeCalendarPopover();
    }
  });

  window.addEventListener("resize", () => {
    const pop = document.getElementById("global-calendar-popover");
    if (pop && !pop.classList.contains("hidden") && state.calAnchorEl && state.calAnchorEl.isConnected) {
      positionCalendarPopover(pop, state.calAnchorEl);
    }
    document.querySelectorAll(".date-cards-strip, .date-strip").forEach(updateStripChevronState);
    if (mapState.instance && state.viewMode === "map") {
      mapState.instance.invalidateSize();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const openTip = document.querySelector(".verified-badge-wrap.is-open");
    if (openTip) {
      openTip.classList.remove("is-open");
      openTip.querySelector("button")?.setAttribute("aria-expanded", "false");
      return;
    }
    const pop = document.getElementById("global-calendar-popover");
    if (pop && !pop.classList.contains("hidden")) {
      closeCalendarPopover();
      return;
    }
    const mb = document.getElementById("modal-backdrop");
    if (mb && !mb.classList.contains("hidden")) {
      closeModal();
    }
  });

  document.getElementById("time-pills").addEventListener("click", (e) => {
    const btn = e.target.closest(".seg-btn");
    if (!btn) return;
    state.filterTime = btn.dataset.time;
    state.displayLimit = 9;
    document.querySelectorAll("#time-pills .seg-btn").forEach((b) => b.classList.toggle("active", b === btn));
    loadAllData();
  });

  document.getElementById("price-pills").addEventListener("click", (e) => {
    const btn = e.target.closest(".fchip");
    if (!btn) return;
    state.filterPrice = btn.dataset.price;
    state.displayLimit = 9;
    document.querySelectorAll("#price-pills .fchip").forEach((b) => b.classList.toggle("active", b === btn));
    loadAllData();
  });

  document.getElementById("facility-pills").addEventListener("click", (e) => {
    const btn = e.target.closest(".fchip");
    if (!btn) return;
    const fac = btn.dataset.facility;
    if (state.filterFacilities.includes(fac)) {
      state.filterFacilities = state.filterFacilities.filter((f) => f !== fac);
      btn.classList.remove("active");
    } else {
      state.filterFacilities.push(fac);
      btn.classList.add("active");
    }
    state.displayLimit = 9;
    loadAllData();
  });

  document.getElementById("sort-select")?.addEventListener("change", (e) => {
    state.sortBy = e.target.value;
    state.displayLimit = 9;
    loadAllData();
  });

  document.getElementById("user-area-select").addEventListener("change", (e) => {
    const val = e.target.value;
    if (val === "gps") {
      if (!navigator.geolocation) {
        showToast("Browser GPS unavailable; using Palasia / Saket center.");
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          state.userCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          showToast("Updated distances from your live GPS location.");
          loadAllData();
        },
        () => showToast("GPS permission declined; using Indore area reference.")
      );
      return;
    }
    const [lat, lng] = val.split(",").map(Number);
    state.userCoords = { lat, lng };
    try {
      localStorage.setItem("playpass_last_area", val);
    } catch (err) {}
    loadAllData();
  });

  document.getElementById("btn-reset-filters").addEventListener("click", () => {
    state.filterDate = todayIso(0);
    state.filterTime = "All";
    state.filterPrice = "";
    state.filterFacilities = [];
    state.sport = "All";
    state.venueKind = "all";
    state.eventCategory = "All";
    state.displayLimit = 9;
    state.sortBy = "recommended";
    state.q = "";
    document.getElementById("search-input").value = "";
    document.getElementById("search-clear").style.display = "none";
    document.querySelectorAll("#time-pills .seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.time === "All"));
    document.querySelectorAll("#price-pills .fchip").forEach((b) => b.classList.toggle("active", b.dataset.price === ""));
    document.querySelectorAll("#facility-pills .fchip").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll("#sport-pills .pill").forEach((b) =>
      b.classList.toggle("active", b.dataset.sport === "All" && (b.dataset.kind || "all") === "all")
    );
    document.querySelectorAll("#event-cat-pills .cat-pill").forEach((b) =>
      b.classList.toggle("active", b.dataset.cat === "All")
    );
    const sortSel = document.getElementById("sort-select");
    if (sortSel) sortSel.value = "recommended";
    renderDiscoverDateStrip();
    loadAllData();
  });

  document.getElementById("sport-pills").addEventListener("click", (e) => {
    const pill = e.target.closest(".pill");
    if (!pill) return;
    state.sport = pill.dataset.sport || "All";
    state.venueKind = pill.dataset.kind || "all";
    if (state.venueKind === "courts" || state.sport === "Pickleball" || state.sport === "Padel") {
      state.spotlightVenueKind = "court";
    } else if (state.venueKind === "turfs" || state.sport === "Football" || state.sport === "Cricket") {
      state.spotlightVenueKind = "turf";
    }
    state.displayLimit = 9;
    document.querySelectorAll("#sport-pills .pill").forEach((p) => p.classList.toggle("active", p === pill));
    if (state.sport === "Running" && state.tab !== "events") setDiscoverTab("events");
    loadAllData();
  });

  // Apply saved area default on load (always start on All Sports so every turf is visible)
  const savedAreaVal = localStorage.getItem("playpass_last_area");
  const areaSel = document.getElementById("user-area-select");
  if (savedAreaVal && areaSel && Array.from(areaSel.options).some((o) => o.value === savedAreaVal)) {
    areaSel.value = savedAreaVal;
  }

  document.getElementById("event-cat-pills").addEventListener("click", (e) => {
    const pill = e.target.closest(".cat-pill");
    if (!pill) return;
    state.eventCategory = pill.dataset.cat;
    state.displayLimit = 9;
    document.querySelectorAll(".cat-pill").forEach((p) => p.classList.remove("active"));
    pill.classList.add("active");
    renderDiscover();
  });

  const searchInput = document.getElementById("search-input");
  const clearBtn = document.getElementById("search-clear");
  let searchTimer;
  searchInput.addEventListener("input", () => {
    state.q = searchInput.value;
    state.displayLimit = 9;
    clearBtn.style.display = state.q ? "inline-flex" : "none";
    clearTimeout(searchTimer);
    searchTimer = setTimeout(loadAllData, 180);
  });
  clearBtn.addEventListener("click", () => {
    searchInput.value = "";
    state.q = "";
    state.displayLimit = 9;
    clearBtn.style.display = "none";
    loadAllData();
  });
  document.getElementById("btn-hero-search")?.addEventListener("click", () => {
    state.q = searchInput.value;
    state.displayLimit = 9;
    loadAllData();
    document.querySelector(".discover-toolbar")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  document.getElementById("modal-close").addEventListener("click", closeModal);
  document.getElementById("modal-backdrop").addEventListener("click", (e) => {
    if (e.target.id === "modal-backdrop") closeModal();
  });

  // Owner handlers
  document.getElementById("owner-venue-filter").addEventListener("change", (e) => {
    state.ownerVenueFilter = e.target.value;
    loadOwnerOverview();
  });
  document.getElementById("owner-board-court")?.addEventListener("change", (e) => {
    state.ownerBoardCourtId = parseInt(e.target.value, 10);
    renderOwnerDayBoard();
  });
  document.getElementById("owner-board-date")?.addEventListener("change", (e) => {
    state.ownerBoardDate = e.target.value;
    renderOwnerDayBoard();
  });
  document.getElementById("org-event-select").addEventListener("change", () => loadOrganizerEventDesk());
  document.getElementById("org-cat-filter").addEventListener("change", () => loadOrganizerEventDesk());
  document.getElementById("pricing-venue-id").addEventListener("change", () => syncPricingInputs("pricing"));
  document.getElementById("settings-venue-id")?.addEventListener("change", () => syncPricingInputs("settings"));

  document.getElementById("walkin-phone")?.addEventListener("input", (e) => {
    autoFillRegularName(e.target.value, "walkin-name");
  });

  document.getElementById("walkin-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const res = await api("/api/owner/walkin", {
        method: "POST",
        body: JSON.stringify({
          court_id: parseInt(document.getElementById("walkin-court-id").value, 10),
          booking_date: document.getElementById("walkin-date").value,
          slot_time: document.getElementById("walkin-slot").value,
          customer_name: document.getElementById("walkin-name").value,
          customer_phone: document.getElementById("walkin-phone").value,
          payment_method: document.getElementById("walkin-method").value,
          duration_mins: parseInt(document.getElementById("walkin-duration")?.value || "60", 10),
          repeat_weeks: parseInt(document.getElementById("walkin-repeat")?.value || "1", 10),
        }),
      });
      e.target.reset();
      const cnt = res.created_count || 1;
      showToast(cnt > 1 ? `Locked ${cnt} weekly walk-in slots (${res.booking.slot_time})!` : `Walk-in locked (${res.booking.slot_time} · ${res.booking.booking_code})!`);
      await loadAllData();
    } catch (err) {
      showToast(err.message);
    }
  });

  document.getElementById("checkin-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const code = document.getElementById("checkin-code").value.trim();
    await performOwnerCheckin(code);
  });

  document.getElementById("btn-scan-qr")?.addEventListener("click", openQrCameraModal);

  document.getElementById("pricing-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const vid = parseInt(document.getElementById("pricing-venue-id").value, 10);
    const v = state.owner?.venues.find((x) => x.id === vid);
    try {
      await api("/api/owner/pricing", {
        method: "POST",
        body: JSON.stringify({
          venue_id: vid,
          price_per_hour: parseInt(document.getElementById("pricing-offpeak").value, 10),
          peak_price_per_hour: parseInt(document.getElementById("pricing-peak").value, 10),
          owner_phone: document.getElementById("pricing-owner-phone")?.value.trim() || v?.owner_phone || "",
          owner_upi_id: document.getElementById("pricing-owner-upi")?.value.trim() || v?.owner_upi_id || "",
        }),
      });
      showToast("Hourly peak & off-peak pricing updated live!");
      await loadAllData();
    } catch (err) {
      showToast(err.message);
    }
  });

  document.getElementById("owner-settings-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const vid = parseInt(document.getElementById("settings-venue-id")?.value || document.getElementById("pricing-venue-id").value, 10);
    const v = state.owner?.venues.find((x) => x.id === vid);
    try {
      await api("/api/owner/pricing", {
        method: "POST",
        body: JSON.stringify({
          venue_id: vid,
          price_per_hour: v?.price_per_hour || parseInt(document.getElementById("pricing-offpeak").value, 10) || 1000,
          peak_price_per_hour: v?.peak_price_per_hour || parseInt(document.getElementById("pricing-peak").value, 10) || 1300,
          owner_phone: document.getElementById("pricing-owner-phone")?.value.trim() || "",
          owner_upi_id: document.getElementById("pricing-owner-upi")?.value.trim() || "",
        }),
      });
      showToast("Partner contact & payout UPI settings saved!");
      await loadAllData();
    } catch (err) {
      showToast(err.message);
    }
  });

  document.getElementById("block-slot-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const res = await api("/api/owner/block-slot", {
        method: "POST",
        body: JSON.stringify({
          court_id: parseInt(document.getElementById("block-court-id").value, 10),
          booking_date: document.getElementById("block-date").value,
          slot_time: document.getElementById("block-time").value,
          reason: document.getElementById("block-reason").value,
        }),
      });
      showToast(res.blocked ? "Blocked on live calendar." : "Unblocked and open for bookings.");
      await loadAllData();
    } catch (err) {
      showToast(err.message);
    }
  });

  document.getElementById("add-venue-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = Object.fromEntries(new FormData(e.target).entries());
    try {
      await api("/api/owner/venues", { method: "POST", body: JSON.stringify(payload) });
      e.target.reset();
      showToast("Venue submitted! Approve it in Admin Console to go live.");
      await loadAllData();
    } catch (err) {
      showToast(err.message);
    }
  });

  document.getElementById("org-checkin-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const code = document.getElementById("org-checkin-code")?.value.trim();
    await performOrganizerCheckin(code);
  });

  document.getElementById("btn-org-scan-qr")?.addEventListener("click", openOrgQrScanner);

  document.getElementById("add-event-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = Object.fromEntries(fd.entries());
    payload.permissions_confirmed = e.target.querySelector('[name="permissions_confirmed"]')?.checked || false;
    payload.collect_runner_kit = e.target.querySelector('[name="collect_runner_kit"]')?.checked || false;
    payload.categories = readEventCategoryBuilder("org-categories-builder");
    try {
      await api("/api/organizer/events", { method: "POST", body: JSON.stringify(payload) });
      e.target.reset();
      applyEventPreset("turf_cup", "add-event-form");
      showToast("Event published live on PlayPass!");
      await loadAllData();
    } catch (err) {
      showToast(err.message);
    }
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  initEventListeners();
  if ("serviceWorker" in navigator) {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let swReloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadController || swReloaded) return;
      swReloaded = true;
      window.location.reload();
    });
    navigator.serviceWorker
      .register("/static/sw.js", { updateViaCache: "none" })
      .then((reg) => reg.update().catch(() => {}))
      .catch(() => {});
  }
  try {
    const [cfg, me] = await Promise.all([api("/api/config"), api("/api/auth/me")]);
    state.config = cfg;
    if (me.authenticated && me.user) {
      state.user = me.user;
      localStorage.setItem("playpass_user", JSON.stringify(me.user));
      applySavedAreaPreference(getPlayerProfile().home_area);
    } else {
      state.user = null;
      state.sessionToken = "";
      localStorage.removeItem("playpass_user");
      localStorage.removeItem("playpass_token");
    }
  } catch (e) {}
  renderAuthChip();
  applySavedAreaPreference(getPlayerProfile().home_area);
  const initialRoute = resolveRoutePath();
  if (initialRoute.tab) state.tab = initialRoute.tab;
  if (initialRoute.view !== "discover" || initialRoute.tab === "events") {
    switchView(initialRoute.view, { push: false });
    if (initialRoute.view === "discover") setDiscoverTab(state.tab);
  }
  await loadAllData().catch((err) => showToast(err.message));

  const urlParams = new URLSearchParams(window.location.search);
  const deepCheckin = urlParams.get("checkin");
  if (deepCheckin && canAccessOwner()) {
    switchView("owner");
    window.switchOwnerTab("checkin");
    const inp = document.getElementById("checkin-code");
    if (inp) inp.value = deepCheckin.toUpperCase();
    await performOwnerCheckin(deepCheckin);
  }
});
