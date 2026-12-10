import { NextRequest, NextResponse } from "next/server";
import {
  itemDbErrorResponse,
  parseJsonRequestBody,
  requireSchoolDb,
} from "@/lib/school-api";
import {
  isValidItemId,
  ITEM_SELECT_COLUMNS,
  itemPatchToDbColumns,
  mapItemRowToMdmItem,
  type MdmItemRow,
  validateUpdateItemPayload,
} from "@/lib/items";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidItemId(id)) {
    return NextResponse.json({ error: "Invalid item ID." }, { status: 400 });
  }

  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const { data, error } = await db.conn.client
    .from("mdm_items")
    .select(ITEM_SELECT_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    return itemDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
  }

  if (!data) {
    return NextResponse.json({ error: "Item not found." }, { status: 404 });
  }

  return NextResponse.json({
    item: mapItemRowToMdmItem(data as unknown as MdmItemRow),
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidItemId(id)) {
    return NextResponse.json({ error: "Invalid item ID." }, { status: 400 });
  }

  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const parsed = await parseJsonRequestBody(request);
  if (!parsed.ok) return parsed.response;

  const validated = validateUpdateItemPayload(parsed.data);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const dbPatch = itemPatchToDbColumns(validated.data);

  const { data, error } = await db.conn.client
    .from("mdm_items")
    .update(dbPatch)
    .eq("id", id)
    .select(ITEM_SELECT_COLUMNS)
    .maybeSingle();

  if (error) {
    return itemDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
  }

  if (!data) {
    return NextResponse.json({ error: "Item not found." }, { status: 404 });
  }

  return NextResponse.json({
    item: mapItemRowToMdmItem(data as unknown as MdmItemRow),
  });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidItemId(id)) {
    return NextResponse.json({ error: "Invalid item ID." }, { status: 400 });
  }

  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const { data, error } = await db.conn.client
    .from("mdm_items")
    .update({ is_active: false })
    .eq("id", id)
    .select(ITEM_SELECT_COLUMNS)
    .maybeSingle();

  if (error) {
    return itemDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
  }

  if (!data) {
    return NextResponse.json({ error: "Item not found." }, { status: 404 });
  }

  return NextResponse.json({
    item: mapItemRowToMdmItem(data as unknown as MdmItemRow),
  });
}
