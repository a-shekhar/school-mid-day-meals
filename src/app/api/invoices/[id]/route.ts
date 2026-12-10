import { NextRequest, NextResponse } from "next/server";
import {
  invoiceDbErrorResponse,
  parseJsonRequestBody,
  requireSchoolDb,
} from "@/lib/school-api";
import { isValidUuid } from "@/lib/db-helpers";
import {
  INVOICE_LINE_SELECT_COLUMNS,
  INVOICE_SELECT_COLUMNS,
  type InvoiceLineRow,
  type InvoiceRow,
  mapInvoiceRowToInvoice,
  validateUpdateInvoicePayload,
} from "@/lib/invoices";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid invoice ID." }, { status: 400 });
  }

  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const { data: headerData, error: headerErr } = await db.conn.client
    .from("invoices")
    .select(INVOICE_SELECT_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (headerErr) {
    return invoiceDbErrorResponse(headerErr, db.conn.keyMode, db.conn.schema);
  }

  if (!headerData) {
    return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
  }

  const { data: linesData, error: linesErr } = await db.conn.client
    .from("invoice_lines")
    .select(INVOICE_LINE_SELECT_COLUMNS)
    .eq("invoice_id", id)
    .order("sl_no", { ascending: true });

  if (linesErr) {
    return invoiceDbErrorResponse(linesErr, db.conn.keyMode, db.conn.schema);
  }

  return NextResponse.json({
    invoice: mapInvoiceRowToInvoice(
      headerData as unknown as InvoiceRow,
      (linesData ?? []) as unknown as InvoiceLineRow[]
    ),
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid invoice ID." }, { status: 400 });
  }

  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const parsed = await parseJsonRequestBody(request);
  if (!parsed.ok) return parsed.response;

  const validated = validateUpdateInvoicePayload(parsed.data);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const dbPatch: Record<string, unknown> = {};
  if (validated.data.status !== undefined) {
    dbPatch.status = validated.data.status;
  }
  if ("passedAmountNote" in validated.data) {
    dbPatch.passed_amount_note = validated.data.passedAmountNote ?? null;
  }

  const { data: updatedHeader, error: updErr } = await db.conn.client
    .from("invoices")
    .update(dbPatch)
    .eq("id", id)
    .select(INVOICE_SELECT_COLUMNS)
    .maybeSingle();

  if (updErr) {
    return invoiceDbErrorResponse(updErr, db.conn.keyMode, db.conn.schema);
  }

  if (!updatedHeader) {
    return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
  }

  const { data: linesData, error: linesErr } = await db.conn.client
    .from("invoice_lines")
    .select(INVOICE_LINE_SELECT_COLUMNS)
    .eq("invoice_id", id)
    .order("sl_no", { ascending: true });

  if (linesErr) {
    return invoiceDbErrorResponse(linesErr, db.conn.keyMode, db.conn.schema);
  }

  return NextResponse.json({
    invoice: mapInvoiceRowToInvoice(
      updatedHeader as unknown as InvoiceRow,
      (linesData ?? []) as unknown as InvoiceLineRow[]
    ),
  });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid invoice ID." }, { status: 400 });
  }

  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const { data, error } = await db.conn.client
    .from("invoices")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    return invoiceDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
  }

  if (!data) {
    return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
  }

  return NextResponse.json({ deletedId: id });
}
