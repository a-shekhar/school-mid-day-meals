import { NextRequest, NextResponse } from "next/server";
import {
  attendanceDbErrorResponse,
  parseJsonRequestBody,
  requireSchoolDb,
} from "@/lib/school-api";
import { isValidUuid } from "@/lib/db-helpers";
import { isValidYearMonth } from "@/lib/items";
import {
  ATTENDANCE_SELECT_COLUMNS,
  mapAttendanceRowToEntry,
  type MonthlyAttendanceRow,
  validateUpsertAttendancePayload,
} from "@/lib/attendance";

export async function GET(request: NextRequest) {
  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const schoolIdParam = request.nextUrl.searchParams.get("schoolId");
  const yearMonthParam = request.nextUrl.searchParams.get("yearMonth");

  let query = db.conn.client
    .from("monthly_attendance")
    .select(ATTENDANCE_SELECT_COLUMNS)
    .order("year_month", { ascending: false })
    .order("updated_at", { ascending: false });

  if (schoolIdParam !== null && schoolIdParam !== "") {
    if (!isValidUuid(schoolIdParam)) {
      return NextResponse.json(
        { error: "Invalid schoolId filter." },
        { status: 400 }
      );
    }
    query = query.eq("school_id", schoolIdParam);
  }

  if (yearMonthParam !== null && yearMonthParam !== "") {
    if (!isValidYearMonth(yearMonthParam)) {
      return NextResponse.json(
        { error: "Invalid yearMonth filter. Use YYYY-MM format." },
        { status: 400 }
      );
    }
    query = query.eq("year_month", yearMonthParam);
  }

  const { data, error } = await query;
  if (error) {
    return attendanceDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
  }

  const attendance = ((data ?? []) as unknown as MonthlyAttendanceRow[]).map(
    mapAttendanceRowToEntry
  );
  return NextResponse.json({ attendance });
}

export async function PUT(request: NextRequest) {
  const db = requireSchoolDb();
  if (!db.ok) return db.response;

  const parsed = await parseJsonRequestBody(request);
  if (!parsed.ok) return parsed.response;

  const validated = validateUpsertAttendancePayload(parsed.data);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const { schoolId, yearMonth, students1To5, students6To8 } = validated.data;

  const { data: existing, error: fetchErr } = await db.conn.client
    .from("monthly_attendance")
    .select(ATTENDANCE_SELECT_COLUMNS)
    .eq("school_id", schoolId)
    .eq("year_month", yearMonth)
    .maybeSingle();

  if (fetchErr) {
    return attendanceDbErrorResponse(fetchErr, db.conn.keyMode, db.conn.schema);
  }

  if (existing) {
    const existingRow = existing as unknown as MonthlyAttendanceRow;
    const { data, error } = await db.conn.client
      .from("monthly_attendance")
      .update({
        students_1_5: students1To5,
        students_6_8: students6To8,
      })
      .eq("id", existingRow.id)
      .select(ATTENDANCE_SELECT_COLUMNS)
      .single();

    if (error) {
      return attendanceDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
    }

    return NextResponse.json({
      entry: mapAttendanceRowToEntry(data as unknown as MonthlyAttendanceRow),
    });
  }

  const { data, error } = await db.conn.client
    .from("monthly_attendance")
    .insert({
      school_id: schoolId,
      year_month: yearMonth,
      students_1_5: students1To5,
      students_6_8: students6To8,
    })
    .select(ATTENDANCE_SELECT_COLUMNS)
    .single();

  if (error) {
    return attendanceDbErrorResponse(error, db.conn.keyMode, db.conn.schema);
  }

  return NextResponse.json(
    {
      entry: mapAttendanceRowToEntry(data as unknown as MonthlyAttendanceRow),
    },
    { status: 201 }
  );
}
