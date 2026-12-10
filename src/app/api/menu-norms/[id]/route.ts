import { NextRequest, NextResponse } from "next/server";
import {
  menuNormDbErrorResponse,
  parseJsonRequestBody,
  requireSchoolDb,
} from "@/lib/school-api";
import {
  isValidNormId,
  mapMenuNormRowToRule,
  MENU_NORM_SELECT_COLUMNS,
  menuNormPatchToDbColumns,
  type MenuNormRow,
  validateUpdateMenuNormPayload,
} from "@/lib/menu-norms";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidNormId(id)) {
    return NextResponse.json(
      { error: "Invalid menu norm rule ID." },
      { status: 400 }
    );
  }

  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const parsed = await parseJsonRequestBody(request);
  if (!parsed.ok) return parsed.response;

  const validated = validateUpdateMenuNormPayload(parsed.data);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const dbPatch = menuNormPatchToDbColumns(validated.data);
  const { data, error } = await db.conn.client
    .from("menu_norms")
    .update(dbPatch)
    .eq("id", id)
    .select(MENU_NORM_SELECT_COLUMNS)
    .maybeSingle();

  if (error) {
    return menuNormDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
  }

  if (!data) {
    return NextResponse.json(
      { error: "Menu norm rule not found." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    norm: mapMenuNormRowToRule(data as unknown as MenuNormRow),
  });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidNormId(id)) {
    return NextResponse.json(
      { error: "Invalid menu norm rule ID." },
      { status: 400 }
    );
  }

  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const { data, error } = await db.conn.client
    .from("menu_norms")
    .delete()
    .eq("id", id)
    .select(MENU_NORM_SELECT_COLUMNS)
    .maybeSingle();

  if (error) {
    return menuNormDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
  }

  if (!data) {
    return NextResponse.json(
      { error: "Menu norm rule not found." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    norm: mapMenuNormRowToRule(data as unknown as MenuNormRow),
  });
}
