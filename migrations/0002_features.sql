-- UKADA competitor features. Apply once to D1 ukada after 0001_init.sql.
ALTER TABLE users ADD COLUMN auto_share_night INTEGER NOT NULL DEFAULT 0;
ALTER TABLE drivers ADD COLUMN gender TEXT;
ALTER TABLE drivers ADD COLUMN safety_score REAL;
ALTER TABLE drivers ADD COLUMN safety_samples INTEGER NOT NULL DEFAULT 0;
ALTER TABLE drivers ADD COLUMN helmet_confirmed_at TEXT;
ALTER TABLE drivers ADD COLUMN licence_expiry TEXT;
ALTER TABLE drivers ADD COLUMN insurance_expiry TEXT;
ALTER TABLE drivers ADD COLUMN vehicle_papers_expiry TEXT;
ALTER TABLE driver_applications ADD COLUMN gender TEXT;
ALTER TABLE driver_applications ADD COLUMN licence_expiry TEXT;
ALTER TABLE driver_applications ADD COLUMN insurance_expiry TEXT;
ALTER TABLE driver_applications ADD COLUMN vehicle_papers_expiry TEXT;
ALTER TABLE trips ADD COLUMN trip_type TEXT NOT NULL DEFAULT 'ride';
ALTER TABLE trips ADD COLUMN fare_mode TEXT NOT NULL DEFAULT 'fixed';
ALTER TABLE trips ADD COLUMN proposed_fare INTEGER;
ALTER TABLE trips ADD COLUMN ride_pin TEXT;
ALTER TABLE trips ADD COLUMN pin_attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE trips ADD COLUMN pin_verified_at TEXT;
ALTER TABLE trips ADD COLUMN share_token TEXT;
ALTER TABLE trips ADD COLUMN scheduled_at TEXT;
ALTER TABLE trips ADD COLUMN stops_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE trips ADD COLUMN female_driver_preferred INTEGER NOT NULL DEFAULT 0;
ALTER TABLE trips ADD COLUMN luggage INTEGER NOT NULL DEFAULT 0;
ALTER TABLE trips ADD COLUMN extra_passengers INTEGER NOT NULL DEFAULT 0;
ALTER TABLE trips ADD COLUMN surcharge INTEGER NOT NULL DEFAULT 0;
ALTER TABLE trips ADD COLUMN recipient_name TEXT;
ALTER TABLE trips ADD COLUMN recipient_phone TEXT;
ALTER TABLE trips ADD COLUMN parcel_size TEXT;
ALTER TABLE trips ADD COLUMN parcel_description TEXT;
ALTER TABLE trips ADD COLUMN recipient_pin TEXT;
ALTER TABLE trips ADD COLUMN parcel_photo TEXT;
ALTER TABLE trips ADD COLUMN delivered_at TEXT;
ALTER TABLE trips ADD COLUMN booking_channel TEXT NOT NULL DEFAULT 'app';
ALTER TABLE trips ADD COLUMN callback_phone TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_trips_share_token ON trips(share_token);
CREATE INDEX IF NOT EXISTS idx_trips_scheduled ON trips(status,scheduled_at);
CREATE TABLE IF NOT EXISTS fare_offers(
 id TEXT PRIMARY KEY, trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
 driver_id TEXT NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
 amount INTEGER NOT NULL, eta_mins INTEGER, status TEXT NOT NULL DEFAULT 'pending'
 CHECK(status IN('pending','chosen','rejected','withdrawn')),
 created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')),
 UNIQUE(trip_id,driver_id));
CREATE INDEX IF NOT EXISTS idx_fare_offers_trip ON fare_offers(trip_id,status);
CREATE TABLE IF NOT EXISTS saved_places(
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 label TEXT NOT NULL, name TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL,
 created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS idx_saved_places_user ON saved_places(user_id);
CREATE TABLE IF NOT EXISTS trusted_contacts(
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 name TEXT NOT NULL, phone TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS idx_trusted_contacts_user ON trusted_contacts(user_id);
CREATE TABLE IF NOT EXISTS payout_requests(
 id TEXT PRIMARY KEY, driver_id TEXT NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
 amount INTEGER NOT NULL, method TEXT NOT NULL DEFAULT 'bank_transfer', destination TEXT DEFAULT '',
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN('pending','approved','rejected','paid')),
 reviewed_by TEXT, reviewed_at TEXT, note TEXT DEFAULT '',
 created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS idx_payout_driver ON payout_requests(driver_id,status);
CREATE TABLE IF NOT EXISTS callback_requests(
 id TEXT PRIMARY KEY, trip_id TEXT REFERENCES trips(id) ON DELETE SET NULL,
 name TEXT NOT NULL, phone TEXT NOT NULL, pickup_name TEXT DEFAULT '', destination_name TEXT DEFAULT '',
 vehicle_type TEXT, channel TEXT NOT NULL DEFAULT 'callback',
 status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN('queued','called','booked','closed')),
 note TEXT DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS idx_callback_status ON callback_requests(status,created_at);
CREATE TABLE IF NOT EXISTS driver_safety_events(
 id TEXT PRIMARY KEY, driver_id TEXT NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
 trip_id TEXT REFERENCES trips(id) ON DELETE SET NULL,
 speed_kmh REAL NOT NULL, lat REAL, lng REAL, note TEXT DEFAULT '',
 created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS idx_safety_driver ON driver_safety_events(driver_id,created_at);
