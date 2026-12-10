-- School Mid-Day Meal (MDM) Billing Suite
-- Migration 003: Master MDM items and dynamic vendor/month item rates inside `school` schema
--
-- Safely re-applicable (idempotent) on `school.mdm_items` and `school.vendor_item_rates`.
-- Run via:
--   supabase db query --remote --yes -f supabase/migrations/003_create_item_rates.sql

CREATE SCHEMA IF NOT EXISTS school;

CREATE TABLE IF NOT EXISTS school.mdm_items (
  id TEXT PRIMARY KEY CHECK (id ~ '^[A-Za-z0-9_-]{2,64}$'),
  sl_no INTEGER NOT NULL CHECK (sl_no >= 1),
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 1),
  hindi_name TEXT NOT NULL DEFAULT '',
  hsn_sac TEXT NOT NULL DEFAULT '',
  unit TEXT NOT NULL DEFAULT 'KGS' CHECK (unit IN ('KGS', 'PCS')),
  gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (gst_rate >= 0 AND gst_rate <= 100),
  default_rate NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (default_rate >= 0),
  is_govt_supplied BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS mdm_items_active_sl_idx
  ON school.mdm_items (is_active, sl_no ASC, name ASC);

CREATE TABLE IF NOT EXISTS school.vendor_item_rates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id UUID NULL REFERENCES school.vendors(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES school.mdm_items(id) ON DELETE CASCADE,
  year_month TEXT NOT NULL DEFAULT ''
    CHECK (year_month = '' OR year_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  rate NUMERIC(12, 2) NOT NULL CHECK (rate >= 0),
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Separate unique indexes so NULL vendor_id (global monthly overrides) stays unique per item & month
DROP INDEX IF EXISTS school.vendor_item_rates_vendor_uidx;
CREATE UNIQUE INDEX vendor_item_rates_vendor_uidx
  ON school.vendor_item_rates (vendor_id, item_id, year_month)
  WHERE vendor_id IS NOT NULL;

DROP INDEX IF EXISTS school.vendor_item_rates_global_month_uidx;
CREATE UNIQUE INDEX vendor_item_rates_global_month_uidx
  ON school.vendor_item_rates (item_id, year_month)
  WHERE vendor_id IS NULL;

CREATE INDEX IF NOT EXISTS vendor_item_rates_lookup_idx
  ON school.vendor_item_rates (vendor_id, year_month, item_id);

-- Auto-maintain updated_at on updates
CREATE OR REPLACE FUNCTION school.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_mdm_items_updated_at ON school.mdm_items;
CREATE TRIGGER trg_mdm_items_updated_at
  BEFORE UPDATE ON school.mdm_items
  FOR EACH ROW
  EXECUTE FUNCTION school.set_updated_at();

DROP TRIGGER IF EXISTS trg_vendor_item_rates_updated_at ON school.vendor_item_rates;
CREATE TRIGGER trg_vendor_item_rates_updated_at
  BEFORE UPDATE ON school.vendor_item_rates
  FOR EACH ROW
  EXECUTE FUNCTION school.set_updated_at();

-- Seed default Bihar PM POSHAN item catalogue if missing (never overwrites edited rates)
INSERT INTO school.mdm_items (
  id, sl_no, name, hindi_name, hsn_sac, unit, gst_rate, default_rate, is_govt_supplied
) VALUES
  ('i-pulses', 1, 'MIX PULSES', 'दाल (मिक्स)', '0713', 'KGS', 0, 120, false),
  ('i-chana', 2, 'CHANA', 'लाल चना', '0713', 'KGS', 0, 70, false),
  ('i-soya', 3, 'SOYABEAN CHUNKS', 'सोयाबीन बड़ी', '2106100', 'KGS', 5, 105, false),
  ('i-potato', 4, 'POTATO', 'आलू', '0701', 'KGS', 0, 20, false),
  ('i-onion', 5, 'ONION', 'प्याज', '704', 'KGS', 0, 20, false),
  ('i-veg', 6, 'GREEN VEGETABLE', 'हरी मौसमी सब्जी', '0704', 'KGS', 0, 25, false),
  ('i-oil', 7, 'MUSTARD OIL', 'सरसों तेल', '1514912', 'KGS', 5, 152, false),
  ('i-salt', 8, 'SALT', 'नमक', '910', 'KGS', 0, 20, false),
  ('i-egg', 9, 'EGG/FRUIT', 'अंडा / मौसमी फल', '0704', 'PCS', 0, 6, false),
  ('i-fuel', 10, 'LPG/LOG WOOD', 'रसोई गैस / जलावन', '4401', 'KGS', 0, 15, false),
  ('i-spice', 11, 'SPICE', 'मसाला', '0910', 'KGS', 0, 200, false),
  ('i-rice', 12, 'RICE (CHAWAL)', 'चावल (सरकारी आवंटन)', '1006', 'KGS', 0, 0, true)
ON CONFLICT (id) DO NOTHING;

-- Enable RLS so direct anonymous client access is blocked;
-- Next.js server API routes use SUPABASE_SERVICE_ROLE_KEY.
ALTER TABLE school.mdm_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE school.vendor_item_rates ENABLE ROW LEVEL SECURITY;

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
