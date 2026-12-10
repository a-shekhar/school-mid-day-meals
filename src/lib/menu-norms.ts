import type {
  MenuNormRule,
  MenuNormRuleInput,
  NormWeekday,
} from "@/types/mdm";
import {
  asPlainObject,
  mapSupabaseTableError,
  type ValidationResult,
} from "@/lib/db-helpers";
import { isValidItemId } from "@/lib/items";

export interface MenuNormRow {
  id: string;
  weekday: string;
  item_id: string;
  grams_or_qty_1_5: number | string;
  grams_or_qty_6_8: number | string;
  unit: string;
  created_at: string;
  updated_at: string;
}

export const MENU_NORM_SELECT_COLUMNS =
  "id, weekday, item_id, grams_or_qty_1_5, grams_or_qty_6_8, unit, created_at, updated_at";

const VALID_WEEKDAYS: NormWeekday[] = [
  "MON",
  "TUE",
  "WED",
  "THU",
  "FRI",
  "SAT",
  "ALL",
];

const NORM_ID_REGEX = /^[A-Za-z0-9_-]{2,64}$/;

export function isValidNormId(value: string): boolean {
  return NORM_ID_REGEX.test(value.trim());
}

export function mapMenuNormRowToRule(row: MenuNormRow): MenuNormRule {
  const weekday = VALID_WEEKDAYS.includes(row.weekday as NormWeekday)
    ? (row.weekday as NormWeekday)
    : "ALL";
  return {
    id: row.id,
    weekday,
    itemId: row.item_id,
    gramsOrQty1To5: Number(row.grams_or_qty_1_5) || 0,
    gramsOrQty6To8: Number(row.grams_or_qty_6_8) || 0,
    unit: row.unit === "PCS" ? "PCS" : "G",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function readNormWeekday(raw: unknown): ValidationResult<NormWeekday> {
  if (typeof raw === "string" && VALID_WEEKDAYS.includes(raw as NormWeekday)) {
    return { ok: true, data: raw as NormWeekday };
  }
  return {
    ok: false,
    error: "Weekday must be MON, TUE, WED, THU, FRI, SAT, or ALL.",
  };
}

function readNormUnit(raw: unknown): ValidationResult<"G" | "PCS"> {
  if (raw === "G" || raw === "PCS") {
    return { ok: true, data: raw };
  }
  return { ok: false, error: "Norm unit must be G or PCS." };
}

function readNormQuantity(
  raw: unknown,
  label: string
): ValidationResult<number> {
  if (raw === undefined || raw === null || raw === "") {
    return { ok: false, error: `${label} is required.` };
  }
  const num = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(num) || num < 0 || num > 100_000) {
    return {
      ok: false,
      error: `${label} must be between 0 and 100,000.`,
    };
  }
  return { ok: true, data: Math.round(num * 1000) / 1000 };
}

export function buildMenuNormId(weekday: NormWeekday, itemId: string): string {
  const cleanItem = itemId
    .trim()
    .toLowerCase()
    .replace(/^i-/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `n-${weekday.toLowerCase()}-${cleanItem || "item"}-${suffix}`;
}

export function validateCreateMenuNormPayload(
  body: unknown
): ValidationResult<MenuNormRuleInput> {
  const obj = asPlainObject(body);
  if (!obj) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  let customId: string | undefined;
  if ("id" in obj && obj.id !== undefined && obj.id !== null && obj.id !== "") {
    if (typeof obj.id !== "string" || !isValidNormId(obj.id)) {
      return {
        ok: false,
        error:
          "Rule ID must be 2–64 characters (letters, digits, hyphens, underscores).",
      };
    }
    customId = obj.id.trim();
  }

  const weekday = readNormWeekday(obj.weekday);
  if (!weekday.ok) return weekday;

  if (typeof obj.itemId !== "string" || !isValidItemId(obj.itemId)) {
    return { ok: false, error: "A valid itemId is required." };
  }

  const g15 = readNormQuantity(obj.gramsOrQty1To5 ?? 0, "Class 1–5 quantity");
  if (!g15.ok) return g15;

  const g68 = readNormQuantity(obj.gramsOrQty6To8 ?? 0, "Class 6–8 quantity");
  if (!g68.ok) return g68;

  const unit = readNormUnit(obj.unit ?? "G");
  if (!unit.ok) return unit;

  return {
    ok: true,
    data: {
      id: customId,
      weekday: weekday.data,
      itemId: obj.itemId.trim(),
      gramsOrQty1To5: g15.data,
      gramsOrQty6To8: g68.data,
      unit: unit.data,
    },
  };
}

export interface MenuNormUpdatePayload {
  gramsOrQty1To5?: number;
  gramsOrQty6To8?: number;
  unit?: "G" | "PCS";
}

export function validateUpdateMenuNormPayload(
  body: unknown
): ValidationResult<MenuNormUpdatePayload> {
  const obj = asPlainObject(body);
  if (!obj) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  const patch: MenuNormUpdatePayload = {};

  if ("gramsOrQty1To5" in obj) {
    const g15 = readNormQuantity(obj.gramsOrQty1To5, "Class 1–5 quantity");
    if (!g15.ok) return g15;
    patch.gramsOrQty1To5 = g15.data;
  }

  if ("gramsOrQty6To8" in obj) {
    const g68 = readNormQuantity(obj.gramsOrQty6To8, "Class 6–8 quantity");
    if (!g68.ok) return g68;
    patch.gramsOrQty6To8 = g68.data;
  }

  if ("unit" in obj) {
    const unit = readNormUnit(obj.unit);
    if (!unit.ok) return unit;
    patch.unit = unit.data;
  }

  if (Object.keys(patch).length === 0) {
    return { ok: false, error: "No valid fields provided to update." };
  }

  return { ok: true, data: patch };
}

export function menuNormPatchToDbColumns(
  patch: MenuNormUpdatePayload
): Record<string, unknown> {
  const dbPatch: Record<string, unknown> = {};
  if (patch.gramsOrQty1To5 !== undefined) {
    dbPatch.grams_or_qty_1_5 = patch.gramsOrQty1To5;
  }
  if (patch.gramsOrQty6To8 !== undefined) {
    dbPatch.grams_or_qty_6_8 = patch.gramsOrQty6To8;
  }
  if (patch.unit !== undefined) {
    dbPatch.unit = patch.unit;
  }
  return dbPatch;
}

export function mapSupabaseMenuNormError(
  error: { code?: string; message?: string },
  keyMode: "service_role" | "anon",
  schema = "school"
): { status: number; message: string; code?: string } {
  if (error.code === "23503") {
    return {
      status: 400,
      code: "INVALID_ITEM_REFERENCE",
      message: "Referenced item does not exist in Supabase.",
    };
  }
  return mapSupabaseTableError(error, keyMode, schema, {
    tableName: "menu_norms",
    migrationFile: "supabase/migrations/004_create_menu_norms.sql",
    duplicateCode: "DUPLICATE_MENU_NORM",
    duplicateMessage: "A menu norm rule for this weekday and item already exists.",
  });
}
