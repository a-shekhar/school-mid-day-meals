import { NextRequest, NextResponse } from "next/server";
import {
  parseJsonRequestBody,
  requireSchoolDb,
  vendorDbErrorResponse,
} from "@/lib/school-api";
import {
  mapVendorRowToVendor,
  validateCreateVendorPayload,
  VENDOR_SELECT_COLUMNS,
  vendorPatchToDbColumns,
  type VendorRow,
} from "@/lib/vendors";

export async function GET(request: NextRequest) {
  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const statusParam = request.nextUrl.searchParams.get("status") ?? "active";
  let query = db.conn.client
    .from("vendors")
    .select(VENDOR_SELECT_COLUMNS)
    .order("created_at", { ascending: false });

  if (statusParam === "active") {
    query = query.eq("is_active", true);
  } else if (statusParam === "archived") {
    query = query.eq("is_active", false);
  } else if (statusParam !== "all") {
    return NextResponse.json(
      { error: "Invalid status filter. Use active, archived, or all." },
      { status: 400 }
    );
  }

  const { data, error } = await query;
  if (error) {
    return vendorDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
  }

  const vendors = ((data ?? []) as unknown as VendorRow[]).map(
    mapVendorRowToVendor
  );
  return NextResponse.json({ vendors });
}

export async function POST(request: NextRequest) {
  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const parsed = await parseJsonRequestBody(request);
  if (!parsed.ok) return parsed.response;

  const validated = validateCreateVendorPayload(parsed.data);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const insertPayload = {
    ...vendorPatchToDbColumns(validated.data),
    is_active: true,
    deleted_at: null,
  };

  const { data, error } = await db.conn.client
    .from("vendors")
    .insert(insertPayload)
    .select(VENDOR_SELECT_COLUMNS)
    .single();

  if (error) {
    return vendorDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
  }

  return NextResponse.json(
    { vendor: mapVendorRowToVendor(data as unknown as VendorRow) },
    { status: 201 }
  );
}
