import type { Vendor, VendorInput } from "@/types/mdm";
import {
  asPlainObject,
  isValidUuid,
  mapSupabaseTableError,
  readOptionalText,
  readRequiredText,
  type ValidationResult,
} from "@/lib/db-helpers";

export { isValidUuid, type ValidationResult };

export interface VendorRow {
  id: string;
  name: string;
  address: string;
  gstin: string | null;
  state_name: string;
  state_code: string;
  bank_account_holder: string;
  bank_name: string;
  bank_account_no: string;
  branch_ifsc: string;
  mobile: string;
  invoice_prefix: string;
  is_active: boolean;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export const VENDOR_SELECT_COLUMNS =
  "id, name, address, gstin, state_name, state_code, bank_account_holder, bank_name, bank_account_no, branch_ifsc, mobile, invoice_prefix, is_active, deleted_at, created_at, updated_at";

const GSTIN_OR_TAX_ID_REGEX = /^[A-Za-z0-9]{3,20}$/;

export function mapVendorRowToVendor(row: VendorRow): Vendor {
  return {
    id: row.id,
    name: row.name,
    address: row.address ?? "",
    gstin: row.gstin ?? "",
    stateName: row.state_name || "Bihar",
    stateCode: row.state_code || "10",
    bankAccountHolder: row.bank_account_holder ?? "",
    bankName: row.bank_name ?? "",
    bankAccountNo: row.bank_account_no ?? "",
    branchIfsc: row.branch_ifsc ?? "",
    mobile: row.mobile ?? "",
    invoicePrefix: row.invoice_prefix ?? "",
    isActive: row.is_active,
    deletedAt: row.deleted_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function validateCreateVendorPayload(
  body: unknown
): ValidationResult<VendorInput> {
  const obj = asPlainObject(body);
  if (!obj) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  const name = readRequiredText(obj, "name", "Vendor name", 2, 160);
  if (!name.ok) return name;

  const address = readOptionalText(obj, "address", "Address", 300);
  if (!address.ok) return address;

  const gstin = readOptionalText(obj, "gstin", "GSTIN / Tax ID", 20);
  if (!gstin.ok) return gstin;
  const normalizedGstin = gstin.data.toUpperCase();
  if (normalizedGstin && !GSTIN_OR_TAX_ID_REGEX.test(normalizedGstin)) {
    return {
      ok: false,
      error: "GSTIN / Tax ID must be 3–20 alphanumeric characters.",
    };
  }

  const stateName = readOptionalText(obj, "stateName", "State name", 80);
  if (!stateName.ok) return stateName;

  const stateCode = readOptionalText(obj, "stateCode", "State code", 10);
  if (!stateCode.ok) return stateCode;

  const bankAccountHolder = readOptionalText(
    obj,
    "bankAccountHolder",
    "Account holder name",
    160
  );
  if (!bankAccountHolder.ok) return bankAccountHolder;

  const bankName = readOptionalText(obj, "bankName", "Bank name", 120);
  if (!bankName.ok) return bankName;

  const bankAccountNo = readOptionalText(
    obj,
    "bankAccountNo",
    "Bank account number",
    40
  );
  if (!bankAccountNo.ok) return bankAccountNo;

  const branchIfsc = readOptionalText(obj, "branchIfsc", "Branch IFSC", 20);
  if (!branchIfsc.ok) return branchIfsc;

  const mobile = readOptionalText(obj, "mobile", "Mobile number", 20);
  if (!mobile.ok) return mobile;

  const invoicePrefix = readOptionalText(
    obj,
    "invoicePrefix",
    "Invoice prefix",
    30
  );
  if (!invoicePrefix.ok) return invoicePrefix;

  return {
    ok: true,
    data: {
      name: name.data,
      address: address.data,
      gstin: normalizedGstin,
      stateName: stateName.data || "Bihar",
      stateCode: stateCode.data || "10",
      bankAccountHolder: bankAccountHolder.data,
      bankName: bankName.data,
      bankAccountNo: bankAccountNo.data,
      branchIfsc: branchIfsc.data.toUpperCase(),
      mobile: mobile.data,
      invoicePrefix: invoicePrefix.data,
    },
  };
}

export interface VendorUpdatePayload extends Partial<VendorInput> {
  isActive?: boolean;
}

export function validateUpdateVendorPayload(
  body: unknown
): ValidationResult<VendorUpdatePayload> {
  const obj = asPlainObject(body);
  if (!obj) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  const patch: VendorUpdatePayload = {};

  if ("name" in obj) {
    const name = readRequiredText(obj, "name", "Vendor name", 2, 160);
    if (!name.ok) return name;
    patch.name = name.data;
  }

  if ("address" in obj) {
    const address = readOptionalText(obj, "address", "Address", 300);
    if (!address.ok) return address;
    patch.address = address.data;
  }

  if ("gstin" in obj) {
    const gstin = readOptionalText(obj, "gstin", "GSTIN / Tax ID", 20);
    if (!gstin.ok) return gstin;
    const normalizedGstin = gstin.data.toUpperCase();
    if (normalizedGstin && !GSTIN_OR_TAX_ID_REGEX.test(normalizedGstin)) {
      return {
        ok: false,
        error: "GSTIN / Tax ID must be 3–20 alphanumeric characters.",
      };
    }
    patch.gstin = normalizedGstin;
  }

  if ("stateName" in obj) {
    const stateName = readOptionalText(obj, "stateName", "State name", 80);
    if (!stateName.ok) return stateName;
    patch.stateName = stateName.data || "Bihar";
  }

  if ("stateCode" in obj) {
    const stateCode = readOptionalText(obj, "stateCode", "State code", 10);
    if (!stateCode.ok) return stateCode;
    patch.stateCode = stateCode.data || "10";
  }

  if ("bankAccountHolder" in obj) {
    const bankAccountHolder = readOptionalText(
      obj,
      "bankAccountHolder",
      "Account holder name",
      160
    );
    if (!bankAccountHolder.ok) return bankAccountHolder;
    patch.bankAccountHolder = bankAccountHolder.data;
  }

  if ("bankName" in obj) {
    const bankName = readOptionalText(obj, "bankName", "Bank name", 120);
    if (!bankName.ok) return bankName;
    patch.bankName = bankName.data;
  }

  if ("bankAccountNo" in obj) {
    const bankAccountNo = readOptionalText(
      obj,
      "bankAccountNo",
      "Bank account number",
      40
    );
    if (!bankAccountNo.ok) return bankAccountNo;
    patch.bankAccountNo = bankAccountNo.data;
  }

  if ("branchIfsc" in obj) {
    const branchIfsc = readOptionalText(obj, "branchIfsc", "Branch IFSC", 20);
    if (!branchIfsc.ok) return branchIfsc;
    patch.branchIfsc = branchIfsc.data.toUpperCase();
  }

  if ("mobile" in obj) {
    const mobile = readOptionalText(obj, "mobile", "Mobile number", 20);
    if (!mobile.ok) return mobile;
    patch.mobile = mobile.data;
  }

  if ("invoicePrefix" in obj) {
    const invoicePrefix = readOptionalText(
      obj,
      "invoicePrefix",
      "Invoice prefix",
      30
    );
    if (!invoicePrefix.ok) return invoicePrefix;
    patch.invoicePrefix = invoicePrefix.data;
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

export function vendorPatchToDbColumns(
  patch: VendorUpdatePayload
): Record<string, unknown> {
  const dbPatch: Record<string, unknown> = {};

  if (patch.name !== undefined) dbPatch.name = patch.name;
  if (patch.address !== undefined) dbPatch.address = patch.address;
  if (patch.gstin !== undefined) {
    const trimmed = patch.gstin.trim().toUpperCase();
    dbPatch.gstin = trimmed ? trimmed : null;
  }
  if (patch.stateName !== undefined) dbPatch.state_name = patch.stateName;
  if (patch.stateCode !== undefined) dbPatch.state_code = patch.stateCode;
  if (patch.bankAccountHolder !== undefined) {
    dbPatch.bank_account_holder = patch.bankAccountHolder;
  }
  if (patch.bankName !== undefined) dbPatch.bank_name = patch.bankName;
  if (patch.bankAccountNo !== undefined) {
    dbPatch.bank_account_no = patch.bankAccountNo;
  }
  if (patch.branchIfsc !== undefined) dbPatch.branch_ifsc = patch.branchIfsc;
  if (patch.mobile !== undefined) dbPatch.mobile = patch.mobile;
  if (patch.invoicePrefix !== undefined) {
    dbPatch.invoice_prefix = patch.invoicePrefix;
  }
  if (patch.isActive !== undefined) {
    dbPatch.is_active = patch.isActive;
    dbPatch.deleted_at = patch.isActive ? null : new Date().toISOString();
  }

  return dbPatch;
}

export function mapSupabaseVendorError(
  error: { code?: string; message?: string },
  keyMode: "service_role" | "anon",
  schema = "school"
): { status: number; message: string; code?: string } {
  return mapSupabaseTableError(error, keyMode, schema, {
    tableName: "vendors",
    migrationFile: "supabase/migrations/002_create_vendors.sql",
    duplicateCode: "DUPLICATE_GSTIN",
    duplicateMessage: "An active vendor with this GSTIN already exists.",
  });
}
