import type {
  ItemRateOverride,
  ItemRateOverrideEntryInput,
  MdmItem,
  MdmItemInput,
} from "@/types/mdm";
import {
  asPlainObject,
  isValidUuid,
  mapSupabaseTableError,
  readOptionalText,
  readRequiredText,
  type ValidationResult,
} from "@/lib/db-helpers";

export { isValidUuid, type ValidationResult };

export interface MdmItemRow {
  id: string;
  sl_no: number;
  name: string;
  hindi_name: string;
  hsn_sac: string;
  unit: string;
  gst_rate: number | string;
  default_rate: number | string;
  is_govt_supplied: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface VendorItemRateRow {
  id: string;
  vendor_id: string | null;
  item_id: string;
  year_month: string;
  rate: number | string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export const ITEM_SELECT_COLUMNS =
  "id, sl_no, name, hindi_name, hsn_sac, unit, gst_rate, default_rate, is_govt_supplied, is_active, created_at, updated_at";

export const RATE_SELECT_COLUMNS =
  "id, vendor_id, item_id, year_month, rate, notes, created_at, updated_at";

export const ITEM_ID_REGEX = /^[A-Za-z0-9_-]{2,64}$/;
export const YEAR_MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isValidItemId(value: string): boolean {
  return ITEM_ID_REGEX.test(value.trim());
}

export function isValidYearMonth(value: string): boolean {
  return YEAR_MONTH_REGEX.test(value.trim());
}

export function mapItemRowToMdmItem(row: MdmItemRow): MdmItem {
  return {
    id: row.id,
    slNo: Number(row.sl_no) || 1,
    name: row.name,
    hindiName: row.hindi_name ?? "",
    hsnSac: row.hsn_sac ?? "",
    unit: row.unit === "PCS" ? "PCS" : "KGS",
    gstRate: Number(row.gst_rate) || 0,
    defaultRate: Number(row.default_rate) || 0,
    isGovtSupplied: Boolean(row.is_govt_supplied),
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapRateRowToOverride(
  row: VendorItemRateRow
): ItemRateOverride {
  return {
    id: row.id,
    vendorId: row.vendor_id ?? null,
    itemId: row.item_id,
    yearMonth: row.year_month ?? "",
    rate: Number(row.rate) || 0,
    notes: row.notes ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function readNonNegativeMoney(
  raw: unknown,
  label: string,
  max = 1_000_000
): ValidationResult<number> {
  if (raw === undefined || raw === null || raw === "") {
    return { ok: false, error: `${label} is required.` };
  }
  const num = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(num) || num < 0 || num > max) {
    return {
      ok: false,
      error: `${label} must be between 0 and ${max.toLocaleString("en-IN")}.`,
    };
  }
  return { ok: true, data: Math.round(num * 100) / 100 };
}

function readGstRate(raw: unknown): ValidationResult<number> {
  if (raw === undefined || raw === null || raw === "") {
    return { ok: true, data: 0 };
  }
  const num = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(num) || num < 0 || num > 100) {
    return {
      ok: false,
      error: "GST rate must be between 0 and 100.",
    };
  }
  return { ok: true, data: Math.round(num * 100) / 100 };
}

function readItemUnit(raw: unknown): ValidationResult<"KGS" | "PCS"> {
  if (raw === "KGS" || raw === "PCS") {
    return { ok: true, data: raw };
  }
  return { ok: false, error: "Unit must be KGS or PCS." };
}

function readOptionalSlNo(raw: unknown): ValidationResult<number | undefined> {
  if (raw === undefined || raw === null || raw === "") {
    return { ok: true, data: undefined };
  }
  const num = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isInteger(num) || num < 1 || num > 9999) {
    return {
      ok: false,
      error: "Serial number must be a whole number between 1 and 9,999.",
    };
  }
  return { ok: true, data: num };
}

export function buildItemIdSlug(name: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `i-${base || "item"}-${suffix}`;
}

export function validateCreateItemPayload(
  body: unknown
): ValidationResult<MdmItemInput> {
  const obj = asPlainObject(body);
  if (!obj) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  let customId: string | undefined;
  if ("id" in obj && obj.id !== undefined && obj.id !== null && obj.id !== "") {
    if (typeof obj.id !== "string" || !isValidItemId(obj.id)) {
      return {
        ok: false,
        error:
          "Item ID must be 2–64 characters (letters, digits, hyphens, underscores).",
      };
    }
    customId = obj.id.trim();
  }

  const slNo = readOptionalSlNo(obj.slNo);
  if (!slNo.ok) return slNo;

  const name = readRequiredText(obj, "name", "Item name", 1, 120);
  if (!name.ok) return name;

  const hindiName = readOptionalText(obj, "hindiName", "Hindi name", 120);
  if (!hindiName.ok) return hindiName;

  const hsnSac = readOptionalText(obj, "hsnSac", "HSN/SAC", 20);
  if (!hsnSac.ok) return hsnSac;

  const unit = readItemUnit(obj.unit ?? "KGS");
  if (!unit.ok) return unit;

  const gstRate = readGstRate(obj.gstRate ?? 0);
  if (!gstRate.ok) return gstRate;

  const defaultRate = readNonNegativeMoney(
    obj.defaultRate ?? 0,
    "Default rate"
  );
  if (!defaultRate.ok) return defaultRate;

  const isGovtSupplied =
    typeof obj.isGovtSupplied === "boolean" ? obj.isGovtSupplied : false;

  return {
    ok: true,
    data: {
      id: customId,
      slNo: slNo.data,
      name: name.data.toUpperCase(),
      hindiName: hindiName.data,
      hsnSac: hsnSac.data,
      unit: unit.data,
      gstRate: gstRate.data,
      defaultRate: defaultRate.data,
      isGovtSupplied,
    },
  };
}

export interface MdmItemUpdatePayload extends Partial<MdmItemInput> {
  isActive?: boolean;
}

export function validateUpdateItemPayload(
  body: unknown
): ValidationResult<MdmItemUpdatePayload> {
  const obj = asPlainObject(body);
  if (!obj) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  const patch: MdmItemUpdatePayload = {};

  if ("slNo" in obj) {
    const slNo = readOptionalSlNo(obj.slNo);
    if (!slNo.ok) return slNo;
    if (slNo.data === undefined) {
      return { ok: false, error: "Serial number cannot be empty." };
    }
    patch.slNo = slNo.data;
  }

  if ("name" in obj) {
    const name = readRequiredText(obj, "name", "Item name", 1, 120);
    if (!name.ok) return name;
    patch.name = name.data.toUpperCase();
  }

  if ("hindiName" in obj) {
    const hindiName = readOptionalText(obj, "hindiName", "Hindi name", 120);
    if (!hindiName.ok) return hindiName;
    patch.hindiName = hindiName.data;
  }

  if ("hsnSac" in obj) {
    const hsnSac = readOptionalText(obj, "hsnSac", "HSN/SAC", 20);
    if (!hsnSac.ok) return hsnSac;
    patch.hsnSac = hsnSac.data;
  }

  if ("unit" in obj) {
    const unit = readItemUnit(obj.unit);
    if (!unit.ok) return unit;
    patch.unit = unit.data;
  }

  if ("gstRate" in obj) {
    const gstRate = readGstRate(obj.gstRate);
    if (!gstRate.ok) return gstRate;
    patch.gstRate = gstRate.data;
  }

  if ("defaultRate" in obj) {
    const defaultRate = readNonNegativeMoney(obj.defaultRate, "Default rate");
    if (!defaultRate.ok) return defaultRate;
    patch.defaultRate = defaultRate.data;
  }

  if ("isGovtSupplied" in obj) {
    if (typeof obj.isGovtSupplied !== "boolean") {
      return { ok: false, error: "isGovtSupplied must be a boolean." };
    }
    patch.isGovtSupplied = obj.isGovtSupplied;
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

export function itemPatchToDbColumns(
  patch: MdmItemUpdatePayload
): Record<string, unknown> {
  const dbPatch: Record<string, unknown> = {};
  if (patch.slNo !== undefined) dbPatch.sl_no = patch.slNo;
  if (patch.name !== undefined) dbPatch.name = patch.name;
  if (patch.hindiName !== undefined) dbPatch.hindi_name = patch.hindiName;
  if (patch.hsnSac !== undefined) dbPatch.hsn_sac = patch.hsnSac;
  if (patch.unit !== undefined) dbPatch.unit = patch.unit;
  if (patch.gstRate !== undefined) dbPatch.gst_rate = patch.gstRate;
  if (patch.defaultRate !== undefined) dbPatch.default_rate = patch.defaultRate;
  if (patch.isGovtSupplied !== undefined) {
    dbPatch.is_govt_supplied = patch.isGovtSupplied;
  }
  if (patch.isActive !== undefined) dbPatch.is_active = patch.isActive;
  return dbPatch;
}

export interface UpsertRateOverridesPayload {
  vendorId: string | null;
  yearMonth: string;
  rates: ItemRateOverrideEntryInput[];
}

export function validateUpsertRatesPayload(
  body: unknown
): ValidationResult<UpsertRateOverridesPayload> {
  const obj = asPlainObject(body);
  if (!obj) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  let vendorId: string | null = null;
  if (obj.vendorId !== undefined && obj.vendorId !== null && obj.vendorId !== "") {
    if (typeof obj.vendorId !== "string" || !isValidUuid(obj.vendorId)) {
      return { ok: false, error: "vendorId must be a valid vendor UUID or null." };
    }
    vendorId = obj.vendorId.trim();
  }

  let yearMonth = "";
  if (obj.yearMonth !== undefined && obj.yearMonth !== null && obj.yearMonth !== "") {
    if (typeof obj.yearMonth !== "string" || !isValidYearMonth(obj.yearMonth)) {
      return { ok: false, error: "yearMonth must be empty or YYYY-MM format." };
    }
    yearMonth = obj.yearMonth.trim();
  }

  if (vendorId === null && yearMonth === "") {
    return {
      ok: false,
      error:
        "Specify a vendor, a billing month (YYYY-MM), or both. Global default rates live on /api/items.",
    };
  }

  if (!Array.isArray(obj.rates) || obj.rates.length === 0) {
    return { ok: false, error: "rates must be a non-empty array." };
  }

  const seen = new Set<string>();
  const normalizedRates: ItemRateOverrideEntryInput[] = [];

  for (const rawEntry of obj.rates) {
    const entry = asPlainObject(rawEntry);
    if (!entry) {
      return { ok: false, error: "Each rate entry must be an object." };
    }
    if (typeof entry.itemId !== "string" || !isValidItemId(entry.itemId)) {
      return { ok: false, error: "Each rate entry requires a valid itemId." };
    }
    const itemId = entry.itemId.trim();
    if (seen.has(itemId)) continue;
    seen.add(itemId);

    const notes = readOptionalText(entry, "notes", "Rate notes", 200);
    if (!notes.ok) return notes;

    if (entry.rate === null) {
      normalizedRates.push({ itemId, rate: null, notes: notes.data });
      continue;
    }

    const rateVal = readNonNegativeMoney(entry.rate, `Rate for ${itemId}`);
    if (!rateVal.ok) return rateVal;
    normalizedRates.push({
      itemId,
      rate: rateVal.data,
      notes: notes.data,
    });
  }

  return {
    ok: true,
    data: {
      vendorId,
      yearMonth,
      rates: normalizedRates,
    },
  };
}

export function mapSupabaseItemError(
  error: { code?: string; message?: string },
  keyMode: "service_role" | "anon",
  schema = "school"
): { status: number; message: string; code?: string } {
  return mapSupabaseTableError(error, keyMode, schema, {
    tableName: "mdm_items",
    migrationFile: "supabase/migrations/003_create_item_rates.sql",
    duplicateCode: "DUPLICATE_ITEM",
    duplicateMessage: "An item with this ID already exists.",
  });
}

export function mapSupabaseItemRateError(
  error: { code?: string; message?: string },
  keyMode: "service_role" | "anon",
  schema = "school"
): { status: number; message: string; code?: string } {
  if (error.code === "23503") {
    return {
      status: 400,
      code: "INVALID_REFERENCE",
      message: "Referenced vendor or item does not exist in Supabase.",
    };
  }
  return mapSupabaseTableError(error, keyMode, schema, {
    tableName: "vendor_item_rates",
    migrationFile: "supabase/migrations/003_create_item_rates.sql",
    duplicateCode: "DUPLICATE_RATE_OVERRIDE",
    duplicateMessage:
      "A rate override for this vendor, item, and month already exists.",
  });
}
