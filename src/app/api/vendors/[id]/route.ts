import { NextRequest, NextResponse } from "next/server";
import {
  parseJsonRequestBody,
  requireSchoolDb,
  vendorDbErrorResponse,
} from "@/lib/school-api";
import {
  isValidUuid,
  mapVendorRowToVendor,
  validateUpdateVendorPayload,
  VENDOR_SELECT_COLUMNS,
  vendorPatchToDbColumns,
  type VendorRow,
} from "@/lib/vendors";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid vendor ID." }, { status: 400 });
  }

  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const { data, error } = await db.conn.client
    .from("vendors")
    .select(VENDOR_SELECT_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    return vendorDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
  }

  if (!data) {
    return NextResponse.json({ error: "Vendor not found." }, { status: 404 });
  }

  return NextResponse.json({
    vendor: mapVendorRowToVendor(data as unknown as VendorRow),
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid vendor ID." }, { status: 400 });
  }

  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const parsed = await parseJsonRequestBody(request);
  if (!parsed.ok) return parsed.response;

  const validated = validateUpdateVendorPayload(parsed.data);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const dbPatch = vendorPatchToDbColumns(validated.data);

  const { data, error } = await db.conn.client
    .from("vendors")
    .update(dbPatch)
    .eq("id", id)
    .select(VENDOR_SELECT_COLUMNS)
    .maybeSingle();

  if (error) {
    return vendorDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
  }

  if (!data) {
    return NextResponse.json({ error: "Vendor not found." }, { status: 404 });
  }

  return NextResponse.json({
    vendor: mapVendorRowToVendor(data as unknown as VendorRow),
  });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid vendor ID." }, { status: 400 });
  }

  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const { data: existing, error: fetchError } = await db.conn.client
    .from("vendors")
    .select(VENDOR_SELECT_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (fetchError) {
    return vendorDbErrorResponse(fetchError, db.conn.keyMode, db.conn.schema);
  }

  if (!existing) {
    return NextResponse.json({ error: "Vendor not found." }, { status: 404 });
  }

  const existingRow = existing as unknown as VendorRow;
  if (!existingRow.is_active) {
    return NextResponse.json({
      vendor: mapVendorRowToVendor(existingRow),
    });
  }

  const { data, error } = await db.conn.client
    .from("vendors")
    .update({
      is_active: false,
      deleted_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select(VENDOR_SELECT_COLUMNS)
    .single();

  if (error) {
    return vendorDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
  }

  return NextResponse.json({
    vendor: mapVendorRowToVendor(data as unknown as VendorRow),
  });
}
