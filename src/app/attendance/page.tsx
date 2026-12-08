"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ChevronDown, ChevronUp } from "lucide-react";
import { useMdm } from "@/context/MdmContext";
import {
  calculateInvoiceSummary,
  calculateLinesFromAttendance,
  formatInrCurrency,
} from "@/lib/billing-engine";
import type { AttendanceLog, BillingCycle, Weekday } from "@/types/mdm";

const WEEKDAY_MENU_SHORT: Record<Weekday, string> = {
  MON: "Dal • Veg",
  TUE: "Soya • Potato",
  WED: "Chana • Potato",
  THU: "Dal • Veg",
  FRI: "Chana • Egg",
  SAT: "Veg • Potato",
};

const WEEKDAY_NAMES: Record<Weekday, string> = {
  MON: "Monday",
  TUE: "Tuesday",
  WED: "Wednesday",
  THU: "Thursday",
  FRI: "Friday",
  SAT: "Saturday",
};

const WEEK_OPTIONS = [
  {
    id: "w1",
    label: "Week 1 (01–05 Sep)",
    start: "2026-09-01",
    end: "2026-09-05",
  },
  {
    id: "w2",
    label: "Week 2 (07–12 Sep)",
    start: "2026-09-07",
    end: "2026-09-12",
  },
];

export default function AttendancePage() {
  const router = useRouter();
  const {
    schools,
    vendors,
    items,
    norms,
    attendanceLogs,
    updateAttendanceLog,
    createInvoice,
  } = useMdm();

  const [selectedSchoolId, setSelectedSchoolId] = useState(
    schools[1]?.id ?? ""
  );
  const [selectedVendorId, setSelectedVendorId] = useState(
    vendors[0]?.id ?? ""
  );
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("MONTHLY");
  const [selectedWeekId, setSelectedWeekId] = useState("w1");
  const [mode, setMode] = useState<"daily" | "weekday">("daily");
  const [showBreakup, setShowBreakup] = useState(false);
  const [customRates, setCustomRates] = useState<Record<string, number>>({});

  const [weekdayTotals, setWeekdayTotals] = useState<
    Record<Weekday, { c15: number; c68: number }>
  >({
    MON: { c15: 249, c68: 172 },
    TUE: { c15: 237, c68: 163 },
    WED: { c15: 243, c68: 170 },
    THU: { c15: 235, c68: 162 },
    FRI: { c15: 259, c68: 178 },
    SAT: { c15: 222, c68: 149 },
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const schoolParam = params.get("school");
    const cycleParam = params.get("cycle");
    if (schoolParam && schools.some((s) => s.id === schoolParam)) {
      setSelectedSchoolId(schoolParam);
    }
    if (cycleParam === "WEEKLY" || cycleParam === "MONTHLY") {
      setBillingCycle(cycleParam);
    }
  }, [schools]);

  const selectedSchool =
    schools.find((s) => s.id === selectedSchoolId) ?? schools[0];
  const selectedVendor =
    vendors.find((v) => v.id === selectedVendorId) ?? vendors[0];
  const selectedWeek =
    WEEK_OPTIONS.find((w) => w.id === selectedWeekId) ?? WEEK_OPTIONS[0];

  const visibleDailyLogs = useMemo(() => {
    if (billingCycle === "MONTHLY") return attendanceLogs;
    return attendanceLogs.filter(
      (l) => l.date >= selectedWeek.start && l.date <= selectedWeek.end
    );
  }, [attendanceLogs, billingCycle, selectedWeek]);

  const effectiveLogs: AttendanceLog[] = useMemo(() => {
    if (mode === "daily") return visibleDailyLogs;
    return (Object.keys(weekdayTotals) as Weekday[]).map((wd, idx) => ({
      id: `wd-${wd}`,
      schoolId: selectedSchoolId,
      date: `2026-09-0${idx + 1}`,
      weekday: wd,
      students1To5: weekdayTotals[wd].c15,
      students6To8: weekdayTotals[wd].c68,
      isHoliday: false,
    }));
  }, [mode, visibleDailyLogs, weekdayTotals, selectedSchoolId]);

  const computedLines = useMemo(
    () =>
      calculateLinesFromAttendance(effectiveLogs, norms, items, customRates),
    [effectiveLogs, norms, items, customRates]
  );

  const summary = useMemo(
    () => calculateInvoiceSummary(computedLines),
    [computedLines]
  );

  const totalKgs = computedLines
    .filter((l) => l.unit === "KGS")
    .reduce((sum, l) => sum + l.qty, 0);

  function fillWithEnrolled85() {
    const est15 = Math.round(selectedSchool.enrolled1To5 * 0.85);
    const est68 = Math.round(selectedSchool.enrolled6To8 * 0.85);
    for (const row of visibleDailyLogs) {
      if (!row.isHoliday) {
        updateAttendanceLog(row.id, {
          students1To5: est15,
          students6To8: est68,
        });
      }
    }
  }

  function updateWeekdayCount(
    wd: Weekday,
    field: "c15" | "c68",
    val: string
  ) {
    const num = Math.max(0, Number(val) || 0);
    setWeekdayTotals((prev) => ({
      ...prev,
      [wd]: { ...prev[wd], [field]: num },
    }));
  }

  function handleGenerateInvoice() {
    const periodLabel =
      billingCycle === "MONTHLY"
        ? "Monthly • 01–30 Sep 2026"
        : `Weekly • ${selectedWeek.label}`;
    const created = createInvoice({
      vendorId: selectedVendor.id,
      schoolId: selectedSchool.id,
      billingCycle,
      billingMonth: "September 2026",
      periodLabel,
      lines: computedLines,
    });
    router.push(`/invoices/${created.id}`);
  }

  return (
    <div className="space-y-4">
      {/* Page Title & Billing Cycle Segmented Control */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
            New GST Bill
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Enter student counts in the register below to calculate KGs &amp;
            tax.
          </p>
        </div>

        <div className="inline-flex bg-zinc-200/70 dark:bg-zinc-900 p-1 rounded-xl border border-zinc-200/60 dark:border-zinc-800 self-start">
          <button
            type="button"
            onClick={() => setBillingCycle("MONTHLY")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              billingCycle === "MONTHLY"
                ? "bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-xs"
                : "text-zinc-600 dark:text-zinc-400"
            }`}
          >
            Monthly (Preferred)
          </button>
          <button
            type="button"
            onClick={() => setBillingCycle("WEEKLY")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              billingCycle === "WEEKLY"
                ? "bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-xs"
                : "text-zinc-600 dark:text-zinc-400"
            }`}
          >
            Weekly
          </button>
        </div>
      </div>

      {/* School, Vendor & Optional Week Selectors */}
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div>
          <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
            Bill To (School / KMS)
          </label>
          <select
            value={selectedSchoolId}
            onChange={(e) => setSelectedSchoolId(e.target.value)}
            className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
          >
            {schools.map((school) => (
              <option key={school.id} value={school.id}>
                {school.name} ({school.blockName})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
            Supplier (Vendor)
          </label>
          <select
            value={selectedVendorId}
            onChange={(e) => setSelectedVendorId(e.target.value)}
            className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
          >
            {vendors.map((vendor) => (
              <option key={vendor.id} value={vendor.id}>
                {vendor.name}
              </option>
            ))}
          </select>
        </div>

        {billingCycle === "WEEKLY" && mode === "daily" && (
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
              Week Period
            </label>
            <select
              value={selectedWeekId}
              onChange={(e) => setSelectedWeekId(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            >
              {WEEK_OPTIONS.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Compact Attendance Register Table */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="px-4 py-3 border-b border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setMode("daily")}
              className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
                mode === "daily"
                  ? "bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50 shadow-xs"
                  : "text-zinc-500 dark:text-zinc-400"
              }`}
            >
              Daily Register
            </button>
            <button
              type="button"
              onClick={() => setMode("weekday")}
              className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
                mode === "weekday"
                  ? "bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50 shadow-xs"
                  : "text-zinc-500 dark:text-zinc-400"
              }`}
            >
              Weekday Totals
            </button>
          </div>

          {mode === "daily" && (
            <button
              type="button"
              onClick={fillWithEnrolled85}
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              Auto-fill 85% ({Math.round(selectedSchool.enrolled1To5 * 0.85)} /{" "}
              {Math.round(selectedSchool.enrolled6To8 * 0.85)})
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          {mode === "daily" ? (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-zinc-50 dark:bg-zinc-900/60 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <th className="py-2.5 pl-4 pr-2">Date &amp; Menu</th>
                  <th className="py-2.5 px-2 text-center">Class 1–5</th>
                  <th className="py-2.5 px-2 text-center">Class 6–8</th>
                  <th className="py-2.5 pl-2 pr-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80 text-sm">
                {visibleDailyLogs.map((row) => (
                  <tr
                    key={row.id}
                    className={
                      row.isHoliday
                        ? "bg-zinc-50/70 dark:bg-zinc-950/40 opacity-55"
                        : "hover:bg-zinc-50/60 dark:hover:bg-zinc-800/30"
                    }
                  >
                    <td className="py-2 pl-4 pr-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100 font-mono-num text-xs sm:text-sm">
                          {row.date.slice(5)}
                        </span>
                        <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                          {row.weekday}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-400 dark:text-zinc-500 truncate max-w-[130px] sm:max-w-none">
                        {WEEKDAY_MENU_SHORT[row.weekday]}
                      </div>
                    </td>

                    <td className="py-2 px-1.5 text-center">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        disabled={row.isHoliday}
                        value={row.students1To5}
                        onChange={(e) =>
                          updateAttendanceLog(row.id, {
                            students1To5: Math.max(
                              0,
                              Number(e.target.value) || 0
                            ),
                          })
                        }
                        aria-label={`Class 1-5 students on ${row.date}`}
                        className="w-16 sm:w-20 text-center rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-950 px-2 py-1.5 text-sm font-semibold text-zinc-950 dark:text-zinc-50 font-mono-num focus:bg-white dark:focus:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 disabled:opacity-40"
                      />
                    </td>

                    <td className="py-2 px-1.5 text-center">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        disabled={row.isHoliday}
                        value={row.students6To8}
                        onChange={(e) =>
                          updateAttendanceLog(row.id, {
                            students6To8: Math.max(
                              0,
                              Number(e.target.value) || 0
                            ),
                          })
                        }
                        aria-label={`Class 6-8 students on ${row.date}`}
                        className="w-16 sm:w-20 text-center rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-950 px-2 py-1.5 text-sm font-semibold text-zinc-950 dark:text-zinc-50 font-mono-num focus:bg-white dark:focus:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 disabled:opacity-40"
                      />
                    </td>

                    <td className="py-2 pl-2 pr-4 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          updateAttendanceLog(row.id, {
                            isHoliday: !row.isHoliday,
                          })
                        }
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg transition cursor-pointer ${
                          row.isHoliday
                            ? "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300"
                            : "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700"
                        }`}
                      >
                        {row.isHoliday ? "Holiday" : "Open"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-zinc-50 dark:bg-zinc-900/60 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <th className="py-2.5 pl-4 pr-2">Weekday &amp; Menu</th>
                  <th className="py-2.5 px-2 text-center">Total 1–5</th>
                  <th className="py-2.5 pl-2 pr-4 text-center">Total 6–8</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80 text-sm">
                {(Object.keys(WEEKDAY_NAMES) as Weekday[]).map((wd) => (
                  <tr key={wd}>
                    <td className="py-2.5 pl-4 pr-2">
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100 text-xs sm:text-sm">
                        {WEEKDAY_NAMES[wd]}
                      </div>
                      <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                        {WEEKDAY_MENU_SHORT[wd]}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-center">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        value={weekdayTotals[wd].c15}
                        onChange={(e) =>
                          updateWeekdayCount(wd, "c15", e.target.value)
                        }
                        className="w-20 text-center rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-950 px-2 py-1.5 text-sm font-semibold text-zinc-950 dark:text-zinc-50 font-mono-num focus:bg-white dark:focus:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                      />
                    </td>
                    <td className="py-2.5 pl-2 pr-4 text-center">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        value={weekdayTotals[wd].c68}
                        onChange={(e) =>
                          updateWeekdayCount(wd, "c68", e.target.value)
                        }
                        className="w-20 text-center rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-950 px-2 py-1.5 text-sm font-semibold text-zinc-950 dark:text-zinc-50 font-mono-num focus:bg-white dark:focus:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Clean Bill Summary & Generate Action Card */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              {billingCycle === "MONTHLY" ? "Monthly Bill" : "Weekly Bill"} •{" "}
              {totalKgs.toFixed(2)} KGs total
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-zinc-950 dark:text-zinc-50 font-mono-num mt-0.5">
              ₹{formatInrCurrency(summary.grandTotal)}
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Subtotal ₹{formatInrCurrency(summary.subtotal)} + GST ₹
              {formatInrCurrency(summary.totalTax)} •{" "}
              <button
                type="button"
                onClick={() => setShowBreakup((v) => !v)}
                className="inline-flex items-center gap-0.5 font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                {showBreakup ? "Hide 11 items" : "View & edit rates"}
                {showBreakup ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handleGenerateInvoice}
            className="inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-semibold text-sm px-5 py-3 rounded-xl shadow-xs transition cursor-pointer shrink-0"
          >
            Create &amp; Print A4 Bill
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Collapsible 11-Item & Rate Override Table */}
        {showBreakup && (
          <div className="border-t border-zinc-200 dark:border-zinc-800 overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-zinc-50 dark:bg-zinc-900/60 text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-800">
                <tr>
                  <th className="py-2.5 pl-4 pr-2 font-semibold">Item</th>
                  <th className="py-2.5 px-2 font-semibold text-right">Qty</th>
                  <th className="py-2.5 px-2 font-semibold text-right">
                    Rate (₹)
                  </th>
                  <th className="py-2.5 px-2 font-semibold text-right">GST</th>
                  <th className="py-2.5 pl-2 pr-4 font-semibold text-right">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                {computedLines.map((line) => (
                  <tr key={line.itemId}>
                    <td className="py-2 pl-4 pr-2 font-medium text-zinc-900 dark:text-zinc-100">
                      {line.description}
                    </td>
                    <td className="py-2 px-2 text-right font-mono-num text-zinc-600 dark:text-zinc-300">
                      {line.unit === "KGS" ? line.qty.toFixed(3) : line.qty}{" "}
                      <span className="text-[11px] text-zinc-400">
                        {line.unit}
                      </span>
                    </td>
                    <td className="py-2 px-2 text-right">
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        value={line.rate}
                        onChange={(e) =>
                          setCustomRates((prev) => ({
                            ...prev,
                            [line.itemId]: Math.max(
                              0,
                              Number(e.target.value) || 0
                            ),
                          }))
                        }
                        aria-label={`Rate for ${line.description}`}
                        className="w-16 text-right rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2 py-1 text-xs font-semibold font-mono-num"
                      />
                    </td>
                    <td className="py-2 px-2 text-right font-mono-num text-zinc-500 dark:text-zinc-400">
                      {line.gstRate}%
                    </td>
                    <td className="py-2 pl-2 pr-4 text-right font-semibold font-mono-num text-zinc-900 dark:text-zinc-100">
                      ₹{formatInrCurrency(line.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
