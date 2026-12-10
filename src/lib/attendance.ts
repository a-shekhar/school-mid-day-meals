import type { MonthlyAttendanceEntry } from "@/types/mdm";
import {
  asPlainObject,
  isValidUuid,
  mapSupabaseTableError,
  type ValidationResult,
} from "@/lib/db-helpers";
import { isValidYearMonth } from "@/lib/items";

export interface MonthlyAttendanceRow {
  id: string;
  school_id: string;
  year_month: string;
  students_1_5: number;
  students_6_8: number;
  created_at: string;
  updated_at: string;
}

export const ATTENDANCE_SELECT_COLUMNS =
  "id, school_id, year_month, students_1_5, students_6_8, created_at, updated_at";

export function mapAttendanceRowToEntry(
  row: MonthlyAttendanceRow
): MonthlyAttendanceEntry {
  return {
    id: row.id,
    schoolId: row.school_id,
    yearMonth: row.year_month,
    students1To5: Number(row.students_1_5) || 0,
    students6To8: Number(row.students_6_8) || 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function readStudentCount(
  raw: unknown,
  label: string
): ValidationResult<number> {
  if (raw === undefined || raw === null || raw === "") {
    return { ok: true, data: 0 };
  }
  const num = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isInteger(num) || num < 0 || num > 10_000_000) {
    return {
      ok: false,
      error: `${label} must be a whole number between 0 and 1,00,00,000.`,
    };
  }
  return { ok: true, data: num };
}

export function validateUpsertAttendancePayload(
  body: unknown
): ValidationResult<MonthlyAttendanceEntry> {
  const obj = asPlainObject(body);
  if (!obj) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  if (typeof obj.schoolId !== "string" || !isValidUuid(obj.schoolId)) {
    return { ok: false, error: "A valid schoolId (UUID) is required." };
  }

  if (typeof obj.yearMonth !== "string" || !isValidYearMonth(obj.yearMonth)) {
    return { ok: false, error: "yearMonth must be in YYYY-MM format." };
  }

  const students1To5 = readStudentCount(
    obj.students1To5,
    "Class 1–5 attendance"
  );
  if (!students1To5.ok) return students1To5;

  const students6To8 = readStudentCount(
    obj.students6To8,
    "Class 6–8 attendance"
  );
  if (!students6To8.ok) return students6To8;

  return {
    ok: true,
    data: {
      schoolId: obj.schoolId.trim(),
      yearMonth: obj.yearMonth.trim(),
      students1To5: students1To5.data,
      students6To8: students6To8.data,
    },
  };
}

export function mapSupabaseAttendanceError(
  error: { code?: string; message?: string },
  keyMode: "service_role" | "anon",
  schema = "school"
): { status: number; message: string; code?: string } {
  if (error.code === "23503") {
    return {
      status: 400,
      code: "INVALID_SCHOOL_REFERENCE",
      message: "Referenced school does not exist in Supabase.",
    };
  }
  return mapSupabaseTableError(error, keyMode, schema, {
    tableName: "monthly_attendance",
    migrationFile: "supabase/migrations/005_create_monthly_attendance.sql",
    duplicateCode: "DUPLICATE_ATTENDANCE",
    duplicateMessage:
      "Monthly attendance for this school and month already exists.",
  });
}
