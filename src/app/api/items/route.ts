import { NextRequest, NextResponse } from "next/server";
import {
  itemDbErrorResponse,
  parseJsonRequestBody,
  requireSchoolDb,
} from "@/lib/school-api";
import { asPlainObject } from "@/lib/db-helpers";
import {
  buildItemIdSlug,
  isValidItemId,
  ITEM_SELECT_COLUMNS,
  itemPatchToDbColumns,
  mapItemRowToMdmItem,
  type MdmItemRow,
  validateCreateItemPayload,
  validateUpdateItemPayload,
} from "@/lib/items";

export async function GET(request: NextRequest) {
  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const statusParam = request.nextUrl.searchParams.get("status") ?? "active";
  let query = db.conn.client
    .from("mdm_items")
    .select(ITEM_SELECT_COLUMNS)
    .order("sl_no", { ascending: true })
    .order("name", { ascending: true });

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
    return itemDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
  }

  const items = ((data ?? []) as unknown as MdmItemRow[]).map(
    mapItemRowToMdmItem
  );
  return NextResponse.json({ items });
}

export async function POST(request: NextRequest) {
  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const parsed = await parseJsonRequestBody(request);
  if (!parsed.ok) return parsed.response;

  const validated = validateCreateItemPayload(parsed.data);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  let nextSlNo = validated.data.slNo;
  if (nextSlNo === undefined) {
    const { data: maxRow, error: maxErr } = await db.conn.client
      .from("mdm_items")
      .select("sl_no")
      .order("sl_no", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (maxErr) {
      return itemDbErrorResponse(maxErr, db.conn.keyMode, db.conn.schema);
    }
    const maxVal = maxRow ? Number((maxRow as { sl_no: number }).sl_no) || 0 : 0;
    nextSlNo = maxVal + 1;
  }

  const id = validated.data.id ?? buildItemIdSlug(validated.data.name);

  const insertPayload = {
    id,
    sl_no: nextSlNo,
    name: validated.data.name,
    hindi_name: validated.data.hindiName ?? "",
    hsn_sac: validated.data.hsnSac ?? "",
    unit: validated.data.unit,
    gst_rate: validated.data.gstRate,
    default_rate: validated.data.defaultRate,
    is_govt_supplied: Boolean(validated.data.isGovtSupplied),
    is_active: true,
  };

  const { data, error } = await db.conn.client
    .from("mdm_items")
    .insert(insertPayload)
    .select(ITEM_SELECT_COLUMNS)
    .single();

  if (error) {
    return itemDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
  }

  return NextResponse.json(
    { item: mapItemRowToMdmItem(data as unknown as MdmItemRow) },
    { status: 201 }
  );
}

export async function PATCH(request: NextRequest) {
  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const parsed = await parseJsonRequestBody(request);
  if (!parsed.ok) return parsed.response;

  const bodyObj = asPlainObject(parsed.data);
  if (!bodyObj || !Array.isArray(bodyObj.updates) || bodyObj.updates.length === 0) {
    return NextResponse.json(
      { error: "updates must be a non-empty array of item patches." },
      { status: 400 }
    );
  }

  const validatedUpdates: { id: string; dbPatch: Record<string, unknown> }[] = [];
  for (const rawItem of bodyObj.updates) {
    const entry = asPlainObject(rawItem);
    if (!entry || typeof entry.id !== "string" || !isValidItemId(entry.id)) {
      return NextResponse.json(
        { error: "Each update entry requires a valid item id." },
        { status: 400 }
      );
    }
    const { id, ...rest } = entry;
    const validated = validateUpdateItemPayload(rest);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }
    validatedUpdates.push({
      id: id.trim(),
      dbPatch: itemPatchToDbColumns(validated.data),
    });
  }

  for (const item of validatedUpdates) {
    const { error } = await db.conn.client
      .from("mdm_items")
      .update(item.dbPatch)
      .eq("id", item.id);

    if (error) {
      return itemDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
    }
  }

  const { data, error } = await db.conn.client
    .from("mdm_items")
    .select(ITEM_SELECT_COLUMNS)
    .order("sl_no", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    return itemDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
  }

  const items = ((data ?? []) as unknown as MdmItemRow[]).map(
    mapItemRowToMdmItem
  );
  return NextResponse.json({ items });
}
