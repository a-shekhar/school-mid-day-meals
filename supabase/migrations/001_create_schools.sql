-- School Mid-Day Meal (MDM) Billing Suite
-- Migration 001: Schools master table inside the `school` schema (with soft-delete support)
--
-- Safely re-applicable (idempotent) on an existing `school.schools` table.
-- Run this in Supabase SQL Editor or via:
--   supabase db query --remote --yes -f supabase/migrations/001_create_schools.sql
-- Also ensure `school` is added under Supabase Dashboard -> Project Settings -> Data API -> Exposed schemas.

CREATE SCHEMA IF NOT EXISTS school;

CREATE TABLE IF NOT EXISTS school.schools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  udise_code TEXT NULL CHECK (udise_code IS NULL OR char_length(trim(udise_code)) >= 3),
  block_name TEXT NOT NULL CHECK (char_length(trim(block_name)) >= 1),
  district TEXT NOT NULL CHECK (char_length(trim(district)) >= 1),
  school_type TEXT NOT NULL DEFAULT 'INDIVIDUAL'
    CHECK (school_type IN ('INDIVIDUAL', 'KMS_BLOCK')),
  headmaster_name TEXT NOT NULL DEFAULT '',
  secretary_name TEXT NOT NULL DEFAULT '',
  enrolled_1_5 INTEGER NOT NULL DEFAULT 0 CHECK (enrolled_1_5 >= 0),
  enrolled_6_8 INTEGER NOT NULL DEFAULT 0 CHECK (enrolled_6_8 >= 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  deleted_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Keep script safely re-applicable if table already existed with required udise_code
ALTER TABLE school.schools
  ALTER COLUMN udise_code DROP NOT NULL;

ALTER TABLE school.schools
  DROP CONSTRAINT IF EXISTS schools_udise_code_check;

ALTER TABLE school.schools
  ADD CONSTRAINT schools_udise_code_check
  CHECK (udise_code IS NULL OR char_length(trim(udise_code)) >= 3);

-- Enforce unique UDISE codes only among active (non-deleted) schools that provide one
DROP INDEX IF EXISTS school.schools_udise_active_uidx;
CREATE UNIQUE INDEX schools_udise_active_uidx
  ON school.schools (udise_code)
  WHERE is_active = true
    AND udise_code IS NOT NULL
    AND char_length(trim(udise_code)) > 0;

-- Fast listing by active status and creation time
CREATE INDEX IF NOT EXISTS schools_active_created_idx
  ON school.schools (is_active, created_at DESC);

-- Auto-maintain updated_at on updates
CREATE OR REPLACE FUNCTION school.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_schools_updated_at ON school.schools;
CREATE TRIGGER trg_schools_updated_at
  BEFORE UPDATE ON school.schools
  FOR EACH ROW
  EXECUTE FUNCTION school.set_updated_at();

-- Enable RLS so direct anonymous client access is blocked;
-- Next.js server API routes use SUPABASE_SERVICE_ROLE_KEY.
ALTER TABLE school.schools ENABLE ROW LEVEL SECURITY;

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
