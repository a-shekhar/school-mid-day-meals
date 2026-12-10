import type { School, SchoolInput, SchoolType } from "@/types/mdm";
import {
  asPlainObject,
  isValidUuid,
  mapSupabaseTableError,
  readOptionalText,
  readRequiredText,
  type ValidationResult,
} from "@/lib/db-helpers";

export { isValidUuid, type ValidationResult };

export interface SchoolRow {
  id: string;
  name: string;
  udise_code: string | null;
  block_name: string;
  district: string;
  school_type: string;
  headmaster_name: string;
  secretary_name: string;
  enrolled_1_5: number;
  enrolled_6_8: number;
  is_active: boolean;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export const SCHOOL_SELECT_COLUMNS =
  "id, name, udise_code, block_name, district, school_type, headmaster_name, secretary_name, enrolled_1_5, enrolled_6_8, is_active, deleted_at, created_at, updated_at";

const UDISE_REGEX = /^[A-Za-z0-9_-]{3,20}$/;

export function mapSchoolRowToSchool(row: SchoolRow): School {
  const schoolType: SchoolType =
    row.school_type === "KMS_BLOCK" ? "KMS_BLOCK" : "INDIVIDUAL";

  return {
    id: row.id,
    name: row.name,
    udiseCode: row.udise_code ?? "",
    blockName: row.block_name,
    district: row.district,
    schoolType,
    headmasterName: row.headmaster_name ?? "",
    secretaryName: row.secretary_name ?? "",
    enrolled1To5: Number(row.enrolled_1_5) || 0,
    enrolled6To8: Number(row.enrolled_6_8) || 0,
    isActive: row.is_active,
    deletedAt: row.deleted_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function readEnrollmentCount(
  obj: Record<string, unknown>,
  key: string,
  label: string
): ValidationResult<number> {
  const raw = obj[key];
  if (raw === undefined || raw === null || raw === "") {
    return { ok: true, data: 0 };
  }
  const num = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isInteger(num) || num < 0 || num > 100000) {
    return {
      ok: false,
      error: `${label} must be a whole number between 0 and 100,000.`,
    };
  }
  return { ok: true, data: num };
}

function readSchoolType(raw: unknown): ValidationResult<SchoolType> {
  if (raw === "INDIVIDUAL" || raw === "KMS_BLOCK") {
    return { ok: true, data: raw };
  }
  return {
    ok: false,
    error: "School type must be INDIVIDUAL or KMS_BLOCK.",
  };
}

export function validateCreateSchoolPayload(
  body: unknown
): ValidationResult<SchoolInput> {
  const obj = asPlainObject(body);
  if (!obj) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  const name = readRequiredText(obj, "name", "School name", 2, 160);
  if (!name.ok) return name;

  const udiseCode = readOptionalText(obj, "udiseCode", "UDISE code", 20);
  if (!udiseCode.ok) return udiseCode;
  if (udiseCode.data && !UDISE_REGEX.test(udiseCode.data)) {
    return {
      ok: false,
      error:
        "UDISE code must be 3–20 characters (letters, digits, hyphens, or underscores).",
    };
  }

  const blockName = readRequiredText(obj, "blockName", "Block name", 1, 100);
  if (!blockName.ok) return blockName;

  const district = readRequiredText(obj, "district", "District", 1, 100);
  if (!district.ok) return district;

  const schoolType = readSchoolType(obj.schoolType ?? "INDIVIDUAL");
  if (!schoolType.ok) return schoolType;

  const headmasterName = readOptionalText(
    obj,
    "headmasterName",
    "Headmaster name",
    160
  );
  if (!headmasterName.ok) return headmasterName;

  const secretaryName = readOptionalText(
    obj,
    "secretaryName",
    "Secretary name",
    160
  );
  if (!secretaryName.ok) return secretaryName;

  const enrolled1To5 = readEnrollmentCount(
    obj,
    "enrolled1To5",
    "Class 1–5 enrollment"
  );
  if (!enrolled1To5.ok) return enrolled1To5;

  const enrolled6To8 = readEnrollmentCount(
    obj,
    "enrolled6To8",
    "Class 6–8 enrollment"
  );
  if (!enrolled6To8.ok) return enrolled6To8;

  return {
    ok: true,
    data: {
      name: name.data,
      udiseCode: udiseCode.data,
      blockName: blockName.data,
      district: district.data,
      schoolType: schoolType.data,
      headmasterName: headmasterName.data,
      secretaryName: secretaryName.data,
      enrolled1To5: enrolled1To5.data,
      enrolled6To8: enrolled6To8.data,
    },
  };
}

export interface SchoolUpdatePayload extends Partial<SchoolInput> {
  isActive?: boolean;
}

export function validateUpdateSchoolPayload(
  body: unknown
): ValidationResult<SchoolUpdatePayload> {
  const obj = asPlainObject(body);
  if (!obj) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  const patch: SchoolUpdatePayload = {};

  if ("name" in obj) {
    const name = readRequiredText(obj, "name", "School name", 2, 160);
    if (!name.ok) return name;
    patch.name = name.data;
  }

  if ("udiseCode" in obj) {
    const udiseCode = readOptionalText(obj, "udiseCode", "UDISE code", 20);
    if (!udiseCode.ok) return udiseCode;
    if (udiseCode.data && !UDISE_REGEX.test(udiseCode.data)) {
      return {
        ok: false,
        error:
          "UDISE code must be 3–20 characters (letters, digits, hyphens, or underscores).",
      };
    }
    patch.udiseCode = udiseCode.data;
  }

  if ("blockName" in obj) {
    const blockName = readRequiredText(obj, "blockName", "Block name", 1, 100);
    if (!blockName.ok) return blockName;
    patch.blockName = blockName.data;
  }

  if ("district" in obj) {
    const district = readRequiredText(obj, "district", "District", 1, 100);
    if (!district.ok) return district;
    patch.district = district.data;
  }

  if ("schoolType" in obj) {
    const schoolType = readSchoolType(obj.schoolType);
    if (!schoolType.ok) return schoolType;
    patch.schoolType = schoolType.data;
  }

  if ("headmasterName" in obj) {
    const headmasterName = readOptionalText(
      obj,
      "headmasterName",
      "Headmaster name",
      160
    );
    if (!headmasterName.ok) return headmasterName;
    patch.headmasterName = headmasterName.data;
  }

  if ("secretaryName" in obj) {
    const secretaryName = readOptionalText(
      obj,
      "secretaryName",
      "Secretary name",
      160
    );
    if (!secretaryName.ok) return secretaryName;
    patch.secretaryName = secretaryName.data;
  }

  if ("enrolled1To5" in obj) {
    const enrolled1To5 = readEnrollmentCount(
      obj,
      "enrolled1To5",
      "Class 1–5 enrollment"
    );
    if (!enrolled1To5.ok) return enrolled1To5;
    patch.enrolled1To5 = enrolled1To5.data;
  }

  if ("enrolled6To8" in obj) {
    const enrolled6To8 = readEnrollmentCount(
      obj,
      "enrolled6To8",
      "Class 6–8 enrollment"
    );
    if (!enrolled6To8.ok) return enrolled6To8;
    patch.enrolled6To8 = enrolled6To8.data;
  }

  if ("isActive" in obj) {
    if (typeof obj.isActive !== "boolean") {
      return { ok: false, error: "isActive must be a boolean." };
    }
    patch.isActive = obj.isActive;
  }

  if (Object.keys(patch).length === 0) {
    return { ok: false, error: "No valid fields provided to update." };
  }

  return { ok: true, data: patch };
}

export function schoolPatchToDbColumns(
  patch: SchoolUpdatePayload
): Record<string, unknown> {
  const dbPatch: Record<string, unknown> = {};

  if (patch.name !== undefined) dbPatch.name = patch.name;
  if (patch.udiseCode !== undefined) {
    const trimmed = patch.udiseCode.trim();
    dbPatch.udise_code = trimmed ? trimmed : null;
  }
  if (patch.blockName !== undefined) dbPatch.block_name = patch.blockName;
  if (patch.district !== undefined) dbPatch.district = patch.district;
  if (patch.schoolType !== undefined) dbPatch.school_type = patch.schoolType;
  if (patch.headmasterName !== undefined) {
    dbPatch.headmaster_name = patch.headmasterName;
  }
  if (patch.secretaryName !== undefined) {
    dbPatch.secretary_name = patch.secretaryName;
  }
  if (patch.enrolled1To5 !== undefined) {
    dbPatch.enrolled_1_5 = patch.enrolled1To5;
  }
  if (patch.enrolled6To8 !== undefined) {
    dbPatch.enrolled_6_8 = patch.enrolled6To8;
  }
  if (patch.isActive !== undefined) {
    dbPatch.is_active = patch.isActive;
    dbPatch.deleted_at = patch.isActive ? null : new Date().toISOString();
  }

  return dbPatch;
}

export function mapSupabaseSchoolError(
  error: { code?: string; message?: string },
  keyMode: "service_role" | "anon",
  schema = "school"
): { status: number; message: string; code?: string } {
  return mapSupabaseTableError(error, keyMode, schema, {
    tableName: "schools",
    migrationFile: "supabase/migrations/001_create_schools.sql",
    duplicateCode: "DUPLICATE_UDISE",
    duplicateMessage: "An active school with this UDISE code already exists.",
  });
}
