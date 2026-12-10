import { NextRequest, NextResponse } from "next/server";
import {
  invoiceDbErrorResponse,
  parseJsonRequestBody,
  requireSchoolDb,
  schoolDbErrorResponse,
  vendorDbErrorResponse,
} from "@/lib/school-api";
import { calculateInvoiceSummary } from "@/lib/billing-engine";
import {
  INVOICE_LINE_SELECT_COLUMNS,
  INVOICE_SELECT_COLUMNS,
  type InvoiceLineRow,
  type InvoiceRow,
  mapInvoiceRowToInvoice,
  validateCreateInvoicePayload,
} from "@/lib/invoices";
import {
  mapSchoolRowToSchool,
  SCHOOL_SELECT_COLUMNS,
  type SchoolRow,
} from "@/lib/schools";
import {
  mapVendorRowToVendor,
  VENDOR_SELECT_COLUMNS,
  type VendorRow,
} from "@/lib/vendors";

export async function GET() {
  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const { data: invoiceRowsRaw, error: invErr } = await db.conn.client
    .from("invoices")
    .select(INVOICE_SELECT_COLUMNS)
    .order("invoice_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (invErr) {
    return invoiceDbErrorResponse(invErr, db.conn.keyMode, db.conn.schema);
  }

  const invoiceRows = (invoiceRowsRaw ?? []) as unknown as InvoiceRow[];
  if (invoiceRows.length === 0) {
    return NextResponse.json({ invoices: [] });
  }

  const invoiceIds = invoiceRows.map((row) => row.id);
  const { data: lineRowsRaw, error: lineErr } = await db.conn.client
    .from("invoice_lines")
    .select(INVOICE_LINE_SELECT_COLUMNS)
    .in("invoice_id", invoiceIds)
    .order("sl_no", { ascending: true });

  if (lineErr) {
    return invoiceDbErrorResponse(lineErr, db.conn.keyMode, db.conn.schema);
  }

  const linesByInvoice = new Map<string, InvoiceLineRow[]>();
  for (const row of (lineRowsRaw ?? []) as unknown as InvoiceLineRow[]) {
    const list = linesByInvoice.get(row.invoice_id) ?? [];
    list.push(row);
    linesByInvoice.set(row.invoice_id, list);
  }

  const invoices = invoiceRows.map((row) =>
    mapInvoiceRowToInvoice(row, linesByInvoice.get(row.id) ?? [])
  );

  return NextResponse.json({ invoices });
}

export async function POST(request: NextRequest) {
  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const parsed = await parseJsonRequestBody(request);
  if (!parsed.ok) return parsed.response;

  const validated = validateCreateInvoicePayload(parsed.data);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const input = validated.data;

  const [vendorRes, schoolRes] = await Promise.all([
    db.conn.client
      .from("vendors")
      .select(VENDOR_SELECT_COLUMNS)
      .eq("id", input.vendorId)
      .maybeSingle(),
    db.conn.client
      .from("schools")
      .select(SCHOOL_SELECT_COLUMNS)
      .eq("id", input.schoolId)
      .maybeSingle(),
  ]);

  if (vendorRes.error) {
    return vendorDbErrorResponse(
      vendorRes.error,
      db.conn.keyMode,
      db.conn.schema
    );
  }
  if (schoolRes.error) {
    return schoolDbErrorResponse(
      schoolRes.error,
      db.conn.keyMode,
      db.conn.schema
    );
  }

  if (!vendorRes.data) {
    return NextResponse.json(
      { error: "Selected vendor does not exist." },
      { status: 400 }
    );
  }
  if (!schoolRes.data) {
    return NextResponse.json(
      { error: "Selected school does not exist." },
      { status: 400 }
    );
  }

  const vendorRow = vendorRes.data as unknown as VendorRow;
  const schoolRow = schoolRes.data as unknown as SchoolRow;

  if (!vendorRow.is_active) {
    return NextResponse.json(
      { error: "Selected vendor is archived. Restore it before billing." },
      { status: 400 }
    );
  }
  if (!schoolRow.is_active) {
    return NextResponse.json(
      { error: "Selected school is archived. Restore it before billing." },
      { status: 400 }
    );
  }

  const vendorSnapshot = mapVendorRowToVendor(vendorRow);
  const buyerSnapshot = mapSchoolRowToSchool(schoolRow);
  const summary = calculateInvoiceSummary(input.lines);
  const invoiceDate = input.invoiceDate ?? new Date().toISOString().slice(0, 10);

  let insertedHeader: InvoiceRow | null = null;
  let lastError: { code?: string; message?: string } | null = null;

  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: maxRow, error: maxErr } = await db.conn.client
      .from("invoices")
      .select("sl_no")
      .eq("vendor_id", input.vendorId)
      .order("sl_no", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (maxErr) {
      return invoiceDbErrorResponse(maxErr, db.conn.keyMode, db.conn.schema);
    }

    const nextSlNo =
      (maxRow ? Number((maxRow as { sl_no: number }).sl_no) || 0 : 0) + 1;

    const { data: headerData, error: headerErr } = await db.conn.client
      .from("invoices")
      .insert({
        sl_no: nextSlNo,
        invoice_date: invoiceDate,
        year_month: input.yearMonth ?? null,
        billing_month: input.billingMonth,
        period_label: input.periodLabel,
        status: input.status ?? "ISSUED",
        calculation_mode: input.calculationMode ?? null,
        target_budget: input.targetBudget ?? null,
        remaining_balance: input.remainingBalance ?? null,
        total_students_1_5: input.totalStudents1To5 ?? null,
        total_students_6_8: input.totalStudents6To8 ?? null,
        rice_qty_kg: input.riceQtyKg ?? null,
        include_rice_in_bill: Boolean(input.includeRiceInBill),
        weekday_split: input.weekdaySplit ?? null,
        vendor_id: input.vendorId,
        school_id: input.schoolId,
        vendor_snapshot: vendorSnapshot,
        buyer_snapshot: buyerSnapshot,
        tax_breakup: summary.taxBreakup,
        subtotal: summary.subtotal,
        cgst_total: summary.cgstTotal,
        sgst_total: summary.sgstTotal,
        total_tax: summary.totalTax,
        round_off: summary.roundOff,
        grand_total: summary.grandTotal,
        tax_amount_words: summary.taxAmountWords,
        amount_words: summary.amountWords,
        passed_amount_note: input.passedAmountNote ?? null,
      })
      .select(INVOICE_SELECT_COLUMNS)
      .single();

    if (!headerErr && headerData) {
      insertedHeader = headerData as unknown as InvoiceRow;
      break;
    }

    lastError = headerErr;
    if (headerErr?.code !== "23505") {
      break;
    }
  }

  if (!insertedHeader) {
    return invoiceDbErrorResponse(
      lastError ?? { message: "Failed to create invoice." },
      db.conn.keyMode,
      db.conn.schema
    );
  }

  const linePayloads = input.lines.map((line) => ({
    invoice_id: insertedHeader.id,
    sl_no: line.slNo,
    item_id: line.itemId,
    description: line.description,
    hsn_sac: line.hsnSac,
    gst_rate: line.gstRate,
    qty: line.qty,
    rate: line.rate,
    unit: line.unit,
    amount: line.amount,
  }));

  const { data: insertedLines, error: linesErr } = await db.conn.client
    .from("invoice_lines")
    .insert(linePayloads)
    .select(INVOICE_LINE_SELECT_COLUMNS);

  if (linesErr) {
    // Clean up orphaned invoice header
    await db.conn.client.from("invoices").delete().eq("id", insertedHeader.id);
    return invoiceDbErrorResponse(linesErr, db.conn.keyMode, db.conn.schema);
  }

  const invoice = mapInvoiceRowToInvoice(
    insertedHeader,
    (insertedLines ?? []) as unknown as InvoiceLineRow[]
  );

  return NextResponse.json({ invoice }, { status: 201 });
}
