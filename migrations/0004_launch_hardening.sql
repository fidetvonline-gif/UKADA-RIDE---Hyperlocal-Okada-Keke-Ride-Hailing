ALTER TABLE trips ADD COLUMN passenger_note TEXT;
CREATE INDEX IF NOT EXISTS idx_trips_passenger_active ON trips(passenger_id,status);
CREATE INDEX IF NOT EXISTS idx_drivers_online_recent ON drivers(status,availability,last_location_update);
CREATE INDEX IF NOT EXISTS idx_complaints_open ON complaints(status,created_at);
