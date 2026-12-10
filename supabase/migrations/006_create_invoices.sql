-- School Mid-Day Meal (MDM) Billing Suite
-- Migration 006: Monthly GST tax invoices and line items inside the `school` schema
--
-- Safely re-applicable (idempotent) on `school.invoices` and `school.invoice_lines`.
-- Requires Migrations 001 (`school.schools`) and 002 (`school.vendors`).
-- Run via:
--   supabase db query --remote --yes -f supabase/migrations/006_create_invoices.sql

CREATE SCHEMA IF NOT EXISTS school;

CREATE TABLE IF NOT EXISTS school.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sl_no INTEGER NOT NULL CHECK (sl_no >= 1),
  invoice_date DATE NOT NULL DEFAULT CURRENT_DATE,
  year_month TEXT NULL CHECK (year_month IS NULL OR year_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  billing_month TEXT NOT NULL CHECK (char_length(trim(billing_month)) >= 1),
  period_label TEXT NOT NULL CHECK (char_length(trim(period_label)) >= 1),
  status TEXT NOT NULL DEFAULT 'ISSUED'
    CHECK (status IN ('DRAFT', 'ISSUED', 'PAID', 'CANCELLED')),
  calculation_mode TEXT NULL
    CHECK (calculation_mode IS NULL OR calculation_mode IN ('ATTENDANCE_TO_BILL', 'BUDGET_TO_ATTENDANCE')),
  target_budget NUMERIC(12, 2) NULL CHECK (target_budget IS NULL OR target_budget >= 0),
  remaining_balance NUMERIC(12, 2) NULL,
  total_students_1_5 INTEGER NULL CHECK (total_students_1_5 IS NULL OR total_students_1_5 >= 0),
  total_students_6_8 INTEGER NULL CHECK (total_students_6_8 IS NULL OR total_students_6_8 >= 0),
  rice_qty_kg NUMERIC(12, 3) NULL CHECK (rice_qty_kg IS NULL OR rice_qty_kg >= 0),
  include_rice_in_bill BOOLEAN NOT NULL DEFAULT false,
  weekday_split JSONB NULL,
  vendor_id UUID NOT NULL REFERENCES school.vendors(id) ON DELETE RESTRICT,
  school_id UUID NOT NULL REFERENCES school.schools(id) ON DELETE RESTRICT,
  vendor_snapshot JSONB NOT NULL,
  buyer_snapshot JSONB NOT NULL,
  tax_breakup JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  cgst_total NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (cgst_total >= 0),
  sgst_total NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (sgst_total >= 0),
  total_tax NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (total_tax >= 0),
  round_off NUMERIC(8, 2) NOT NULL DEFAULT 0,
  grand_total NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (grand_total >= 0),
  tax_amount_words TEXT NOT NULL DEFAULT '',
  amount_words TEXT NOT NULL DEFAULT '',
  passed_amount_note TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Unique sequential invoice serial number per vendor
DROP INDEX IF EXISTS school.invoices_vendor_sl_no_uidx;
CREATE UNIQUE INDEX invoices_vendor_sl_no_uidx
  ON school.invoices (vendor_id, sl_no);

CREATE INDEX IF NOT EXISTS invoices_created_idx
  ON school.invoices (invoice_date DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS invoices_school_month_idx
  ON school.invoices (school_id, year_month DESC);

CREATE TABLE IF NOT EXISTS school.invoice_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES school.invoices(id) ON DELETE CASCADE,
  sl_no INTEGER NOT NULL CHECK (sl_no >= 1),
  item_id TEXT NOT NULL CHECK (char_length(trim(item_id)) >= 1),
  description TEXT NOT NULL CHECK (char_length(trim(description)) >= 1),
  hsn_sac TEXT NOT NULL DEFAULT '',
  gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (gst_rate >= 0 AND gst_rate <= 100),
  qty NUMERIC(12, 3) NOT NULL DEFAULT 0 CHECK (qty >= 0),
  rate NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (rate >= 0),
  unit TEXT NOT NULL DEFAULT 'KGS',
  amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP INDEX IF EXISTS school.invoice_lines_invoice_sl_uidx;
CREATE UNIQUE INDEX invoice_lines_invoice_sl_uidx
  ON school.invoice_lines (invoice_id, sl_no);

CREATE INDEX IF NOT EXISTS invoice_lines_invoice_idx
  ON school.invoice_lines (invoice_id, sl_no ASC);

-- Auto-maintain updated_at on updates
CREATE OR REPLACE FUNCTION school.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_invoices_updated_at ON school.invoices;
CREATE TRIGGER trg_invoices_updated_at
  BEFORE UPDATE ON school.invoices
  FOR EACH ROW
  EXECUTE FUNCTION school.set_updated_at();

-- Enable RLS so direct anonymous client access is blocked;
-- Next.js server API routes use SUPABASE_SERVICE_ROLE_KEY.
ALTER TABLE school.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE school.invoice_lines ENABLE ROW LEVEL SECURITY;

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
