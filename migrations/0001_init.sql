CREATE TABLE IF NOT EXISTS users(
 id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE, phone TEXT UNIQUE,
 password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN('passenger','driver','admin')),
 avatar TEXT, must_change_password INTEGER NOT NULL DEFAULT 0, suspended INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS super_admins(
 id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
 avatar TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS drivers(
 id TEXT PRIMARY KEY, user_id TEXT UNIQUE REFERENCES users(id) ON DELETE SET NULL,
 full_name TEXT NOT NULL, phone TEXT NOT NULL, photo_url TEXT, driver_code TEXT NOT NULL UNIQUE,
 driver_mode TEXT NOT NULL DEFAULT 'app' CHECK(driver_mode IN('app','phone_only')),
 vehicle_type TEXT NOT NULL CHECK(vehicle_type IN('okada','keke')),
 vehicle_reg TEXT NOT NULL, vehicle_color TEXT DEFAULT '', vehicle_model TEXT DEFAULT '',
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN('pending','approved','rejected','suspended')),
 availability TEXT NOT NULL DEFAULT 'offline' CHECK(availability IN('offline','online','busy')),
 rating REAL NOT NULL DEFAULT 0, total_trips INTEGER NOT NULL DEFAULT 0, service_zones TEXT NOT NULL DEFAULT '[]',
 current_lat REAL, current_lng REAL, last_location_update TEXT, approval_date TEXT, approved_by TEXT,
 created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS trips(
 id TEXT PRIMARY KEY, passenger_id TEXT NOT NULL REFERENCES users(id), passenger_name TEXT NOT NULL, passenger_phone TEXT NOT NULL,
 vehicle_type TEXT NOT NULL CHECK(vehicle_type IN('okada','keke')),
 pickup_name TEXT NOT NULL, pickup_lat REAL NOT NULL, pickup_lng REAL NOT NULL,
 destination_name TEXT NOT NULL, destination_lat REAL NOT NULL, destination_lng REAL NOT NULL,
 distance_km REAL NOT NULL, duration_mins INTEGER NOT NULL, estimated_fare INTEGER NOT NULL, final_fare INTEGER NOT NULL,
 status TEXT NOT NULL CHECK(status IN('requested','searching','accepted','arrived','in_progress','completed','cancelled','manual_dispatch','no_driver_found')),
 driver_id TEXT REFERENCES drivers(id) ON DELETE SET NULL, dispatch_method TEXT NOT NULL DEFAULT 'auto',
 manual_assigned_by TEXT, declined_driver_ids TEXT NOT NULL DEFAULT '[]',
 created_at TEXT NOT NULL DEFAULT (datetime('now')), accepted_at TEXT, arrived_at TEXT, started_at TEXT, completed_at TEXT, cancelled_at TEXT,
 cancel_reason TEXT, passenger_rating INTEGER, passenger_feedback TEXT, driver_rating INTEGER,
 payment_status TEXT NOT NULL DEFAULT 'pending' CHECK(payment_status IN('pending','paid_cash')),
 updated_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS fare_rules(vehicle_type TEXT PRIMARY KEY, base_fare INTEGER NOT NULL, per_km_rate INTEGER NOT NULL, min_fare INTEGER NOT NULL, cancel_fee INTEGER NOT NULL, updated_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS service_zones(id TEXT PRIMARY KEY,name TEXT NOT NULL,description TEXT DEFAULT '',active INTEGER NOT NULL DEFAULT 1,center_lat REAL NOT NULL,center_lng REAL NOT NULL,radius_km REAL NOT NULL DEFAULT 3);
CREATE TABLE IF NOT EXISTS landmarks(id TEXT PRIMARY KEY,name TEXT NOT NULL,area TEXT NOT NULL,lat REAL NOT NULL,lng REAL NOT NULL,type TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS complaints(id TEXT PRIMARY KEY,trip_id TEXT REFERENCES trips(id) ON DELETE SET NULL,reporter_id TEXT,reporter_role TEXT NOT NULL,reporter_name TEXT NOT NULL,reporter_phone TEXT NOT NULL,category TEXT NOT NULL,message TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'open',resolution_notes TEXT,created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS driver_applications(id TEXT PRIMARY KEY,user_id TEXT REFERENCES users(id) ON DELETE SET NULL,full_name TEXT NOT NULL,email TEXT DEFAULT '',phone TEXT NOT NULL,nin TEXT DEFAULT '',vehicle_type TEXT,driver_mode TEXT,vehicle_reg TEXT,vehicle_model TEXT,vehicle_color TEXT,service_zone TEXT,documents TEXT NOT NULL DEFAULT '{}',liveness_verified INTEGER NOT NULL DEFAULT 0,status TEXT NOT NULL DEFAULT 'pending',rejection_reason TEXT,created_at TEXT NOT NULL DEFAULT (datetime('now')),reviewed_by TEXT,reviewed_at TEXT);
CREATE TABLE IF NOT EXISTS wallet_ledger(id TEXT PRIMARY KEY,driver_id TEXT NOT NULL REFERENCES drivers(id),trip_id TEXT REFERENCES trips(id),kind TEXT NOT NULL,amount INTEGER NOT NULL,note TEXT DEFAULT '',created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS messages(id TEXT PRIMARY KEY,trip_id TEXT NOT NULL REFERENCES trips(id),sender_id TEXT NOT NULL,sender_role TEXT NOT NULL,body TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS call_signals(id TEXT PRIMARY KEY,trip_id TEXT NOT NULL REFERENCES trips(id),sender_id TEXT NOT NULL,sender_role TEXT NOT NULL,kind TEXT NOT NULL,payload TEXT NOT NULL DEFAULT '{}',created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS audit_logs(id TEXT PRIMARY KEY,actor_id TEXT,actor_name TEXT NOT NULL,actor_role TEXT NOT NULL,action TEXT NOT NULL,details TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS idx_trips_status ON trips(status,created_at);
CREATE INDEX IF NOT EXISTS idx_trips_passenger ON trips(passenger_id,created_at);
CREATE INDEX IF NOT EXISTS idx_trips_driver ON trips(driver_id,created_at);
CREATE INDEX IF NOT EXISTS idx_drivers_status ON drivers(status,availability,vehicle_type);
CREATE INDEX IF NOT EXISTS idx_messages_trip ON messages(trip_id,created_at);
CREATE INDEX IF NOT EXISTS idx_wallet_driver ON wallet_ledger(driver_id,created_at);
INSERT OR IGNORE INTO fare_rules VALUES('okada',250,120,300,150,datetime('now')),('keke',400,160,450,200,datetime('now'));
INSERT OR IGNORE INTO service_zones VALUES
('zone-ukana','Ukana Central Zone','Federal Poly Ukana, Ikot Ideh Market, Cottage Hospital axis',1,5.2860,7.6790,5.0),
('zone-ikot-ekpene','Ikot Ekpene Urban Zone','Raffia Plaza, Motor Park, State Poly & Four Corners',1,5.1840,7.7150,7.5),
('zone-essien-udim','Essien Udim Corridor','Afaha Ikot Ebak LGA Secretariat, Obo Annang Market',1,5.2500,7.6580,6.0),
('zone-poly-campus','Poly Campus Shuttle Zone','Local residential corridors & transit gates',1,5.2895,7.6840,2.5);
INSERT OR IGNORE INTO landmarks VALUES
('poly-gate','Federal Polytechnic Ukana (Main Gate)','Ukana Central',5.2891,7.6834,'campus'),
('poly-admin','Federal Poly Ukana Admin Complex','Ukana Central',5.2899,7.6848,'campus'),
('ukana-market','Ukana Ikot Ideh Market & Junction','Ukana Central',5.2815,7.6750,'market'),
('ukana-hospital','Ukana Cottage Hospital','Ukana Central',5.2840,7.6792,'hospital'),
('essien-udim-lga','Essien Udim LGA Secretariat (Afaha Ikot Ebak)','Essien Udim Corridor',5.2678,7.6482,'civic'),
('obo-annang','Obo Annang Central Market','Essien Udim Corridor',5.2340,7.6680,'market'),
('ikot-ekpene-plaza','Ikot Ekpene Plaza & Raffia City Market','Ikot Ekpene Urban',5.1832,7.7142,'market'),
('akwa-poly-junc','Akwa Ibom State Polytechnic Main Junction','Ikot Ekpene Urban',5.1950,7.7080,'campus'),
('ik-motor-park','Ikot Ekpene Central Motor Park','Ikot Ekpene Urban',5.1810,7.7115,'motor_park'),
('ik-general-hospital','General Hospital Ikot Ekpene','Ikot Ekpene Urban',5.1795,7.7210,'hospital'),
('four-corners','Four Corners Junction, Ikot Ekpene','Ikot Ekpene Urban',5.1860,7.7170,'junction'),
('obot-akara-junc','Obot Akara Highway Junction','Obot Akara Axis',5.2980,7.6150,'junction');
