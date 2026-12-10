-- School Mid-Day Meal (MDM) Billing Suite
-- Migration 005: Monthly student attendance entries inside the `school` schema
--
-- Safely re-applicable (idempotent) on `school.monthly_attendance`.
-- Requires Migration 001 (`school.schools`).
-- Run via:
--   supabase db query --remote --yes -f supabase/migrations/005_create_monthly_attendance.sql

CREATE SCHEMA IF NOT EXISTS school;

CREATE TABLE IF NOT EXISTS school.monthly_attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES school.schools(id) ON DELETE CASCADE,
  year_month TEXT NOT NULL CHECK (year_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  students_1_5 INTEGER NOT NULL DEFAULT 0 CHECK (students_1_5 >= 0),
  students_6_8 INTEGER NOT NULL DEFAULT 0 CHECK (students_6_8 >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One attendance summary row per (school, month)
DROP INDEX IF EXISTS school.monthly_attendance_school_month_uidx;
CREATE UNIQUE INDEX monthly_attendance_school_month_uidx
  ON school.monthly_attendance (school_id, year_month);

CREATE INDEX IF NOT EXISTS monthly_attendance_month_idx
  ON school.monthly_attendance (year_month DESC, updated_at DESC);

-- Auto-maintain updated_at on updates
CREATE OR REPLACE FUNCTION school.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_monthly_attendance_updated_at ON school.monthly_attendance;
CREATE TRIGGER trg_monthly_attendance_updated_at
  BEFORE UPDATE ON school.monthly_attendance
  FOR EACH ROW
  EXECUTE FUNCTION school.set_updated_at();

-- Enable RLS so direct anonymous client access is blocked;
-- Next.js server API routes use SUPABASE_SERVICE_ROLE_KEY.
ALTER TABLE school.monthly_attendance ENABLE ROW LEVEL SECURITY;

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
