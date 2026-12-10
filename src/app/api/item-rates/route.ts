import { NextRequest, NextResponse } from "next/server";
import {
  itemRateDbErrorResponse,
  parseJsonRequestBody,
  requireSchoolDb,
} from "@/lib/school-api";
import {
  isValidUuid,
  isValidYearMonth,
  mapRateRowToOverride,
  RATE_SELECT_COLUMNS,
  validateUpsertRatesPayload,
  type VendorItemRateRow,
} from "@/lib/items";
import type { SupabaseServerConnection } from "@/lib/supabase-server";

async function fetchAllRateOverrides(conn: SupabaseServerConnection) {
  return conn.client
    .from("vendor_item_rates")
    .select(RATE_SELECT_COLUMNS)
    .order("updated_at", { ascending: false });
}

export async function GET(request: NextRequest) {
  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const vendorIdParam = request.nextUrl.searchParams.get("vendorId");
  const yearMonthParam = request.nextUrl.searchParams.get("yearMonth");

  let query = db.conn.client
    .from("vendor_item_rates")
    .select(RATE_SELECT_COLUMNS)
    .order("updated_at", { ascending: false });

  if (vendorIdParam !== null) {
    if (vendorIdParam === "" || vendorIdParam === "global") {
      query = query.is("vendor_id", null);
    } else if (isValidUuid(vendorIdParam)) {
      query = query.eq("vendor_id", vendorIdParam);
    } else {
      return NextResponse.json(
        { error: "Invalid vendorId filter." },
        { status: 400 }
      );
    }
  }

  if (yearMonthParam !== null) {
    if (yearMonthParam !== "" && !isValidYearMonth(yearMonthParam)) {
      return NextResponse.json(
        { error: "Invalid yearMonth filter. Use YYYY-MM or empty string." },
        { status: 400 }
      );
    }
    query = query.eq("year_month", yearMonthParam);
  }

  const { data, error } = await query;
  if (error) {
    return itemRateDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
  }

  const rates = ((data ?? []) as unknown as VendorItemRateRow[]).map(
    mapRateRowToOverride
  );
  return NextResponse.json({ rates });
}

export async function PUT(request: NextRequest) {
  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const parsed = await parseJsonRequestBody(request);
  if (!parsed.ok) return parsed.response;

  const validated = validateUpsertRatesPayload(parsed.data);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const { vendorId, yearMonth, rates } = validated.data;

  // Fetch existing overrides for this exact (vendorId, yearMonth) scope
  let existingQuery = db.conn.client
    .from("vendor_item_rates")
    .select(RATE_SELECT_COLUMNS)
    .eq("year_month", yearMonth);

  existingQuery =
    vendorId === null
      ? existingQuery.is("vendor_id", null)
      : existingQuery.eq("vendor_id", vendorId);

  const { data: existingData, error: existingErr } = await existingQuery;
  if (existingErr) {
    return itemRateDbErrorResponse(
      existingErr,
      db.conn.keyMode,
      db.conn.schema
    );
  }

  const existingByItem = new Map<string, VendorItemRateRow>();
  for (const row of (existingData ?? []) as unknown as VendorItemRateRow[]) {
    existingByItem.set(row.item_id, row);
  }

  const deleteIds: string[] = [];
  const toUpdate: { id: string; rate: number; notes: string }[] = [];
  const toInsert: {
    vendor_id: string | null;
    item_id: string;
    year_month: string;
    rate: number;
    notes: string;
  }[] = [];

  for (const entry of rates) {
    const existingRow = existingByItem.get(entry.itemId);
    if (entry.rate === null) {
      if (existingRow) deleteIds.push(existingRow.id);
      continue;
    }

    if (existingRow) {
      toUpdate.push({
        id: existingRow.id,
        rate: entry.rate,
        notes: entry.notes ?? "",
      });
    } else {
      toInsert.push({
        vendor_id: vendorId,
        item_id: entry.itemId,
        year_month: yearMonth,
        rate: entry.rate,
        notes: entry.notes ?? "",
      });
    }
  }

  if (deleteIds.length > 0) {
    const { error: delErr } = await db.conn.client
      .from("vendor_item_rates")
      .delete()
      .in("id", deleteIds);
    if (delErr) {
      return itemRateDbErrorResponse(delErr, db.conn.keyMode, db.conn.schema);
    }
  }

  for (const upd of toUpdate) {
    const { error: updErr } = await db.conn.client
      .from("vendor_item_rates")
      .update({ rate: upd.rate, notes: upd.notes })
      .eq("id", upd.id);
    if (updErr) {
      return itemRateDbErrorResponse(updErr, db.conn.keyMode, db.conn.schema);
    }
  }

  if (toInsert.length > 0) {
    const { error: insErr } = await db.conn.client
      .from("vendor_item_rates")
      .insert(toInsert);
    if (insErr) {
      return itemRateDbErrorResponse(insErr, db.conn.keyMode, db.conn.schema);
    }
  }

  const { data: allData, error: allErr } = await fetchAllRateOverrides(
    db.conn
  );
  if (allErr) {
    return itemRateDbErrorResponse(allErr, db.conn.keyMode, db.conn.schema);
  }

  const allRates = ((allData ?? []) as unknown as VendorItemRateRow[]).map(
    mapRateRowToOverride
  );
  return NextResponse.json({ rates: allRates });
}

export async function DELETE(request: NextRequest) {
  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const vendorIdRaw = request.nextUrl.searchParams.get("vendorId");
  const yearMonthRaw = request.nextUrl.searchParams.get("yearMonth") ?? "";

  let vendorId: string | null = null;
  if (vendorIdRaw && vendorIdRaw !== "global") {
    if (!isValidUuid(vendorIdRaw)) {
      return NextResponse.json({ error: "Invalid vendorId." }, { status: 400 });
    }
    vendorId = vendorIdRaw;
  }

  if (yearMonthRaw !== "" && !isValidYearMonth(yearMonthRaw)) {
    return NextResponse.json(
      { error: "Invalid yearMonth. Use YYYY-MM or empty string." },
      { status: 400 }
    );
  }

  if (vendorId === null && yearMonthRaw === "") {
    return NextResponse.json(
      { error: "Specify vendorId or yearMonth to clear overrides." },
      { status: 400 }
    );
  }

  let deleteQuery = db.conn.client
    .from("vendor_item_rates")
    .delete()
    .eq("year_month", yearMonthRaw);

  deleteQuery =
    vendorId === null
      ? deleteQuery.is("vendor_id", null)
      : deleteQuery.eq("vendor_id", vendorId);

  const { error: delErr } = await deleteQuery;
  if (delErr) {
    return itemRateDbErrorResponse(delErr, db.conn.keyMode, db.conn.schema);
  }

  const { data: allData, error: allErr } = await fetchAllRateOverrides(
    db.conn
  );
  if (allErr) {
    return itemRateDbErrorResponse(allErr, db.conn.keyMode, db.conn.schema);
  }

  const allRates = ((allData ?? []) as unknown as VendorItemRateRow[]).map(
    mapRateRowToOverride
  );
  return NextResponse.json({ rates: allRates });
}
