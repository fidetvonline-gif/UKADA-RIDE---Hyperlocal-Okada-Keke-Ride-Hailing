-- Runtime ensure() also creates these idempotently for Pages deploys.
CREATE TABLE IF NOT EXISTS promo_codes(code TEXT PRIMARY KEY,amount INTEGER NOT NULL,max_uses INTEGER NOT NULL DEFAULT 100,used INTEGER NOT NULL DEFAULT 0,expires_at TEXT,active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS notifications(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,title TEXT NOT NULL,body TEXT NOT NULL,read_at TEXT,created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS blocked_drivers(passenger_id TEXT NOT NULL,driver_id TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT (datetime('now')),PRIMARY KEY(passenger_id,driver_id));
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
