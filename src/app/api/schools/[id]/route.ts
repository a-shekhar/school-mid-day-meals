import { NextRequest, NextResponse } from "next/server";
import {
  parseJsonRequestBody,
  requireSchoolDb,
  schoolDbErrorResponse,
} from "@/lib/school-api";
import {
  isValidUuid,
  mapSchoolRowToSchool,
  SCHOOL_SELECT_COLUMNS,
  schoolPatchToDbColumns,
  type SchoolRow,
  validateUpdateSchoolPayload,
} from "@/lib/schools";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid school ID." }, { status: 400 });
  }

  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const { data, error } = await db.conn.client
    .from("schools")
    .select(SCHOOL_SELECT_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    return schoolDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
  }

  if (!data) {
    return NextResponse.json({ error: "School not found." }, { status: 404 });
  }

  return NextResponse.json({ school: mapSchoolRowToSchool(data as SchoolRow) });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid school ID." }, { status: 400 });
  }

  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const parsed = await parseJsonRequestBody(request);
  if (!parsed.ok) return parsed.response;

  const validated = validateUpdateSchoolPayload(parsed.data);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const dbPatch = schoolPatchToDbColumns(validated.data);

  const { data, error } = await db.conn.client
    .from("schools")
    .update(dbPatch)
    .eq("id", id)
    .select(SCHOOL_SELECT_COLUMNS)
    .maybeSingle();

  if (error) {
    return schoolDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
  }

  if (!data) {
    return NextResponse.json({ error: "School not found." }, { status: 404 });
  }

  return NextResponse.json({ school: mapSchoolRowToSchool(data as SchoolRow) });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid school ID." }, { status: 400 });
  }

  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  // Check existence first so repeated DELETE stays idempotent while missing IDs 404
  const { data: existing, error: fetchError } = await db.conn.client
    .from("schools")
    .select(SCHOOL_SELECT_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (fetchError) {
    return schoolDbErrorResponse(fetchError, db.conn.keyMode, db.conn.schema);
  }

  if (!existing) {
    return NextResponse.json({ error: "School not found." }, { status: 404 });
  }

  const existingRow = existing as SchoolRow;
  if (!existingRow.is_active) {
    return NextResponse.json({ school: mapSchoolRowToSchool(existingRow) });
  }

  const { data, error } = await db.conn.client
    .from("schools")
    .update({
      is_active: false,
      deleted_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select(SCHOOL_SELECT_COLUMNS)
    .single();

  if (error) {
    return schoolDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
  }

  return NextResponse.json({ school: mapSchoolRowToSchool(data as SchoolRow) });
}
