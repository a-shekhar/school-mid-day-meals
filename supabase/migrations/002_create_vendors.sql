-- School Mid-Day Meal (MDM) Billing Suite
-- Migration 002: Vendors master table inside the `school` schema (with soft-delete support, no seed rows)
--
-- Safely re-applicable (idempotent) on `school.vendors`.
-- Run via:
--   supabase db query --remote --yes -f supabase/migrations/002_create_vendors.sql

CREATE SCHEMA IF NOT EXISTS school;

CREATE TABLE IF NOT EXISTS school.vendors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  address TEXT NOT NULL DEFAULT '',
  gstin TEXT NULL CHECK (gstin IS NULL OR char_length(trim(gstin)) >= 3),
  state_name TEXT NOT NULL DEFAULT 'Bihar',
  state_code TEXT NOT NULL DEFAULT '10',
  bank_account_holder TEXT NOT NULL DEFAULT '',
  bank_name TEXT NOT NULL DEFAULT '',
  bank_account_no TEXT NOT NULL DEFAULT '',
  branch_ifsc TEXT NOT NULL DEFAULT '',
  mobile TEXT NOT NULL DEFAULT '',
  invoice_prefix TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  deleted_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enforce unique GSTIN only among active (non-deleted) vendors that provide one
DROP INDEX IF EXISTS school.vendors_gstin_active_uidx;
CREATE UNIQUE INDEX vendors_gstin_active_uidx
  ON school.vendors (gstin)
  WHERE is_active = true
    AND gstin IS NOT NULL
    AND char_length(trim(gstin)) > 0;

-- Fast listing by active status and creation time
CREATE INDEX IF NOT EXISTS vendors_active_created_idx
  ON school.vendors (is_active, created_at DESC);

-- Auto-maintain updated_at on updates
CREATE OR REPLACE FUNCTION school.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_vendors_updated_at ON school.vendors;
CREATE TRIGGER trg_vendors_updated_at
  BEFORE UPDATE ON school.vendors
  FOR EACH ROW
  EXECUTE FUNCTION school.set_updated_at();

-- Enable RLS so direct anonymous client access is blocked;
-- Next.js server API routes use SUPABASE_SERVICE_ROLE_KEY.
ALTER TABLE school.vendors ENABLE ROW LEVEL SECURITY;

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
