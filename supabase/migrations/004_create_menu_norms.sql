-- School Mid-Day Meal (MDM) Billing Suite
-- Migration 004: Menu grammage norms inside the `school` schema
--
-- Safely re-applicable (idempotent) on `school.menu_norms`.
-- Requires Migration 003 (`school.mdm_items`).
-- Run via:
--   supabase db query --remote --yes -f supabase/migrations/004_create_menu_norms.sql

CREATE SCHEMA IF NOT EXISTS school;

CREATE TABLE IF NOT EXISTS school.menu_norms (
  id TEXT PRIMARY KEY CHECK (id ~ '^[A-Za-z0-9_-]{2,64}$'),
  weekday TEXT NOT NULL CHECK (weekday IN ('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'ALL')),
  item_id TEXT NOT NULL REFERENCES school.mdm_items(id) ON DELETE CASCADE,
  grams_or_qty_1_5 NUMERIC(10, 3) NOT NULL DEFAULT 0 CHECK (grams_or_qty_1_5 >= 0),
  grams_or_qty_6_8 NUMERIC(10, 3) NOT NULL DEFAULT 0 CHECK (grams_or_qty_6_8 >= 0),
  unit TEXT NOT NULL DEFAULT 'G' CHECK (unit IN ('G', 'PCS')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One norm rule per (weekday, item)
DROP INDEX IF EXISTS school.menu_norms_weekday_item_uidx;
CREATE UNIQUE INDEX menu_norms_weekday_item_uidx
  ON school.menu_norms (weekday, item_id);

CREATE INDEX IF NOT EXISTS menu_norms_weekday_idx
  ON school.menu_norms (weekday, item_id);

-- Auto-maintain updated_at on updates
CREATE OR REPLACE FUNCTION school.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_menu_norms_updated_at ON school.menu_norms;
CREATE TRIGGER trg_menu_norms_updated_at
  BEFORE UPDATE ON school.menu_norms
  FOR EACH ROW
  EXECUTE FUNCTION school.set_updated_at();

-- Seed Bihar PM POSHAN menu norms if missing (never overwrites edited rules)
INSERT INTO school.menu_norms (
  id, weekday, item_id, grams_or_qty_1_5, grams_or_qty_6_8, unit
)
SELECT v.id, v.weekday, v.item_id, v.g15, v.g68, v.unit
FROM (
  VALUES
    ('n-mon-dal',   'MON', 'i-pulses', 20::numeric,  30::numeric,   'G'),
    ('n-mon-veg',   'MON', 'i-veg',    50::numeric,  75::numeric,   'G'),
    ('n-tue-soya',  'TUE', 'i-soya',   30::numeric,  50::numeric,   'G'),
    ('n-tue-pot',   'TUE', 'i-potato', 10::numeric,  25::numeric,   'G'),
    ('n-wed-chana', 'WED', 'i-chana',  40::numeric,  60::numeric,   'G'),
    ('n-wed-pot',   'WED', 'i-potato', 10::numeric,  15::numeric,   'G'),
    ('n-thu-dal',   'THU', 'i-pulses', 20::numeric,  30::numeric,   'G'),
    ('n-thu-veg',   'THU', 'i-veg',    50::numeric,  75::numeric,   'G'),
    ('n-fri-chana', 'FRI', 'i-chana',  40::numeric,  60::numeric,   'G'),
    ('n-fri-pot',   'FRI', 'i-potato', 10::numeric,  15::numeric,   'G'),
    ('n-fri-egg',   'FRI', 'i-egg',     1::numeric,   1::numeric, 'PCS'),
    ('n-sat-veg',   'SAT', 'i-veg',    20::numeric,  30::numeric,   'G'),
    ('n-sat-pot',   'SAT', 'i-potato', 50::numeric,  75::numeric,   'G'),
    ('n-all-rice',  'ALL', 'i-rice',  100::numeric, 150::numeric,   'G'),
    ('n-all-onion', 'ALL', 'i-onion',   5::numeric, 7.5::numeric,   'G'),
    ('n-all-oil',   'ALL', 'i-oil',     5::numeric, 7.5::numeric,   'G'),
    ('n-all-salt',  'ALL', 'i-salt',    3::numeric, 4.5::numeric,   'G'),
    ('n-all-fuel',  'ALL', 'i-fuel',   80::numeric, 120::numeric,   'G'),
    ('n-all-spice', 'ALL', 'i-spice', 2.5::numeric, 3.75::numeric,  'G')
) AS v(id, weekday, item_id, g15, g68, unit)
WHERE EXISTS (
  SELECT 1 FROM school.mdm_items m WHERE m.id = v.item_id
)
ON CONFLICT DO NOTHING;

-- Enable RLS so direct anonymous client access is blocked;
-- Next.js server API routes use SUPABASE_SERVICE_ROLE_KEY.
ALTER TABLE school.menu_norms ENABLE ROW LEVEL SECURITY;

-- Grant schema usage and service_role access for Supabase PostgREST API
GRANT USAGE ON SCHEMA school TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA school TO service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA school TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA school TO service_role;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA school
  GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA school
  GRANT ALL ON ROUTINES TO service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA school
  GRANT ALL ON SEQUENCES TO service_role;

-- Refresh PostgREST schema cache
NOTIFY pgrst, 'reload schema';
