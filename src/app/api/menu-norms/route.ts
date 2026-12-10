import { NextRequest, NextResponse } from "next/server";
import {
  menuNormDbErrorResponse,
  parseJsonRequestBody,
  requireSchoolDb,
} from "@/lib/school-api";
import { asPlainObject } from "@/lib/db-helpers";
import {
  buildMenuNormId,
  isValidNormId,
  mapMenuNormRowToRule,
  MENU_NORM_SELECT_COLUMNS,
  menuNormPatchToDbColumns,
  type MenuNormRow,
  validateCreateMenuNormPayload,
  validateUpdateMenuNormPayload,
} from "@/lib/menu-norms";

export async function GET(request: NextRequest) {
  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const weekdayParam = request.nextUrl.searchParams.get("weekday");

  let query = db.conn.client
    .from("menu_norms")
    .select(MENU_NORM_SELECT_COLUMNS)
    .order("weekday", { ascending: true })
    .order("id", { ascending: true });

  if (weekdayParam) {
    query = query.eq("weekday", weekdayParam);
  }

  const { data, error } = await query;
  if (error) {
    return menuNormDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
  }

  const norms = ((data ?? []) as unknown as MenuNormRow[]).map(
    mapMenuNormRowToRule
  );
  return NextResponse.json({ norms });
}

export async function POST(request: NextRequest) {
  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const parsed = await parseJsonRequestBody(request);
  if (!parsed.ok) return parsed.response;

  const validated = validateCreateMenuNormPayload(parsed.data);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const id =
    validated.data.id ??
    buildMenuNormId(validated.data.weekday, validated.data.itemId);

  const insertPayload = {
    id,
    weekday: validated.data.weekday,
    item_id: validated.data.itemId,
    grams_or_qty_1_5: validated.data.gramsOrQty1To5,
    grams_or_qty_6_8: validated.data.gramsOrQty6To8,
    unit: validated.data.unit,
  };

  const { data, error } = await db.conn.client
    .from("menu_norms")
    .insert(insertPayload)
    .select(MENU_NORM_SELECT_COLUMNS)
    .single();

  if (error) {
    return menuNormDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
  }

  return NextResponse.json(
    { norm: mapMenuNormRowToRule(data as unknown as MenuNormRow) },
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
      { error: "updates must be a non-empty array of menu norm patches." },
      { status: 400 }
    );
  }

  const validatedUpdates: { id: string; dbPatch: Record<string, unknown> }[] =
    [];
  for (const rawRule of bodyObj.updates) {
    const entry = asPlainObject(rawRule);
    if (!entry || typeof entry.id !== "string" || !isValidNormId(entry.id)) {
      return NextResponse.json(
        { error: "Each update entry requires a valid menu norm rule id." },
        { status: 400 }
      );
    }
    const { id, ...rest } = entry;
    const validated = validateUpdateMenuNormPayload(rest);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }
    validatedUpdates.push({
      id: id.trim(),
      dbPatch: menuNormPatchToDbColumns(validated.data),
    });
  }

  for (const upd of validatedUpdates) {
    const { error } = await db.conn.client
      .from("menu_norms")
      .update(upd.dbPatch)
      .eq("id", upd.id);
    if (error) {
      return menuNormDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
    }
  }

  const { data, error } = await db.conn.client
    .from("menu_norms")
    .select(MENU_NORM_SELECT_COLUMNS)
    .order("weekday", { ascending: true })
    .order("id", { ascending: true });

  if (error) {
    return menuNormDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
  }

  const norms = ((data ?? []) as unknown as MenuNormRow[]).map(
    mapMenuNormRowToRule
  );
  return NextResponse.json({ norms });
}
