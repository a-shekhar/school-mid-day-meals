import { NextRequest, NextResponse } from "next/server";
import {
  parseJsonRequestBody,
  requireSchoolDb,
  schoolDbErrorResponse,
} from "@/lib/school-api";
import {
  mapSchoolRowToSchool,
  SCHOOL_SELECT_COLUMNS,
  schoolPatchToDbColumns,
  type SchoolRow,
  validateCreateSchoolPayload,
} from "@/lib/schools";

export async function GET(request: NextRequest) {
  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const statusParam = request.nextUrl.searchParams.get("status") ?? "active";
  let query = db.conn.client
    .from("schools")
    .select(SCHOOL_SELECT_COLUMNS)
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
    return schoolDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
  }

  const schools = ((data ?? []) as SchoolRow[]).map(mapSchoolRowToSchool);
  return NextResponse.json({ schools });
}

export async function POST(request: NextRequest) {
  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const parsed = await parseJsonRequestBody(request);
  if (!parsed.ok) return parsed.response;

  const validated = validateCreateSchoolPayload(parsed.data);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const insertPayload = {
    ...schoolPatchToDbColumns(validated.data),
    is_active: true,
    deleted_at: null,
  };

  const { data, error } = await db.conn.client
    .from("schools")
    .insert(insertPayload)
    .select(SCHOOL_SELECT_COLUMNS)
    .single();

  if (error) {
    return schoolDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
  }

  return NextResponse.json(
    { school: mapSchoolRowToSchool(data as SchoolRow) },
    { status: 201 }
  );
}
