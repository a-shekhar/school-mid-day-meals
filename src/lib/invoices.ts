import Decimal from "decimal.js";
import type {
  CalculationMode,
  CreateInvoiceInput,
  Invoice,
  InvoiceLine,
  InvoiceStatus,
  School,
  TaxSlabBreakup,
  Vendor,
  WeekdayAttendanceMap,
} from "@/types/mdm";
import { WEEKDAYS } from "@/lib/billing-engine";
import {
  asPlainObject,
  isValidUuid,
  mapSupabaseTableError,
  readOptionalText,
  readRequiredText,
  type ValidationResult,
} from "@/lib/db-helpers";
import { isValidYearMonth } from "@/lib/items";

export interface InvoiceRow {
  id: string;
  sl_no: number;
  invoice_date: string;
  year_month: string | null;
  billing_month: string;
  period_label: string;
  status: string;
  calculation_mode: string | null;
  target_budget: number | string | null;
  remaining_balance: number | string | null;
  total_students_1_5: number | null;
  total_students_6_8: number | null;
  rice_qty_kg: number | string | null;
  include_rice_in_bill: boolean;
  weekday_split: WeekdayAttendanceMap | null;
  vendor_id: string;
  school_id: string;
  vendor_snapshot: Vendor;
  buyer_snapshot: School;
  tax_breakup: TaxSlabBreakup[];
  subtotal: number | string;
  cgst_total: number | string;
  sgst_total: number | string;
  total_tax: number | string;
  round_off: number | string;
  grand_total: number | string;
  tax_amount_words: string;
  amount_words: string;
  passed_amount_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface InvoiceLineRow {
  id: string;
  invoice_id: string;
  sl_no: number;
  item_id: string;
  description: string;
  hsn_sac: string;
  gst_rate: number | string;
  qty: number | string;
  rate: number | string;
  unit: string;
  amount: number | string;
}

export const INVOICE_SELECT_COLUMNS =
  "id, sl_no, invoice_date, year_month, billing_month, period_label, status, calculation_mode, target_budget, remaining_balance, total_students_1_5, total_students_6_8, rice_qty_kg, include_rice_in_bill, weekday_split, vendor_id, school_id, vendor_snapshot, buyer_snapshot, tax_breakup, subtotal, cgst_total, sgst_total, total_tax, round_off, grand_total, tax_amount_words, amount_words, passed_amount_note, created_at, updated_at";

export const INVOICE_LINE_SELECT_COLUMNS =
  "id, invoice_id, sl_no, item_id, description, hsn_sac, gst_rate, qty, rate, unit, amount";

const VALID_INVOICE_STATUSES: InvoiceStatus[] = [
  "DRAFT",
  "ISSUED",
  "PAID",
  "CANCELLED",
];

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function mapInvoiceLineRowToLine(row: InvoiceLineRow): InvoiceLine {
  return {
    slNo: Number(row.sl_no) || 1,
    itemId: row.item_id,
    description: row.description,
    hsnSac: row.hsn_sac ?? "",
    gstRate: Number(row.gst_rate) || 0,
    qty: Number(row.qty) || 0,
    rate: Number(row.rate) || 0,
    unit: row.unit ?? "KGS",
    amount: Number(row.amount) || 0,
  };
}

export function mapInvoiceRowToInvoice(
  row: InvoiceRow,
  lineRows: InvoiceLineRow[]
): Invoice {
  const status: InvoiceStatus = VALID_INVOICE_STATUSES.includes(
    row.status as InvoiceStatus
  )
    ? (row.status as InvoiceStatus)
    : "ISSUED";

  const calculationMode: CalculationMode | undefined =
    row.calculation_mode === "ATTENDANCE_TO_BILL" ||
    row.calculation_mode === "BUDGET_TO_ATTENDANCE"
      ? row.calculation_mode
      : undefined;

  return {
    id: row.id,
    slNo: Number(row.sl_no) || 1,
    invoiceDate: String(row.invoice_date).slice(0, 10),
    yearMonth: row.year_month ?? undefined,
    billingMonth: row.billing_month,
    periodLabel: row.period_label,
    status,
    calculationMode,
    targetBudget:
      row.target_budget !== null && row.target_budget !== undefined
        ? Number(row.target_budget)
        : undefined,
    remainingBalance:
      row.remaining_balance !== null && row.remaining_balance !== undefined
        ? Number(row.remaining_balance)
        : undefined,
    totalStudents1To5:
      row.total_students_1_5 !== null && row.total_students_1_5 !== undefined
        ? Number(row.total_students_1_5)
        : undefined,
    totalStudents6To8:
      row.total_students_6_8 !== null && row.total_students_6_8 !== undefined
        ? Number(row.total_students_6_8)
        : undefined,
    riceQtyKg:
      row.rice_qty_kg !== null && row.rice_qty_kg !== undefined
        ? Number(row.rice_qty_kg)
        : undefined,
    includeRiceInBill: Boolean(row.include_rice_in_bill),
    weekdaySplit: row.weekday_split ?? undefined,
    vendor: row.vendor_snapshot,
    buyer: row.buyer_snapshot,
    lines: [...lineRows]
      .sort((a, b) => a.sl_no - b.sl_no)
      .map(mapInvoiceLineRowToLine),
    taxBreakup: Array.isArray(row.tax_breakup) ? row.tax_breakup : [],
    subtotal: Number(row.subtotal) || 0,
    cgstTotal: Number(row.cgst_total) || 0,
    sgstTotal: Number(row.sgst_total) || 0,
    totalTax: Number(row.total_tax) || 0,
    roundOff: Number(row.round_off) || 0,
    grandTotal: Number(row.grand_total) || 0,
    taxAmountWords: row.tax_amount_words ?? "",
    amountWords: row.amount_words ?? "",
    passedAmountNote: row.passed_amount_note ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function readOptionalNumber(
  raw: unknown,
  label: string,
  options?: { min?: number; max?: number; integer?: boolean; decimals?: number }
): ValidationResult<number | undefined> {
  if (raw === undefined || raw === null || raw === "") {
    return { ok: true, data: undefined };
  }
  const num = typeof raw === "number" ? raw : Number(raw);
  const min = options?.min ?? 0;
  const max = options?.max ?? 100_000_000;
  if (!Number.isFinite(num) || num < min || num > max) {
    return { ok: false, error: `${label} is out of range.` };
  }
  if (options?.integer && !Number.isInteger(num)) {
    return { ok: false, error: `${label} must be a whole number.` };
  }
  const factor = Math.pow(10, options?.decimals ?? 2);
  return { ok: true, data: Math.round(num * factor) / factor };
}

function validateWeekdaySplit(
  raw: unknown
): ValidationResult<WeekdayAttendanceMap | undefined> {
  if (raw === undefined || raw === null) {
    return { ok: true, data: undefined };
  }
  const obj = asPlainObject(raw);
  if (!obj) {
    return { ok: false, error: "weekdaySplit must be an object." };
  }
  const normalized = {} as WeekdayAttendanceMap;
  for (const wd of WEEKDAYS) {
    const dayObj = asPlainObject(obj[wd]);
    if (!dayObj) {
      return { ok: false, error: `weekdaySplit.${wd} is missing.` };
    }
    const c15 = Number(dayObj.c15 ?? 0);
    const c68 = Number(dayObj.c68 ?? 0);
    if (
      !Number.isInteger(c15) ||
      c15 < 0 ||
      !Number.isInteger(c68) ||
      c68 < 0
    ) {
      return {
        ok: false,
        error: `weekdaySplit.${wd} counts must be non-negative whole numbers.`,
      };
    }
    normalized[wd] = { c15, c68 };
  }
  return { ok: true, data: normalized };
}

function validateInvoiceLines(raw: unknown): ValidationResult<InvoiceLine[]> {
  if (!Array.isArray(raw) || raw.length === 0) {
    return { ok: false, error: "Invoice must contain at least one line item." };
  }

  const lines: InvoiceLine[] = [];
  for (let idx = 0; idx < raw.length; idx++) {
    const entry = asPlainObject(raw[idx]);
    if (!entry) {
      return { ok: false, error: "Each invoice line must be an object." };
    }

    const itemId = readRequiredText(entry, "itemId", "Line itemId", 1, 80);
    if (!itemId.ok) return itemId;

    const description = readRequiredText(
      entry,
      "description",
      "Line description",
      1,
      160
    );
    if (!description.ok) return description;

    const hsnSac = readOptionalText(entry, "hsnSac", "Line HSN/SAC", 30);
    if (!hsnSac.ok) return hsnSac;

    const unit = readOptionalText(entry, "unit", "Line unit", 20);
    if (!unit.ok) return unit;

    const gstRate = readOptionalNumber(entry.gstRate ?? 0, "Line GST rate", {
      min: 0,
      max: 100,
      decimals: 2,
    });
    if (!gstRate.ok || gstRate.data === undefined) {
      return { ok: false, error: "Invalid line GST rate." };
    }

    const qty = readOptionalNumber(entry.qty ?? 0, "Line qty", {
      min: 0,
      max: 1_000_000,
      decimals: 3,
    });
    if (!qty.ok || qty.data === undefined) {
      return { ok: false, error: "Invalid line quantity." };
    }

    const rate = readOptionalNumber(entry.rate ?? 0, "Line rate", {
      min: 0,
      max: 1_000_000,
      decimals: 2,
    });
    if (!rate.ok || rate.data === undefined) {
      return { ok: false, error: "Invalid line rate." };
    }

    const rawAmount = readOptionalNumber(entry.amount ?? 0, "Line amount", {
      min: 0,
      max: 100_000_000,
      decimals: 2,
    });
    if (!rawAmount.ok || rawAmount.data === undefined) {
      return { ok: false, error: "Invalid line amount." };
    }

    const normalizedUnit = unit.data || "KGS";
    const roundedQty = Number(
      new Decimal(qty.data).toFixed(normalizedUnit === "KGS" ? 3 : 0)
    );
    const amount =
      roundedQty > 0
        ? Number(new Decimal(roundedQty).mul(rate.data).toFixed(2))
        : rawAmount.data;

    lines.push({
      slNo: idx + 1,
      itemId: itemId.data,
      description: description.data,
      hsnSac: hsnSac.data,
      gstRate: gstRate.data,
      qty: roundedQty,
      rate: rate.data,
      unit: normalizedUnit,
      amount,
    });
  }

  return { ok: true, data: lines };
}

export function validateCreateInvoicePayload(
  body: unknown
): ValidationResult<CreateInvoiceInput> {
  const obj = asPlainObject(body);
  if (!obj) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  if (typeof obj.vendorId !== "string" || !isValidUuid(obj.vendorId)) {
    return { ok: false, error: "A valid vendorId (UUID) is required." };
  }

  if (typeof obj.schoolId !== "string" || !isValidUuid(obj.schoolId)) {
    return { ok: false, error: "A valid schoolId (UUID) is required." };
  }

  let yearMonth: string | undefined;
  if (
    obj.yearMonth !== undefined &&
    obj.yearMonth !== null &&
    obj.yearMonth !== ""
  ) {
    if (typeof obj.yearMonth !== "string" || !isValidYearMonth(obj.yearMonth)) {
      return { ok: false, error: "yearMonth must be YYYY-MM format." };
    }
    yearMonth = obj.yearMonth.trim();
  }

  let invoiceDate: string | undefined;
  if (
    obj.invoiceDate !== undefined &&
    obj.invoiceDate !== null &&
    obj.invoiceDate !== ""
  ) {
    if (
      typeof obj.invoiceDate !== "string" ||
      !ISO_DATE_REGEX.test(obj.invoiceDate.trim())
    ) {
      return { ok: false, error: "invoiceDate must be YYYY-MM-DD format." };
    }
    invoiceDate = obj.invoiceDate.trim();
  }

  const billingMonth = readRequiredText(
    obj,
    "billingMonth",
    "Billing month label",
    1,
    60
  );
  if (!billingMonth.ok) return billingMonth;

  const periodLabel = readRequiredText(
    obj,
    "periodLabel",
    "Period label",
    1,
    100
  );
  if (!periodLabel.ok) return periodLabel;

  let status: Extract<InvoiceStatus, "DRAFT" | "ISSUED"> = "ISSUED";
  if (obj.status !== undefined && obj.status !== null && obj.status !== "") {
    if (obj.status !== "DRAFT" && obj.status !== "ISSUED") {
      return { ok: false, error: "New invoice status must be DRAFT or ISSUED." };
    }
    status = obj.status;
  }

  let calculationMode: CalculationMode | undefined;
  if (
    obj.calculationMode !== undefined &&
    obj.calculationMode !== null &&
    obj.calculationMode !== ""
  ) {
    if (
      obj.calculationMode !== "ATTENDANCE_TO_BILL" &&
      obj.calculationMode !== "BUDGET_TO_ATTENDANCE"
    ) {
      return { ok: false, error: "Invalid calculationMode." };
    }
    calculationMode = obj.calculationMode;
  }

  const targetBudget = readOptionalNumber(obj.targetBudget, "Target budget", {
    min: 0,
    decimals: 2,
  });
  if (!targetBudget.ok) return targetBudget;

  const remainingBalance = readOptionalNumber(
    obj.remainingBalance,
    "Remaining balance",
    {
      min: -100_000_000,
      decimals: 2,
    }
  );
  if (!remainingBalance.ok) return remainingBalance;

  const totalStudents1To5 = readOptionalNumber(
    obj.totalStudents1To5,
    "Class 1–5 total students",
    { min: 0, integer: true, decimals: 0 }
  );
  if (!totalStudents1To5.ok) return totalStudents1To5;

  const totalStudents6To8 = readOptionalNumber(
    obj.totalStudents6To8,
    "Class 6–8 total students",
    { min: 0, integer: true, decimals: 0 }
  );
  if (!totalStudents6To8.ok) return totalStudents6To8;

  const riceQtyKg = readOptionalNumber(obj.riceQtyKg, "Rice quantity", {
    min: 0,
    decimals: 3,
  });
  if (!riceQtyKg.ok) return riceQtyKg;

  const includeRiceInBill =
    typeof obj.includeRiceInBill === "boolean" ? obj.includeRiceInBill : false;

  const weekdaySplit = validateWeekdaySplit(obj.weekdaySplit);
  if (!weekdaySplit.ok) return weekdaySplit;

  const passedAmountNote = readOptionalText(
    obj,
    "passedAmountNote",
    "Passed amount note",
    200
  );
  if (!passedAmountNote.ok) return passedAmountNote;

  const lines = validateInvoiceLines(obj.lines);
  if (!lines.ok) return lines;

  return {
    ok: true,
    data: {
      vendorId: obj.vendorId.trim(),
      schoolId: obj.schoolId.trim(),
      yearMonth,
      invoiceDate,
      billingMonth: billingMonth.data,
      periodLabel: periodLabel.data,
      status,
      lines: lines.data,
      calculationMode,
      targetBudget: targetBudget.data,
      remainingBalance: remainingBalance.data,
      totalStudents1To5: totalStudents1To5.data,
      totalStudents6To8: totalStudents6To8.data,
      riceQtyKg: riceQtyKg.data,
      includeRiceInBill,
      weekdaySplit: weekdaySplit.data,
      passedAmountNote: passedAmountNote.data || undefined,
    },
  };
}

export interface InvoiceUpdatePayload {
  status?: InvoiceStatus;
  passedAmountNote?: string | null;
}

export function validateUpdateInvoicePayload(
  body: unknown
): ValidationResult<InvoiceUpdatePayload> {
  const obj = asPlainObject(body);
  if (!obj) {
    return { ok: false, error: "Request body must be a JSON object." };
  }

  const patch: InvoiceUpdatePayload = {};

  if ("status" in obj) {
    if (
      typeof obj.status !== "string" ||
      !VALID_INVOICE_STATUSES.includes(obj.status as InvoiceStatus)
    ) {
      return {
        ok: false,
        error: "Status must be DRAFT, ISSUED, PAID, or CANCELLED.",
      };
    }
    patch.status = obj.status as InvoiceStatus;
  }

  if ("passedAmountNote" in obj) {
    if (obj.passedAmountNote === null || obj.passedAmountNote === "") {
      patch.passedAmountNote = null;
    } else {
      const note = readOptionalText(
        obj,
        "passedAmountNote",
        "Passed amount note",
        200
      );
      if (!note.ok) return note;
      patch.passedAmountNote = note.data || null;
    }
  }

  if (Object.keys(patch).length === 0) {
    return { ok: false, error: "No valid fields provided to update." };
  }

  return { ok: true, data: patch };
}

export function mapSupabaseInvoiceError(
  error: { code?: string; message?: string },
  keyMode: "service_role" | "anon",
  schema = "school"
): { status: number; message: string; code?: string } {
  if (error.code === "23503") {
    return {
      status: 400,
      code: "INVALID_INVOICE_REFERENCE",
      message: "Referenced vendor or school does not exist in Supabase.",
    };
  }
  return mapSupabaseTableError(error, keyMode, schema, {
    tableName: "invoices",
    migrationFile: "supabase/migrations/006_create_invoices.sql",
    duplicateCode: "DUPLICATE_INVOICE_SL_NO",
    duplicateMessage: "An invoice with this vendor serial number already exists.",
  });
}
