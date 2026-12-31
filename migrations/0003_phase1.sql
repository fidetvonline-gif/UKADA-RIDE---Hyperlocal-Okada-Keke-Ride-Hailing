-- UKADA Phase 1 columns (worker also ensures these at runtime).
ALTER TABLE trips ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'cash';
ALTER TABLE trips ADD COLUMN sos_at TEXT;
