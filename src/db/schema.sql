-- Schema for the Intelligent Industrial Maintenance Agent
-- Requires PostgreSQL 13+ for built-in gen_random_uuid().

CREATE TABLE IF NOT EXISTS complaints (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    complaint TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('Electrical', 'Mechanical', 'Sensor', 'Unknown')),
    priority TEXT NOT NULL CHECK (priority IN ('Low', 'Medium', 'High')),
    reason TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Optional index to support listing/sorting recent complaints efficiently
CREATE INDEX IF NOT EXISTS idx_complaints_created_at ON complaints (created_at DESC);
