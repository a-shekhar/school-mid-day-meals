"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Coins,
  CopyPlus,
  History,
  Info,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Wheat,
} from "lucide-react";
import { SchoolFormModal } from "@/components/SchoolFormModal";
import { VendorFormModal } from "@/components/VendorFormModal";
import { useLanguage } from "@/context/LanguageContext";
import { useMdm } from "@/context/MdmContext";
import {
  calculateInvoiceSummary,
  calculateLinesFromWeekdayAttendance,
  calculateRiceQtyKg,
  distributeMonthlyAttendance,
  formatBillingMonthLabel,
  formatInrCurrency,
  getCurrentYearMonth,
  getMonthPeriodLabel,
  getMonthWeekdayCounts,
  getWeekdayWeightsForMonth,
  resolveItemRates,
  solveAttendanceForBudget,
  solveAttendanceForSeparateBudgets,
  WEEKDAYS,
} from "@/lib/billing-engine";
import {
  formatItemTitle,
  formatMonthLocalized,
  getNextYearMonth,
} from "@/lib/i18n";
import type {
  BudgetAllocationMode,
  CalculationMode,
  Invoice,
  MdmItem,
  RateSource,
  SeparateBudgetBillPreference,
  Weekday,
  WeekdayDistributionMode,
} from "@/types/mdm";

const WEEKDAY_NAMES: Record<Weekday, { en: string; hi: string }> = {
  MON: { en: "Monday", hi: "सोमवार" },
  TUE: { en: "Tuesday", hi: "मंगलवार" },
  WED: { en: "Wednesday", hi: "बुधवार" },
  THU: { en: "Thursday", hi: "गुरूवार" },
  FRI: { en: "Friday", hi: "शुक्रवार" },
  SAT: { en: "Saturday", hi: "शनिवार" },
};

const BUDGET_PRESETS = [10000, 25000, 50000, 100000];

const RATE_SOURCE_STYLE: Record<
  RateSource,
  { en: string; hi: string; className: string }
> = {
  CUSTOM_BILL: {
    en: "Edited",
    hi: "बदला हुआ",
    className:
      "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300",
  },
  VENDOR_MONTH: {
    en: "Vendor Month",
    hi: "दुकान-माह",
    className:
      "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300",
  },
  VENDOR_DEFAULT: {
    en: "Vendor",
    hi: "दुकान",
    className:
      "bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300",
  },
  GLOBAL_MONTH: {
    en: "Month",
    hi: "मासिक",
    className:
      "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300",
  },
  GLOBAL_DEFAULT: {
    en: "Default",
    hi: "सामान्य",
    className: "bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400",
  },
};

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getMonthEndIsoDate(yearMonth: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(yearMonth);
  if (!match) return getTodayIsoDate();
  const y = Number(match[1]);
  const m = Number(match[2]);
  const lastDay = new Date(y, m, 0).getDate();
  return `${match[1]}-${match[2]}-${String(lastDay).padStart(2, "0")}`;
}

function formatShortItemLabel(name: string): string {
  const cleaned = name.replace(/\s*\([^)]*\)\s*/g, " ").trim();
  return cleaned
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
    .join(" ");
}

type InvoicePrefillState =
  | {
      kind: "SEPARATE_TWO_BILLS";
      budget1To5: string;
      budget6To8: string;
    }
  | {
      kind: "COMBINED_BUDGET";
      budget: string;
      share15Pct?: number;
    }
  | {
      kind: "ATTENDANCE";
      students1To5: string;
      students6To8: string;
    };

function deriveExcludedItemIds(src: Invoice, masterItems: MdmItem[]): string[] {
  if (masterItems.length === 0 || src.lines.length === 0) return [];
  const presentIds = new Set(src.lines.map((l) => l.itemId));
  return masterItems
    .filter(
      (item) =>
        item.isActive !== false &&
        !item.isGovtSupplied &&
        !presentIds.has(item.id)
    )
    .map((item) => item.id);
}

function deriveInvoicePrefill(
  src: Invoice,
  allInvoices: Invoice[]
): InvoicePrefillState | null {
  if (
    src.calculationMode === "BUDGET_TO_ATTENDANCE" &&
    src.targetBudget !== undefined
  ) {
    const c15Count = src.totalStudents1To5 ?? 0;
    const c68Count = src.totalStudents6To8 ?? 0;
    const is15Only = c15Count > 0 && c68Count === 0;
    const is68Only = c68Count > 0 && c15Count === 0;
    const hasClassPeriodTag =
      src.periodLabel.includes("Class 1–5") ||
      src.periodLabel.includes("Class 6–8");

    if (hasClassPeriodTag && (is15Only || is68Only)) {
      const sibling = allInvoices.find(
        (inv) =>
          inv.id !== src.id &&
          inv.buyer.id === src.buyer.id &&
          inv.yearMonth === src.yearMonth &&
          inv.status !== "CANCELLED" &&
          inv.calculationMode === "BUDGET_TO_ATTENDANCE" &&
          inv.targetBudget !== undefined &&
          (is15Only
            ? (inv.totalStudents6To8 ?? 0) > 0 &&
              (inv.totalStudents1To5 ?? 0) === 0
            : (inv.totalStudents1To5 ?? 0) > 0 &&
              (inv.totalStudents6To8 ?? 0) === 0)
      );
      return {
        kind: "SEPARATE_TWO_BILLS",
        budget1To5: String(is15Only ? src.targetBudget : sibling?.targetBudget ?? 0),
        budget6To8: String(is68Only ? src.targetBudget : sibling?.targetBudget ?? 0),
      };
    }

    return {
      kind: "COMBINED_BUDGET",
      budget: String(src.targetBudget),
      share15Pct: is15Only ? 100 : is68Only ? 0 : undefined,
    };
  }

  if (
    src.totalStudents1To5 !== undefined ||
    src.totalStudents6To8 !== undefined
  ) {
    return {
      kind: "ATTENDANCE",
      students1To5: String(src.totalStudents1To5 ?? 0),
      students6To8: String(src.totalStudents6To8 ?? 0),
    };
  }

  return null;
}

export default function AttendancePage() {
  const router = useRouter();
  const { lang, t, tb } = useLanguage();
  const {
    schools,
    schoolsLoading,
    createSchool,
    vendors,
    vendorsLoading,
    createVendor,
    items,
    itemsLoading,
    itemsError,
    rateOverrides,
    ratesError,
    norms,
    normsError,
    monthlyAttendance,
    attendanceError,
    invoices,
    refreshItemsAndRates,
    refreshNorms,
    refreshAttendance,
    upsertMonthlyAttendance,
    saveRateOverrides,
    createInvoice,
  } = useMdm();

  const [selectedSchoolId, setSelectedSchoolId] = useState(
    schools[0]?.id ?? ""
  );
  const [selectedVendorId, setSelectedVendorId] = useState(
    vendors[0]?.id ?? ""
  );
  const [yearMonth, setYearMonth] = useState(() => getCurrentYearMonth());
  const [invoiceDate, setInvoiceDate] = useState(() => getTodayIsoDate());
  const [calcMode, setCalcMode] =
    useState<CalculationMode>("ATTENDANCE_TO_BILL");
  const [distributionMode, setDistributionMode] =
    useState<WeekdayDistributionMode>("CALENDAR");

  // Case 1 inputs (Notebook monthly total per class group)
  const [students1To5Input, setStudents1To5Input] = useState("");
  const [students6To8Input, setStudents6To8Input] = useState("");
  const [attendanceSaveStatus, setAttendanceSaveStatus] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const [attendanceSaveError, setAttendanceSaveError] = useState<string | null>(
    null
  );
  const attendanceSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const skipNextAttendanceSyncRef = useRef(false);
  const skipNextShareResetRef = useRef(false);
  const appliedFromInvoiceRef = useRef<string | null>(null);
  const [copiedBannerText, setCopiedBannerText] = useState<string | null>(null);

  // Case 2 inputs (Govt sanctioned budget -> zero-balance attendance distribution)
  const [budgetAllocationMode, setBudgetAllocationMode] =
    useState<BudgetAllocationMode>("COMBINED");
  const [budgetInput, setBudgetInput] = useState("50000");
  const [customShare15Pct, setCustomShare15Pct] = useState<number | null>(null);
  const [budget1To5Input, setBudget1To5Input] = useState("25000");
  const [budget6To8Input, setBudget6To8Input] = useState("15000");
  const [separateBillPref, setSeparateBillPref] =
    useState<SeparateBudgetBillPreference>("COMBINED_BILL");
  const [activeBreakupBillTab, setActiveBreakupBillTab] = useState<
    "1_5" | "6_8"
  >("1_5");

  // Shared options
  const [includeRiceInBill, setIncludeRiceInBill] = useState(false);
  const [excludedItemIds, setExcludedItemIds] = useState<string[]>([]);
  const [showWeekdaySplit, setShowWeekdaySplit] = useState(false);
  const [showBreakup, setShowBreakup] = useState(false);
  const [customRates, setCustomRates] = useState<Record<string, number>>({});
  const [savingBillRates, setSavingBillRates] = useState(false);
  const [rateSaveNotice, setRateSaveNotice] = useState<string | null>(null);
  const [creatingInvoice, setCreatingInvoice] = useState(false);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);

  // Quick-add modals when user has no school/vendor yet
  const [schoolModalOpen, setSchoolModalOpen] = useState(false);
  const [vendorModalOpen, setVendorModalOpen] = useState(false);

  // Sync URL query params (school, mode, month, fromInvoice)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const schoolParam = params.get("school");
    const modeParam = params.get("mode");
    const monthParam = params.get("month");
    const fromInvoiceParam = params.get("fromInvoice");

    if (
      fromInvoiceParam &&
      appliedFromInvoiceRef.current !== fromInvoiceParam &&
      invoices.length > 0 &&
      (!itemsLoading || items.length > 0)
    ) {
      const src = invoices.find((inv) => inv.id === fromInvoiceParam);
      if (src) {
        appliedFromInvoiceRef.current = fromInvoiceParam;
        if (schools.some((s) => s.id === src.buyer.id)) {
          setSelectedSchoolId(src.buyer.id);
        }
        if (vendors.some((v) => v.id === src.vendor.id)) {
          setSelectedVendorId(src.vendor.id);
        }
        const nextMonth = getNextYearMonth(src.yearMonth);
        if (nextMonth) {
          setYearMonth(nextMonth);
        }
        if (src.calculationMode) {
          setCalcMode(src.calculationMode);
        }
        setIncludeRiceInBill(Boolean(src.includeRiceInBill));
        setExcludedItemIds(deriveExcludedItemIds(src, items));
        const prefill = deriveInvoicePrefill(src, invoices);
        if (prefill?.kind === "SEPARATE_TWO_BILLS") {
          setBudgetAllocationMode("SEPARATE");
          setSeparateBillPref("TWO_BILLS");
          setBudget1To5Input(prefill.budget1To5);
          setBudget6To8Input(prefill.budget6To8);
        } else if (prefill?.kind === "COMBINED_BUDGET") {
          setBudgetAllocationMode("COMBINED");
          setBudgetInput(prefill.budget);
          if (prefill.share15Pct !== undefined) {
            if (schools.some((s) => s.id === src.buyer.id)) {
              skipNextShareResetRef.current = true;
            }
            setCustomShare15Pct(prefill.share15Pct);
          }
        } else if (prefill?.kind === "ATTENDANCE") {
          skipNextAttendanceSyncRef.current = true;
          setStudents1To5Input(prefill.students1To5);
          setStudents6To8Input(prefill.students6To8);
        }
        setCopiedBannerText(
          `#${src.slNo} (${src.billingMonth})`
        );
        return;
      }
    }

    if (schoolParam && schools.some((s) => s.id === schoolParam)) {
      setSelectedSchoolId(schoolParam);
    } else if (
      schools.length > 0 &&
      !schools.some((s) => s.id === selectedSchoolId)
    ) {
      setSelectedSchoolId(schools[0].id);
    } else if (schools.length === 0 && selectedSchoolId !== "") {
      setSelectedSchoolId("");
    }

    if (vendors.length > 0 && !vendors.some((v) => v.id === selectedVendorId)) {
      setSelectedVendorId(vendors[0].id);
    } else if (vendors.length === 0 && selectedVendorId !== "") {
      setSelectedVendorId("");
    }

    if (modeParam === "budget") {
      setCalcMode("BUDGET_TO_ATTENDANCE");
    } else if (modeParam === "attendance") {
      setCalcMode("ATTENDANCE_TO_BILL");
    }

    if (monthParam && /^\d{4}-\d{2}$/.test(monthParam)) {
      setYearMonth(monthParam);
    }
  }, [schools, selectedSchoolId, vendors, selectedVendorId, invoices, items, itemsLoading]);

  const selectedSchool = schools.find((s) => s.id === selectedSchoolId) ?? null;
  const selectedVendor = vendors.find((v) => v.id === selectedVendorId) ?? null;

  // Previous bills context for the selected school
  const existingBillForMonth = useMemo(() => {
    if (!selectedSchoolId) return null;
    return (
      invoices.find(
        (inv) =>
          inv.buyer.id === selectedSchoolId &&
          inv.yearMonth === yearMonth &&
          inv.status !== "CANCELLED"
      ) ?? null
    );
  }, [invoices, selectedSchoolId, yearMonth]);

  const latestSchoolBill = useMemo(() => {
    if (!selectedSchoolId) return null;
    return (
      invoices.find(
        (inv) =>
          inv.buyer.id === selectedSchoolId && inv.status !== "CANCELLED"
      ) ?? null
    );
  }, [invoices, selectedSchoolId]);

  const monthWeekdayCounts = useMemo(
    () => getMonthWeekdayCounts(yearMonth),
    [yearMonth]
  );

  const totalOpenDays = useMemo(
    () => WEEKDAYS.reduce((sum, wd) => sum + monthWeekdayCounts[wd], 0),
    [monthWeekdayCounts]
  );

  const dayWeights = useMemo(
    () => getWeekdayWeightsForMonth(yearMonth, distributionMode),
    [yearMonth, distributionMode]
  );

  // Sync Case 1 inputs when school, month, or fetched attendance changes
  useEffect(() => {
    if (skipNextAttendanceSyncRef.current) {
      skipNextAttendanceSyncRef.current = false;
      return;
    }

    if (attendanceSaveTimerRef.current) {
      clearTimeout(attendanceSaveTimerRef.current);
      attendanceSaveTimerRef.current = null;
    }
    setAttendanceSaveStatus("idle");
    setAttendanceSaveError(null);

    if (!selectedSchoolId) {
      setStudents1To5Input("");
      setStudents6To8Input("");
      return;
    }
    const saved = monthlyAttendance.find(
      (r) => r.schoolId === selectedSchoolId && r.yearMonth === yearMonth
    );
    if (saved) {
      setStudents1To5Input(String(saved.students1To5));
      setStudents6To8Input(String(saved.students6To8));
      return;
    }
    const school = schools.find((s) => s.id === selectedSchoolId);
    if (school) {
      const est15 = Math.round(school.enrolled1To5 * 0.85 * totalOpenDays);
      const est68 = Math.round(school.enrolled6To8 * 0.85 * totalOpenDays);
      setStudents1To5Input(String(est15));
      setStudents6To8Input(String(est68));
    }
  }, [selectedSchoolId, yearMonth, schools, monthlyAttendance, totalOpenDays]);

  useEffect(() => {
    return () => {
      if (attendanceSaveTimerRef.current) {
        clearTimeout(attendanceSaveTimerRef.current);
      }
    };
  }, []);

  // Reset manual class ratio override when switching schools
  useEffect(() => {
    if (skipNextShareResetRef.current) {
      skipNextShareResetRef.current = false;
      return;
    }
    setCustomShare15Pct(null);
  }, [selectedSchoolId]);

  // Reset ephemeral per-bill rate tweaks when vendor or billing month changes
  useEffect(() => {
    setCustomRates({});
    setRateSaveNotice(null);
  }, [selectedVendorId, yearMonth]);

  const resolvedRates = useMemo(
    () =>
      resolveItemRates(items, rateOverrides, {
        vendorId: selectedVendorId || null,
        yearMonth,
        customRates,
      }),
    [items, rateOverrides, selectedVendorId, yearMonth, customRates]
  );

  const customOverrideCount = Object.keys(customRates).length;
  const activeCardOverrideCount = useMemo(
    () =>
      Object.values(resolvedRates.resolvedByItem).filter(
        (r) => r.baseSource !== "GLOBAL_DEFAULT"
      ).length,
    [resolvedRates]
  );

  const weekdayMenuSummary = useMemo(() => {
    const itemById = new Map(items.map((item) => [item.id, item]));
    const summary = {} as Record<Weekday, string>;
    for (const wd of WEEKDAYS) {
      const names = norms
        .filter((r) => r.weekday === wd)
        .map((r) => {
          const item = itemById.get(r.itemId);
          if (!item) return r.itemId;
          return lang === "hi"
            ? item.hindiName || formatShortItemLabel(item.name)
            : formatShortItemLabel(item.name);
        });
      summary[wd] =
        names.length > 0
          ? names.join(" • ")
          : t("Common daily staples", "रोज़ाना की सामान्य सामग्री");
    }
    return summary;
  }, [norms, items, lang, t]);

  const govtSuppliedItems = useMemo(
    () => items.filter((item) => item.isGovtSupplied),
    [items]
  );
  const primaryGovtItem = govtSuppliedItems[0] ?? null;
  const riceTargetIds = useMemo(
    () =>
      govtSuppliedItems.length > 0
        ? govtSuppliedItems.map((item) => item.id)
        : ["i-rice"],
    [govtSuppliedItems]
  );
  const riceNormRule = useMemo(
    () =>
      norms.find(
        (r) => riceTargetIds.includes(r.itemId) && r.weekday === "ALL"
      ) ?? norms.find((r) => riceTargetIds.includes(r.itemId)),
    [norms, riceTargetIds]
  );
  const hasZeroRateGovtItem = useMemo(
    () => riceTargetIds.some((id) => (resolvedRates.rateMap[id] ?? 0) === 0),
    [riceTargetIds, resolvedRates.rateMap]
  );

  const schoolDefaultShare15Pct = useMemo(() => {
    if (!selectedSchool) return 59;
    const total = selectedSchool.enrolled1To5 + selectedSchool.enrolled6To8;
    if (total <= 0) return 100;
    return Math.round((selectedSchool.enrolled1To5 / total) * 100);
  }, [selectedSchool]);

  const activeShare15Pct = customShare15Pct ?? schoolDefaultShare15Pct;

  const case1Students1To5 = Math.max(
    0,
    Math.round(Number(students1To5Input) || 0)
  );
  const case1Students6To8 = Math.max(
    0,
    Math.round(Number(students6To8Input) || 0)
  );

  const case1WeekdaySplit = useMemo(
    () =>
      distributeMonthlyAttendance(
        case1Students1To5,
        case1Students6To8,
        dayWeights
      ),
    [case1Students1To5, case1Students6To8, dayWeights]
  );

  const case1Lines = useMemo(
    () =>
      calculateLinesFromWeekdayAttendance(case1WeekdaySplit, norms, items, {
        customRates: resolvedRates.rateMap,
        includeGovtSupplied: includeRiceInBill,
        excludedItemIds,
      }),
    [
      case1WeekdaySplit,
      norms,
      items,
      resolvedRates.rateMap,
      includeRiceInBill,
      excludedItemIds,
    ]
  );

  const case1Summary = useMemo(
    () => calculateInvoiceSummary(case1Lines),
    [case1Lines]
  );

  const case1RiceQtyKg = useMemo(
    () => calculateRiceQtyKg(case1WeekdaySplit, norms, riceTargetIds),
    [case1WeekdaySplit, norms, riceTargetIds]
  );

  const targetBudget = Math.max(0, Number(budgetInput) || 0);
  const targetBudget1To5 = Math.max(0, Number(budget1To5Input) || 0);
  const targetBudget6To8 = Math.max(0, Number(budget6To8Input) || 0);

  const isCombinedBudgetMode =
    calcMode === "BUDGET_TO_ATTENDANCE" && budgetAllocationMode === "COMBINED";
  const isSeparateBudgetMode =
    calcMode === "BUDGET_TO_ATTENDANCE" && budgetAllocationMode === "SEPARATE";
  const isTwoSeparateBills =
    isSeparateBudgetMode && separateBillPref === "TWO_BILLS";

  const case2Result = useMemo(
    () =>
      solveAttendanceForBudget({
        targetAmount: isCombinedBudgetMode ? targetBudget : 0,
        share1To5: activeShare15Pct / 100,
        dayWeights,
        norms,
        items,
        customRates: resolvedRates.rateMap,
        includeGovtSupplied: includeRiceInBill,
        excludedItemIds,
      }),
    [
      isCombinedBudgetMode,
      targetBudget,
      activeShare15Pct,
      dayWeights,
      norms,
      items,
      resolvedRates.rateMap,
      includeRiceInBill,
      excludedItemIds,
    ]
  );

  const separateBudgetResult = useMemo(
    () =>
      solveAttendanceForSeparateBudgets({
        budget1To5: isSeparateBudgetMode ? targetBudget1To5 : 0,
        budget6To8: isSeparateBudgetMode ? targetBudget6To8 : 0,
        dayWeights,
        norms,
        items,
        customRates: resolvedRates.rateMap,
        includeGovtSupplied: includeRiceInBill,
        excludedItemIds,
      }),
    [
      isSeparateBudgetMode,
      targetBudget1To5,
      targetBudget6To8,
      dayWeights,
      norms,
      items,
      resolvedRates.rateMap,
      includeRiceInBill,
      excludedItemIds,
    ]
  );

  const sepBill15 = separateBudgetResult.class1To5Only;
  const sepBill68 = separateBudgetResult.class6To8Only;
  const sepCombined = separateBudgetResult.combined;
  const hasSepBill15 = sepBill15.summary.grandTotal > 0;
  const hasSepBill68 = sepBill68.summary.grandTotal > 0;
  const separateBillsCount = (hasSepBill15 ? 1 : 0) + (hasSepBill68 ? 1 : 0);

  const effectiveBreakupTab: "1_5" | "6_8" =
    activeBreakupBillTab === "1_5"
      ? hasSepBill15 || !hasSepBill68
        ? "1_5"
        : "6_8"
      : hasSepBill68 || !hasSepBill15
      ? "6_8"
      : "1_5";

  const twoBillsWeekdaySplit = useMemo(() => {
    const out = { ...sepBill15.weekdayCounts };
    for (const wd of WEEKDAYS) {
      out[wd] = {
        c15: sepBill15.weekdayCounts[wd].c15,
        c68: sepBill68.weekdayCounts[wd].c68,
      };
    }
    return out;
  }, [sepBill15.weekdayCounts, sepBill68.weekdayCounts]);

  const activeLines =
    calcMode === "ATTENDANCE_TO_BILL"
      ? case1Lines
      : isSeparateBudgetMode
      ? isTwoSeparateBills
        ? effectiveBreakupTab === "1_5"
          ? sepBill15.lines
          : sepBill68.lines
        : sepCombined.lines
      : case2Result.lines;

  const activeSummary =
    calcMode === "ATTENDANCE_TO_BILL"
      ? case1Summary
      : isSeparateBudgetMode
      ? isTwoSeparateBills
        ? {
            subtotal: Number(
              (sepBill15.summary.subtotal + sepBill68.summary.subtotal).toFixed(2)
            ),
            totalTax: Number(
              (sepBill15.summary.totalTax + sepBill68.summary.totalTax).toFixed(2)
            ),
            grandTotal: Number(
              (
                sepBill15.summary.grandTotal + sepBill68.summary.grandTotal
              ).toFixed(2)
            ),
          }
        : sepCombined.summary
      : case2Result.summary;

  const activeWeekdaySplit =
    calcMode === "ATTENDANCE_TO_BILL"
      ? case1WeekdaySplit
      : isSeparateBudgetMode
      ? isTwoSeparateBills
        ? twoBillsWeekdaySplit
        : sepCombined.weekdayCounts
      : case2Result.weekdayCounts;

  const activeStudents1To5 =
    calcMode === "ATTENDANCE_TO_BILL"
      ? case1Students1To5
      : isSeparateBudgetMode
      ? isTwoSeparateBills
        ? sepBill15.total1To5
        : sepCombined.total1To5
      : case2Result.total1To5;

  const activeStudents6To8 =
    calcMode === "ATTENDANCE_TO_BILL"
      ? case1Students6To8
      : isSeparateBudgetMode
      ? isTwoSeparateBills
        ? sepBill68.total6To8
        : sepCombined.total6To8
      : case2Result.total6To8;

  const activeRiceQtyKg =
    calcMode === "ATTENDANCE_TO_BILL"
      ? case1RiceQtyKg
      : isSeparateBudgetMode
      ? isTwoSeparateBills
        ? Number((sepBill15.riceQtyKg + sepBill68.riceQtyKg).toFixed(3))
        : sepCombined.riceQtyKg
      : case2Result.riceQtyKg;

  const totalKgs = isTwoSeparateBills
    ? [...sepBill15.lines, ...sepBill68.lines]
        .filter((l) => l.unit === "KGS")
        .reduce((sum, l) => sum + l.qty, 0)
    : activeLines
        .filter((l) => l.unit === "KGS")
        .reduce((sum, l) => sum + l.qty, 0);

  const separateOverallRemaining = isTwoSeparateBills
    ? Number(
        (sepBill15.remainingBalance + sepBill68.remainingBalance).toFixed(2)
      )
    : sepCombined.remainingBalance;

  const separateAllZero = isTwoSeparateBills
    ? sepBill15.remainingBalance === 0 && sepBill68.remainingBalance === 0
    : sepCombined.remainingBalance === 0 &&
      sepCombined.class1To5.remainingBalance === 0 &&
      sepCombined.class6To8.remainingBalance === 0;

  async function persistAttendance(
    schoolId: string,
    targetYearMonth: string,
    s15: number,
    s68: number
  ) {
    setAttendanceSaveStatus("saving");
    setAttendanceSaveError(null);
    try {
      await upsertMonthlyAttendance({
        schoolId,
        yearMonth: targetYearMonth,
        students1To5: s15,
        students6To8: s68,
      });
      setAttendanceSaveStatus("saved");
    } catch (err) {
      setAttendanceSaveStatus("error");
      setAttendanceSaveError(
        err instanceof Error
          ? err.message
          : t("Failed to save attendance.", "हाजिरी सेव नहीं हो सकी।")
      );
    }
  }

  function handleCase1InputChange(field: "1_5" | "6_8", raw: string) {
    const sanitized = raw === "" ? "" : String(Math.max(0, Number(raw) || 0));
    const next15 =
      field === "1_5"
        ? Math.max(0, Number(sanitized) || 0)
        : case1Students1To5;
    const next68 =
      field === "6_8"
        ? Math.max(0, Number(sanitized) || 0)
        : case1Students6To8;

    if (field === "1_5") setStudents1To5Input(sanitized);
    else setStudents6To8Input(sanitized);

    if (attendanceSaveTimerRef.current) {
      clearTimeout(attendanceSaveTimerRef.current);
      attendanceSaveTimerRef.current = null;
    }

    if (selectedSchoolId) {
      setAttendanceSaveStatus("saving");
      attendanceSaveTimerRef.current = setTimeout(() => {
        void persistAttendance(selectedSchoolId, yearMonth, next15, next68);
      }, 600);
    }
  }

  async function fillWithEnrolled85() {
    if (!selectedSchool) return;
    if (attendanceSaveTimerRef.current) {
      clearTimeout(attendanceSaveTimerRef.current);
      attendanceSaveTimerRef.current = null;
    }
    const est15 = Math.round(selectedSchool.enrolled1To5 * 0.85 * totalOpenDays);
    const est68 = Math.round(selectedSchool.enrolled6To8 * 0.85 * totalOpenDays);
    setStudents1To5Input(String(est15));
    setStudents6To8Input(String(est68));
    await persistAttendance(selectedSchool.id, yearMonth, est15, est68);
  }

  function applyPreviousBillData(prev: Invoice) {
    if (vendors.some((v) => v.id === prev.vendor.id)) {
      setSelectedVendorId(prev.vendor.id);
    }
    if (prev.calculationMode) {
      setCalcMode(prev.calculationMode);
    }
    setIncludeRiceInBill(Boolean(prev.includeRiceInBill));
    setExcludedItemIds(deriveExcludedItemIds(prev, items));
    const prefill = deriveInvoicePrefill(prev, invoices);
    if (prefill?.kind === "SEPARATE_TWO_BILLS") {
      setBudgetAllocationMode("SEPARATE");
      setSeparateBillPref("TWO_BILLS");
      setBudget1To5Input(prefill.budget1To5);
      setBudget6To8Input(prefill.budget6To8);
    } else if (prefill?.kind === "COMBINED_BUDGET") {
      setBudgetAllocationMode("COMBINED");
      setBudgetInput(prefill.budget);
      if (prefill.share15Pct !== undefined) {
        setCustomShare15Pct(prefill.share15Pct);
      }
    } else if (prefill?.kind === "ATTENDANCE") {
      setStudents1To5Input(prefill.students1To5);
      setStudents6To8Input(prefill.students6To8);
    }
    setCopiedBannerText(`#${prev.slNo} (${prev.billingMonth})`);
  }

  async function handleGenerateInvoice(
    targetStatus: "ISSUED" | "DRAFT" = "ISSUED"
  ) {
    if (!selectedSchool || !selectedVendor || creatingInvoice) return;
    setInvoiceError(null);
    setCreatingInvoice(true);
    try {
      if (attendanceSaveTimerRef.current) {
        clearTimeout(attendanceSaveTimerRef.current);
        attendanceSaveTimerRef.current = null;
      }

      if (calcMode === "ATTENDANCE_TO_BILL") {
        await upsertMonthlyAttendance({
          schoolId: selectedSchool.id,
          yearMonth,
          students1To5: case1Students1To5,
          students6To8: case1Students6To8,
        });
      }

      const billingMonth = formatBillingMonthLabel(yearMonth);
      const basePeriodLabel = getMonthPeriodLabel(yearMonth);

      if (isTwoSeparateBills) {
        const createdBills: Invoice[] = [];
        try {
          if (hasSepBill15) {
            const bill15 = await createInvoice({
              vendorId: selectedVendor.id,
              schoolId: selectedSchool.id,
              yearMonth,
              invoiceDate,
              billingMonth,
              periodLabel: `${basePeriodLabel} (Class 1–5)`,
              status: targetStatus,
              lines: sepBill15.lines,
              calculationMode: "BUDGET_TO_ATTENDANCE",
              targetBudget: sepBill15.targetAmount,
              remainingBalance: sepBill15.remainingBalance,
              totalStudents1To5: sepBill15.total1To5,
              totalStudents6To8: 0,
              riceQtyKg: sepBill15.riceQtyKg,
              includeRiceInBill,
              weekdaySplit: sepBill15.weekdayCounts,
            });
            createdBills.push(bill15);
          }

          if (hasSepBill68) {
            const bill68 = await createInvoice({
              vendorId: selectedVendor.id,
              schoolId: selectedSchool.id,
              yearMonth,
              invoiceDate,
              billingMonth,
              periodLabel: `${basePeriodLabel} (Class 6–8)`,
              status: targetStatus,
              lines: sepBill68.lines,
              calculationMode: "BUDGET_TO_ATTENDANCE",
              targetBudget: sepBill68.targetAmount,
              remainingBalance: sepBill68.remainingBalance,
              totalStudents1To5: 0,
              totalStudents6To8: sepBill68.total6To8,
              riceQtyKg: sepBill68.riceQtyKg,
              includeRiceInBill,
              weekdaySplit: sepBill68.weekdayCounts,
            });
            createdBills.push(bill68);
          }
        } catch (err) {
          if (createdBills.length === 1) {
            const first = createdBills[0];
            const detail = err instanceof Error ? err.message : "";
            throw new Error(
              t(
                `Class 1–5 Bill #${first.slNo} was saved, but Class 6–8 Bill failed: ${detail}`,
                `कक्षा 1–5 का बिल #${first.slNo} सेव हो गया, लेकिन कक्षा 6–8 का बिल सेव नहीं हो सका: ${detail}`
              )
            );
          }
          throw err;
        }

        if (createdBills.length === 2) {
          router.push(
            `/invoices/${createdBills[0].id}?paired=${createdBills[1].id}`
          );
          return;
        }
        if (createdBills.length === 1) {
          router.push(`/invoices/${createdBills[0].id}`);
          return;
        }
        setCreatingInvoice(false);
        return;
      }

      const created = await createInvoice({
        vendorId: selectedVendor.id,
        schoolId: selectedSchool.id,
        yearMonth,
        invoiceDate,
        billingMonth,
        periodLabel: basePeriodLabel,
        status: targetStatus,
        lines: activeLines,
        calculationMode: calcMode,
        targetBudget: isSeparateBudgetMode
          ? sepCombined.targetTotalBudget
          : calcMode === "BUDGET_TO_ATTENDANCE"
          ? targetBudget
          : undefined,
        remainingBalance: isSeparateBudgetMode
          ? sepCombined.remainingBalance
          : calcMode === "BUDGET_TO_ATTENDANCE"
          ? case2Result.remainingBalance
          : undefined,
        totalStudents1To5: activeStudents1To5,
        totalStudents6To8: activeStudents6To8,
        riceQtyKg: activeRiceQtyKg,
        includeRiceInBill,
        weekdaySplit: activeWeekdaySplit,
      });
      router.push(`/invoices/${created.id}`);
    } catch (err) {
      setInvoiceError(
        err instanceof Error
          ? err.message
          : t("Failed to save bill.", "बिल सेव नहीं हो सका।")
      );
      setCreatingInvoice(false);
    }
  }

  function toggleBillItemIncluded(item: MdmItem) {
    if (item.isGovtSupplied) {
      setIncludeRiceInBill((prev) => !prev);
      return;
    }
    setExcludedItemIds((prev) =>
      prev.includes(item.id)
        ? prev.filter((id) => id !== item.id)
        : [...prev, item.id]
    );
  }

  const excludedItemSet = useMemo(
    () => new Set(excludedItemIds),
    [excludedItemIds]
  );
  const activeLineByItemId = useMemo(
    () => new Map(activeLines.map((line) => [line.itemId, line])),
    [activeLines]
  );
  const includedItemsCount = activeLines.length;
  const totalBillableItemsCount = items.length;

  async function handleSaveBillRatesToCard() {
    const entries = Object.entries(customRates);
    if (entries.length === 0) return;
    setSavingBillRates(true);
    setRateSaveNotice(null);
    try {
      await saveRateOverrides({
        vendorId: selectedVendorId || null,
        yearMonth,
        rates: entries.map(([itemId, rate]) => ({ itemId, rate })),
      });
      setCustomRates({});
      setRateSaveNotice(
        selectedVendor
          ? t(
              `Saved ${entries.length} price${
                entries.length === 1 ? "" : "s"
              } for ${selectedVendor.name}`,
              `${selectedVendor.name} के लिए ${entries.length} दाम सेव किए गए`
            )
          : t(
              `Saved ${entries.length} price${entries.length === 1 ? "" : "s"}`,
              `${entries.length} दाम सेव किए गए`
            )
      );
    } finally {
      setSavingBillRates(false);
    }
  }

  const syncIssue = itemsError || normsError || ratesError || attendanceError;
  const localizedMonthLabel = formatMonthLocalized(
    yearMonth,
    formatBillingMonthLabel(yearMonth),
    lang
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
          {tb("New Monthly Bill", "नया मासिक बिल")}
        </h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
          {t(
            "Follow 3 quick steps below to generate and download your English A4 bill.",
            "नीचे दिए 3 आसान चरण पूरे करें और अपना अंग्रेज़ी A4 बिल PDF डाउनलोड करें।"
          )}
        </p>
      </div>

      {copiedBannerText && (
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-emerald-900 dark:text-emerald-200">
          <div className="flex items-center gap-2">
            <CopyPlus className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {t(
                `Loaded values from previous Bill ${copiedBannerText}. Review and click Create Bill.`,
                `पिछले बिल ${copiedBannerText} से विवरण कॉपी किया गया। जांच कर बिल बनाएं।`
              )}
            </span>
          </div>
        </div>
      )}

      {syncIssue && (
        <div className="rounded-2xl border border-amber-300/80 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div>
              <div className="font-semibold">
                {tb("Connection warning", "कनेक्शन चेतावनी")}
              </div>
              <p className="text-amber-800 dark:text-amber-300">{syncIssue}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              void refreshItemsAndRates();
              void refreshNorms();
              void refreshAttendance();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-100 hover:bg-amber-200 dark:hover:bg-amber-800/70 transition self-start sm:self-center shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {t("Retry", "पुनः प्रयास करें")}
          </button>
        </div>
      )}

      {/* Step 1: School, Supplier & Month */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 p-4 space-y-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
            1
          </span>
          <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
            {tb("Pick School, Shop & Month", "विद्यालय, दुकान और महीना चुनें")}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
              {t("School", "विद्यालय")}
            </label>
            {schools.length > 0 ? (
              <select
                value={selectedSchoolId}
                onChange={(e) => setSelectedSchoolId(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              >
                {schools.map((school) => (
                  <option key={school.id} value={school.id}>
                    {school.name}
                  </option>
                ))}
              </select>
            ) : (
              <button
                type="button"
                disabled={schoolsLoading}
                onClick={() => setSchoolModalOpen(true)}
                className="w-full rounded-xl border border-dashed border-emerald-400 dark:border-emerald-700 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center justify-center gap-1.5 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40 transition cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                {schoolsLoading
                  ? t("Loading...", "लोड हो रहा है...")
                  : t("Add Your School", "विद्यालय जोड़ें")}
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
              {t("Ration Supplier", "राशन दुकान")}
            </label>
            {vendors.length > 0 ? (
              <select
                value={selectedVendorId}
                onChange={(e) => setSelectedVendorId(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              >
                {vendors.map((vendor) => (
                  <option key={vendor.id} value={vendor.id}>
                    {vendor.name}
                  </option>
                ))}
              </select>
            ) : (
              <button
                type="button"
                disabled={vendorsLoading}
                onClick={() => setVendorModalOpen(true)}
                className="w-full rounded-xl border border-dashed border-zinc-400 dark:border-zinc-600 bg-zinc-50 dark:bg-zinc-950 px-3 py-2.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center justify-center gap-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                {vendorsLoading
                  ? t("Loading...", "लोड हो रहा है...")
                  : t("Add Supplier", "दुकान जोड़ें")}
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1">
              {t("Billing Month", "बिल का महीना")} ({totalOpenDays}{" "}
              {t("school days", "कार्य दिवस")})
            </label>
            <input
              type="month"
              value={yearMonth}
              onChange={(e) => {
                if (e.target.value) setYearMonth(e.target.value);
              }}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="block text-xs font-medium text-zinc-500 dark:text-zinc-400">
                {t("Bill Date", "बिल की तारीख")}
              </label>
              {yearMonth !== getCurrentYearMonth() && (
                <button
                  type="button"
                  onClick={() => setInvoiceDate(getMonthEndIsoDate(yearMonth))}
                  className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  {t("Month end", "महीने की अंतिम तिथि")}
                </button>
              )}
            </div>
            <input
              type="date"
              value={invoiceDate}
              onChange={(e) => {
                if (e.target.value) setInvoiceDate(e.target.value);
              }}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>
        </div>

        {/* Contextual Previous Bill Notice */}
        {existingBillForMonth ? (
          <div className="rounded-xl border border-sky-200 dark:border-sky-900/60 bg-sky-50/80 dark:bg-sky-950/30 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-sky-900 dark:text-sky-200">
              <Info className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <span>
                {t(
                  `A bill (#${existingBillForMonth.slNo} • ₹${formatInrCurrency(
                    existingBillForMonth.grandTotal
                  )}) already exists for ${localizedMonthLabel}.`,
                  `${localizedMonthLabel} के लिए बिल (#${existingBillForMonth.slNo} • ₹${formatInrCurrency(
                    existingBillForMonth.grandTotal
                  )}) पहले से बना हुआ है।`
                )}
              </span>
            </div>
            <Link
              href={`/invoices/${existingBillForMonth.id}`}
              className="font-semibold text-sky-700 dark:text-sky-300 hover:underline shrink-0"
            >
              {t("View Existing Bill →", "मौजूदा बिल देखें →")}
            </Link>
          </div>
        ) : latestSchoolBill ? (
          <div className="rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
              <History className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {t("Last bill:", "पिछला बिल:")}{" "}
                <strong className="text-zinc-900 dark:text-zinc-100">
                  {formatMonthLocalized(
                    latestSchoolBill.yearMonth,
                    latestSchoolBill.billingMonth,
                    lang
                  )}
                </strong>{" "}
                (₹{formatInrCurrency(latestSchoolBill.grandTotal)})
              </span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => applyPreviousBillData(latestSchoolBill)}
                className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                <CopyPlus className="w-3.5 h-3.5" />
                {t("Copy last month's values", "पिछले महीने का डेटा भरें")}
              </button>
              <Link
                href={`/invoices?school=${selectedSchoolId}`}
                className="font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
              >
                {t("History →", "सभी बिल →")}
              </Link>
            </div>
          </div>
        ) : null}
      </section>

      {/* Step 2: Plain-Language Mode Cards */}
      <section className="space-y-2">
        <div className="flex items-center gap-2 px-1">
          <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
            2
          </span>
          <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
            {tb("How Do You Want to Calculate?", "बिल कैसे बनाना चाहते हैं?")}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setCalcMode("ATTENDANCE_TO_BILL")}
            className={`text-left rounded-2xl border p-3.5 transition cursor-pointer flex items-start gap-3 ${
              calcMode === "ATTENDANCE_TO_BILL"
                ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 shadow-xs"
                : "border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
            }`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                calcMode === "ATTENDANCE_TO_BILL"
                  ? "bg-emerald-600 text-white"
                  : "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
              }`}
            >
              <Calculator className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
                {t("I Have Student Attendance", "मेरे पास बच्चों की हाजिरी है")}
              </div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {t(
                  "Enter Class 1–5 & 6–8 register totals → calculates bill ₹",
                  "कक्षा 1–5 और 6–8 की कुल उपस्थिति डालें → बिल राशि बनेगी"
                )}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setCalcMode("BUDGET_TO_ATTENDANCE")}
            className={`text-left rounded-2xl border p-3.5 transition cursor-pointer flex items-start gap-3 ${
              calcMode === "BUDGET_TO_ATTENDANCE"
                ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 shadow-xs"
                : "border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
            }`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                calcMode === "BUDGET_TO_ATTENDANCE"
                  ? "bg-emerald-600 text-white"
                  : "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
              }`}
            >
              <Coins className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
                {t("I Have Fixed Govt. Fund (₹)", "मेरे पास तय सरकारी राशि है")}
              </div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {t(
                  "Enter sanctioned amount ₹ → matches meals with ₹0 left",
                  "मंजूर राशि ₹ डालें → ₹0 शेष वाला बिल अपने आप बनेगा"
                )}
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* Step 3: Attendance vs Budget Input Panel */}
      {calcMode === "ATTENDANCE_TO_BILL" ? (
        <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 p-4 space-y-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  3
                </span>
                <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
                  {tb("Monthly Student Meals", "महीने की कुल छात्र उपस्थिति")}
                </h2>
                {attendanceSaveStatus === "saving" && (
                  <span className="text-[11px] text-zinc-400">
                    {t("Saving...", "सेव हो रहा है...")}
                  </span>
                )}
                {attendanceSaveStatus === "saved" && (
                  <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                    {t("Saved", "सेव हो गया")}
                  </span>
                )}
                {attendanceSaveStatus === "error" && (
                  <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                    {t("Save failed", "सेव नहीं हुआ")}
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {t(
                  `Enter total attendance for ${localizedMonthLabel} from your register.`,
                  `${localizedMonthLabel} के लिए रजिस्टर से कुल भोजन संख्या डालें।`
                )}
              </p>
              {attendanceSaveError && (
                <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-0.5">
                  {attendanceSaveError}
                </p>
              )}
            </div>

            {selectedSchool && (
              <button
                type="button"
                onClick={() => void fillWithEnrolled85()}
                className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 px-3 py-1.5 rounded-lg transition cursor-pointer"
              >
                {t("Estimate 85% Attendance", "85% अनुमानित भरें")}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-3.5 focus-within:border-emerald-500 transition-colors">
              <span className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                {t("Class 1–5 Total Meals", "कक्षा 1–5 कुल उपस्थिति")}
              </span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={students1To5Input}
                onChange={(e) => handleCase1InputChange("1_5", e.target.value)}
                placeholder="0"
                className="mt-1.5 w-full bg-transparent text-2xl font-extrabold font-mono-num text-zinc-950 dark:text-zinc-50 focus:outline-none"
              />
              <span className="block text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {selectedSchool
                  ? `${selectedSchool.enrolled1To5} ${t(
                      "enrolled",
                      "नामांकित"
                    )} • ~${Math.round(
                      case1Students1To5 / Math.max(1, totalOpenDays)
                    )}/${t("day", "दिन")}`
                  : t(
                      "Primary (Class I–V) monthly total",
                      "प्राथमिक (कक्षा 1–5) मासिक योग"
                    )}
              </span>
            </label>

            <label className="block rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-3.5 focus-within:border-emerald-500 transition-colors">
              <span className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                {t("Class 6–8 Total Meals", "कक्षा 6–8 कुल उपस्थिति")}
              </span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={students6To8Input}
                onChange={(e) => handleCase1InputChange("6_8", e.target.value)}
                placeholder="0"
                className="mt-1.5 w-full bg-transparent text-2xl font-extrabold font-mono-num text-zinc-950 dark:text-zinc-50 focus:outline-none"
              />
              <span className="block text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {selectedSchool
                  ? `${selectedSchool.enrolled6To8} ${t(
                      "enrolled",
                      "नामांकित"
                    )} • ~${Math.round(
                      case1Students6To8 / Math.max(1, totalOpenDays)
                    )}/${t("day", "दिन")}`
                  : t(
                      "Upper Primary (Class VI–VIII) monthly total",
                      "मध्य (कक्षा 6–8) मासिक योग"
                    )}
              </span>
            </label>
          </div>

          <div className="flex justify-end pt-1 border-t border-zinc-100 dark:border-zinc-800 text-xs">
            <button
              type="button"
              onClick={() => setShowWeekdaySplit((v) => !v)}
              className="inline-flex items-center gap-1 font-medium text-zinc-500 dark:text-zinc-400 hover:text-emerald-700 dark:hover:text-emerald-400 cursor-pointer"
            >
              {showWeekdaySplit
                ? t("Hide daily split & options", "दैनिक विभाजन छुपाएं")
                : t(
                    "View Mon–Sat daily split",
                    "सोम–शनि दैनिक विभाजन देखें"
                  )}
              {showWeekdaySplit ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </section>
      ) : (
        <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 p-4 space-y-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  3
                </span>
                <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
                  {tb(
                    "Match Bill to Fund (₹0 Balance)",
                    "सरकारी राशि से बिल मिलान (₹0 शेष)"
                  )}
                </h2>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {t(
                  "Enter your sanctioned fund amount and the app calculates exact attendance & items so ₹0 remains.",
                  "अपनी मंजूर सरकारी राशि डालें — ऐप अपने आप छात्र संख्या और राशन तय करेगा ताकि ₹0 शेष रहे।"
                )}
              </p>
            </div>
            <div
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg ${
                (
                  isSeparateBudgetMode
                    ? separateAllZero
                    : case2Result.remainingBalance === 0
                )
                  ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400"
                  : "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300"
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {isSeparateBudgetMode
                ? separateAllZero
                  ? t("Both 1–5 & 6–8: ₹0 Match", "1–5 और 6–8 दोनों: ₹0 मिलान")
                  : `₹${formatInrCurrency(separateOverallRemaining)} ${t(
                      "left",
                      "शेष"
                    )}`
                : case2Result.remainingBalance === 0
                ? t("Exact ₹0 Match", "पूरा ₹0 मिलान")
                : `₹${formatInrCurrency(case2Result.remainingBalance)} ${t(
                    "left",
                    "शेष"
                  )}`}
            </div>
          </div>

          {/* Single Total Fund vs Separate 1-5 & 6-8 Funds Toggle */}
          <div className="inline-flex flex-wrap bg-zinc-100 dark:bg-zinc-800/80 p-1 rounded-xl gap-1">
            <button
              type="button"
              onClick={() => setBudgetAllocationMode("COMBINED")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                budgetAllocationMode === "COMBINED"
                  ? "bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50 shadow-xs"
                  : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
              }`}
            >
              {t("Single Total Fund (₹)", "कुल एक फंड (₹)")}
            </button>
            <button
              type="button"
              onClick={() => setBudgetAllocationMode("SEPARATE")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                budgetAllocationMode === "SEPARATE"
                  ? "bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50 shadow-xs"
                  : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
              }`}
            >
              {t("Separate 1–5 & 6–8 Funds (₹)", "1–5 और 6–8 अलग फंड (₹)")}
            </button>
          </div>

          {budgetAllocationMode === "COMBINED" ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-3.5 space-y-2 focus-within:border-emerald-500 transition-colors">
                  <label className="block">
                    <span className="block text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                      {t("Sanctioned Fund Amount (₹)", "सरकारी फंड राशि (₹)")}
                    </span>
                    <div className="mt-1 flex items-center gap-1">
                      <span className="text-xl font-bold text-zinc-400">₹</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        value={budgetInput}
                        onChange={(e) =>
                          setBudgetInput(
                            e.target.value === ""
                              ? ""
                              : String(Math.max(0, Number(e.target.value) || 0))
                          )
                        }
                        placeholder="50000"
                        className="w-full bg-transparent text-2xl font-extrabold font-mono-num text-zinc-950 dark:text-zinc-50 focus:outline-none"
                      />
                    </div>
                  </label>

                  <div className="flex flex-wrap gap-1.5">
                    {BUDGET_PRESETS.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setBudgetInput(String(amt))}
                        className="text-xs font-semibold font-mono-num px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-emerald-500 cursor-pointer"
                      >
                        ₹{amt.toLocaleString("en-IN")}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                    <span>{t("Class Split", "कक्षा अनुपात")}</span>
                    <span className="font-mono-num text-zinc-800 dark:text-zinc-200">
                      1–5: {activeShare15Pct}% • 6–8: {100 - activeShare15Pct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={activeShare15Pct}
                    onChange={(e) => setCustomShare15Pct(Number(e.target.value))}
                    aria-label={t(
                      "Class 1 to 5 share percentage",
                      "कक्षा 1 से 5 प्रतिशत"
                    )}
                    className="w-full accent-emerald-600 cursor-pointer"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setCustomShare15Pct(null)}
                      className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      {t("School Ratio", "विद्यालय अनुपात")} (
                      {schoolDefaultShare15Pct}%)
                    </button>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCustomShare15Pct(100)}
                        className="px-2 py-0.5 rounded bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 cursor-pointer"
                      >
                        {t("1–5 Only", "केवल 1–5")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCustomShare15Pct(50)}
                        className="px-2 py-0.5 rounded bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 cursor-pointer"
                      >
                        50 / 50
                      </button>
                      <button
                        type="button"
                        onClick={() => setCustomShare15Pct(0)}
                        className="px-2 py-0.5 rounded bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 cursor-pointer"
                      >
                        {t("6–8 Only", "केवल 6–8")}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Solved Attendance Output */}
              <div className="grid grid-cols-3 gap-2.5 pt-1">
                <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 p-3">
                  <div className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
                    {t("Class 1–5 Meals", "कक्षा 1–5")}
                  </div>
                  <div className="text-lg sm:text-xl font-extrabold font-mono-num text-emerald-950 dark:text-emerald-100 mt-0.5">
                    {case2Result.total1To5.toLocaleString("en-IN")}
                  </div>
                </div>

                <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 p-3">
                  <div className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
                    {t("Class 6–8 Meals", "कक्षा 6–8")}
                  </div>
                  <div className="text-lg sm:text-xl font-extrabold font-mono-num text-emerald-950 dark:text-emerald-100 mt-0.5">
                    {case2Result.total6To8.toLocaleString("en-IN")}
                  </div>
                </div>

                <div className="rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200/80 dark:border-zinc-800 p-3">
                  <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    {t("Total Meals", "कुल भोजन")}
                  </div>
                  <div className="text-lg sm:text-xl font-extrabold font-mono-num text-zinc-950 dark:text-zinc-50 mt-0.5">
                    {(
                      case2Result.total1To5 + case2Result.total6To8
                    ).toLocaleString("en-IN")}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Separate Class 1-5 & Class 6-8 Budget Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-3.5 space-y-2 focus-within:border-emerald-500 transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                      {t("Class 1–5 Fund (₹)", "कक्षा 1–5 फंड (₹)")}
                    </span>
                    <span
                      className={`text-[11px] font-semibold font-mono-num px-2 py-0.5 rounded-md ${
                        (isTwoSeparateBills
                          ? sepBill15.remainingBalance
                          : sepCombined.class1To5.remainingBalance) === 0
                          ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400"
                          : "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300"
                      }`}
                    >
                      {(isTwoSeparateBills
                        ? sepBill15.remainingBalance
                        : sepCombined.class1To5.remainingBalance) === 0
                        ? t("₹0 left", "₹0 शेष")
                        : `₹${formatInrCurrency(
                            isTwoSeparateBills
                              ? sepBill15.remainingBalance
                              : sepCombined.class1To5.remainingBalance
                          )} ${t("left", "शेष")}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-xl font-bold text-zinc-400">₹</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={budget1To5Input}
                      onChange={(e) =>
                        setBudget1To5Input(
                          e.target.value === ""
                            ? ""
                            : String(Math.max(0, Number(e.target.value) || 0))
                        )
                      }
                      placeholder="25000"
                      aria-label={t("Class 1–5 Fund (₹)", "कक्षा 1–5 फंड (₹)")}
                      className="w-full bg-transparent text-2xl font-extrabold font-mono-num text-zinc-950 dark:text-zinc-50 focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[0, 10000, 25000, 50000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setBudget1To5Input(String(amt))}
                        className="text-xs font-semibold font-mono-num px-2 py-0.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-emerald-500 cursor-pointer"
                      >
                        ₹{amt.toLocaleString("en-IN")}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-3.5 space-y-2 focus-within:border-emerald-500 transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                      {t("Class 6–8 Fund (₹)", "कक्षा 6–8 फंड (₹)")}
                    </span>
                    <span
                      className={`text-[11px] font-semibold font-mono-num px-2 py-0.5 rounded-md ${
                        (isTwoSeparateBills
                          ? sepBill68.remainingBalance
                          : sepCombined.class6To8.remainingBalance) === 0
                          ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400"
                          : "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300"
                      }`}
                    >
                      {(isTwoSeparateBills
                        ? sepBill68.remainingBalance
                        : sepCombined.class6To8.remainingBalance) === 0
                        ? t("₹0 left", "₹0 शेष")
                        : `₹${formatInrCurrency(
                            isTwoSeparateBills
                              ? sepBill68.remainingBalance
                              : sepCombined.class6To8.remainingBalance
                          )} ${t("left", "शेष")}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-xl font-bold text-zinc-400">₹</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={budget6To8Input}
                      onChange={(e) =>
                        setBudget6To8Input(
                          e.target.value === ""
                            ? ""
                            : String(Math.max(0, Number(e.target.value) || 0))
                        )
                      }
                      placeholder="15000"
                      aria-label={t("Class 6–8 Fund (₹)", "कक्षा 6–8 फंड (₹)")}
                      className="w-full bg-transparent text-2xl font-extrabold font-mono-num text-zinc-950 dark:text-zinc-50 focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[0, 10000, 25000, 50000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setBudget6To8Input(String(amt))}
                        className="text-xs font-semibold font-mono-num px-2 py-0.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:border-emerald-500 cursor-pointer"
                      >
                        ₹{amt.toLocaleString("en-IN")}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Output Format Choice: 1 Combined Bill vs 2 Separate Bills */}
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                  {t("Bill Output Format", "बिल किस तरह बनाएं?")}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSeparateBillPref("COMBINED_BILL")}
                    className={`text-left rounded-xl border p-3 transition cursor-pointer ${
                      separateBillPref === "COMBINED_BILL"
                        ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30"
                        : "border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-950/40 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40"
                    }`}
                  >
                    <div className="text-xs font-bold text-zinc-950 dark:text-zinc-50">
                      {t("1 Combined Bill", "1 संयुक्त बिल")}
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {t(
                        "Single Tax Invoice totaling 1–5 + 6–8 (both budgets hit ₹0)",
                        "1–5 और 6–8 को मिलाकर 1 टैक्स बिल (दोनों फंड ₹0)"
                      )}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSeparateBillPref("TWO_BILLS")}
                    className={`text-left rounded-xl border p-3 transition cursor-pointer ${
                      separateBillPref === "TWO_BILLS"
                        ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30"
                        : "border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-950/40 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40"
                    }`}
                  >
                    <div className="text-xs font-bold text-zinc-950 dark:text-zinc-50">
                      {t("2 Separate Bills (1–5 & 6–8)", "2 अलग-अलग बिल (1–5 व 6–8)")}
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {t(
                        "Two Tax Invoices labeled Class 1–5 & Class 6–8 in Billing Period",
                        "कक्षा 1–5 और कक्षा 6–8 के नाम से 2 अलग PDF बिल"
                      )}
                    </div>
                  </button>
                </div>
              </div>

              {/* Solved Output Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 p-3">
                  <div className="flex items-center justify-between text-xs font-medium text-emerald-800 dark:text-emerald-300">
                    <span>{t("Class 1–5", "कक्षा 1–5")}</span>
                    <span className="font-mono-num font-bold">
                      ₹
                      {formatInrCurrency(
                        isTwoSeparateBills
                          ? sepBill15.summary.grandTotal
                          : sepCombined.class1To5.summary.grandTotal
                      )}
                    </span>
                  </div>
                  <div className="text-lg sm:text-xl font-extrabold font-mono-num text-emerald-950 dark:text-emerald-100 mt-0.5">
                    {(isTwoSeparateBills
                      ? sepBill15.total1To5
                      : sepCombined.total1To5
                    ).toLocaleString("en-IN")}{" "}
                    <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      {t("meals", "भोजन")}
                    </span>
                  </div>
                  <div className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80 font-mono-num mt-0.5">
                    {t("Rice", "चावल")}:{" "}
                    {(isTwoSeparateBills
                      ? sepBill15.riceQtyKg
                      : sepCombined.class1To5.riceQtyKg
                    ).toFixed(3)}{" "}
                    kg
                  </div>
                </div>

                <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 p-3">
                  <div className="flex items-center justify-between text-xs font-medium text-emerald-800 dark:text-emerald-300">
                    <span>{t("Class 6–8", "कक्षा 6–8")}</span>
                    <span className="font-mono-num font-bold">
                      ₹
                      {formatInrCurrency(
                        isTwoSeparateBills
                          ? sepBill68.summary.grandTotal
                          : sepCombined.class6To8.summary.grandTotal
                      )}
                    </span>
                  </div>
                  <div className="text-lg sm:text-xl font-extrabold font-mono-num text-emerald-950 dark:text-emerald-100 mt-0.5">
                    {(isTwoSeparateBills
                      ? sepBill68.total6To8
                      : sepCombined.total6To8
                    ).toLocaleString("en-IN")}{" "}
                    <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      {t("meals", "भोजन")}
                    </span>
                  </div>
                  <div className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80 font-mono-num mt-0.5">
                    {t("Rice", "चावल")}:{" "}
                    {(isTwoSeparateBills
                      ? sepBill68.riceQtyKg
                      : sepCombined.class6To8.riceQtyKg
                    ).toFixed(3)}{" "}
                    kg
                  </div>
                </div>

                <div className="rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200/80 dark:border-zinc-800 p-3">
                  <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    <span>{t("Total (Both)", "कुल योग")}</span>
                    <span className="font-mono-num font-bold text-zinc-800 dark:text-zinc-200">
                      ₹{formatInrCurrency(activeSummary.grandTotal)}
                    </span>
                  </div>
                  <div className="text-lg sm:text-xl font-extrabold font-mono-num text-zinc-950 dark:text-zinc-50 mt-0.5">
                    {(activeStudents1To5 + activeStudents6To8).toLocaleString(
                      "en-IN"
                    )}{" "}
                    <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                      {t("meals", "भोजन")}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono-num mt-0.5">
                    {separateOverallRemaining === 0
                      ? t("Remaining: ₹0.00", "शेष: ₹0.00")
                      : `${t("Remaining:", "शेष:")} ₹${formatInrCurrency(
                          separateOverallRemaining
                        )}`}
                  </div>
                </div>
              </div>
            </>
          )}

          <div className="flex justify-end pt-1 border-t border-zinc-100 dark:border-zinc-800 text-xs">
            <button
              type="button"
              onClick={() => setShowWeekdaySplit((v) => !v)}
              className="inline-flex items-center gap-1 font-medium text-zinc-500 dark:text-zinc-400 hover:text-emerald-700 dark:hover:text-emerald-400 cursor-pointer"
            >
              {showWeekdaySplit
                ? t("Hide daily split & options", "दैनिक विभाजन छुपाएं")
                : t(
                    "View Mon–Sat daily split",
                    "सोम–शनि दैनिक विभाजन देखें"
                  )}
              {showWeekdaySplit ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </section>
      )}

      {/* Collapsible Mon-Sat Weekday Distribution */}
      {showWeekdaySplit && (
        <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="px-4 py-3 bg-zinc-50 dark:bg-zinc-900/60 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">
              {t("Daily Split", "दैनिक विभाजन")} ({localizedMonthLabel})
            </span>
            <div className="inline-flex items-center gap-2 text-zinc-500 dark:text-zinc-400">
              <span>{t("Split:", "बंटवारा:")}</span>
              <div className="inline-flex bg-zinc-200/70 dark:bg-zinc-800 p-0.5 rounded-lg">
                <button
                  type="button"
                  onClick={() => setDistributionMode("CALENDAR")}
                  className={`px-2 py-0.5 rounded-md font-medium transition cursor-pointer ${
                    distributionMode === "CALENDAR"
                      ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs"
                      : "text-zinc-500 dark:text-zinc-400"
                  }`}
                >
                  {t("Calendar Days", "कैलेंडर अनुसार")}
                </button>
                <button
                  type="button"
                  onClick={() => setDistributionMode("EQUAL")}
                  className={`px-2 py-0.5 rounded-md font-medium transition cursor-pointer ${
                    distributionMode === "EQUAL"
                      ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs"
                      : "text-zinc-500 dark:text-zinc-400"
                  }`}
                >
                  {t("Equal Mon–Sat", "बराबर सोम–शनि")}
                </button>
              </div>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <th className="py-2 pl-4 pr-2">
                    {t("Day & Menu", "दिन और मेनू")}
                  </th>
                  <th className="py-2 px-2 text-center">
                    {t("Days", "दिन")}
                  </th>
                  <th className="py-2 px-2 text-right">
                    {t("Class 1–5", "कक्षा 1–5")}
                  </th>
                  <th className="py-2 pl-2 pr-4 text-right">
                    {t("Class 6–8", "कक्षा 6–8")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                {WEEKDAYS.map((wd) => (
                  <tr key={wd}>
                    <td className="py-2 pl-4 pr-2">
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                        {lang === "hi"
                          ? WEEKDAY_NAMES[wd].hi
                          : lang === "both"
                          ? `${WEEKDAY_NAMES[wd].en} • ${WEEKDAY_NAMES[wd].hi}`
                          : WEEKDAY_NAMES[wd].en}
                      </div>
                      <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                        {weekdayMenuSummary[wd]}
                      </div>
                    </td>
                    <td className="py-2 px-2 text-center font-mono-num text-zinc-500 dark:text-zinc-400">
                      {monthWeekdayCounts[wd]}
                    </td>
                    <td className="py-2 px-2 text-right font-mono-num font-semibold text-zinc-900 dark:text-zinc-100">
                      {activeWeekdaySplit[wd].c15.toLocaleString("en-IN")}
                    </td>
                    <td className="py-2 pl-2 pr-4 text-right font-mono-num font-semibold text-zinc-900 dark:text-zinc-100">
                      {activeWeekdaySplit[wd].c68.toLocaleString("en-IN")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Common Rice (Chawal) Card */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 p-3.5 sm:px-4 flex flex-wrap items-center justify-between gap-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
            <Wheat className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              {primaryGovtItem
                ? lang === "hi"
                  ? primaryGovtItem.hindiName ||
                    formatShortItemLabel(primaryGovtItem.name)
                  : formatShortItemLabel(primaryGovtItem.name)
                : t("Rice (Chawal)", "चावल")}{" "}
              {t("Needed:", "आवश्यक:")}{" "}
              <span className="font-mono-num font-bold">
                {activeRiceQtyKg.toFixed(3)} kg
              </span>
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              {riceNormRule
                ? `${riceNormRule.gramsOrQty1To5}${
                    riceNormRule.unit === "G" ? "g" : "pc"
                  } (1–5), ${riceNormRule.gramsOrQty6To8}${
                    riceNormRule.unit === "G" ? "g" : "pc"
                  } (6–8) • ${t(
                    "Usually supplied free by govt",
                    "सरकार द्वारा निःशुल्क मिलता है"
                  )}`
                : t(
                    "Usually supplied free by government",
                    "सरकार द्वारा निःशुल्क मिलता है"
                  )}
            </div>
            {govtSuppliedItems.length > 0 && includeRiceInBill && hasZeroRateGovtItem && (
              <button
                type="button"
                onClick={() => setShowBreakup(true)}
                className="text-xs font-semibold text-amber-700 dark:text-amber-300 hover:underline mt-0.5 cursor-pointer"
              >
                {t(
                  "Rice price is ₹0 — tap to enter price below",
                  "चावल का दाम ₹0 है — नीचे दाम भरने के लिए दबाएं"
                )}
              </button>
            )}
          </div>
        </div>

        {govtSuppliedItems.length > 0 ? (
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeRiceInBill}
              onChange={(e) => setIncludeRiceInBill(e.target.checked)}
              className="w-4 h-4 rounded accent-emerald-600 cursor-pointer"
            />
            {t("Include in bill", "बिल में जोड़ें")}
          </label>
        ) : (
          <Link
            href="/menu-norms?tab=rates"
            className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 hover:text-emerald-700 dark:hover:text-emerald-400 hover:underline"
          >
            {t("Off in Setup →", "सेटिंग्स में बंद →")}
          </Link>
        )}
      </section>

      {invoiceError && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
          {invoiceError}
        </div>
      )}

      {/* Bill Summary & Create CTA */}
      <section className="bg-gradient-to-br from-white via-white to-emerald-50/50 dark:from-zinc-900 dark:via-zinc-900 dark:to-emerald-950/20 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              {localizedMonthLabel} • {totalKgs.toFixed(3)} kg{" "}
              {t("total ration", "कुल राशन")}
              {isTwoSeparateBills && separateBillsCount === 2 && (
                <span className="ml-1.5 text-emerald-700 dark:text-emerald-400 font-semibold">
                  • {t("2 Separate Bills", "2 अलग बिल")}
                </span>
              )}
            </div>
            <div className="text-3xl font-extrabold text-zinc-950 dark:text-zinc-50 font-mono-num mt-0.5">
              ₹{formatInrCurrency(activeSummary.grandTotal)}
            </div>
            {isTwoSeparateBills && separateBillsCount === 2 && (
              <div className="text-xs text-zinc-600 dark:text-zinc-300 font-mono-num mt-0.5">
                {t("Class 1–5:", "1–5:")} ₹
                {formatInrCurrency(sepBill15.summary.grandTotal)} +{" "}
                {t("Class 6–8:", "6–8:")} ₹
                {formatInrCurrency(sepBill68.summary.grandTotal)}
              </div>
            )}
            <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              {t("Subtotal", "उप-योग")} ₹
              {formatInrCurrency(activeSummary.subtotal)} + GST ₹
              {formatInrCurrency(activeSummary.totalTax)} •{" "}
              <button
                type="button"
                onClick={() => setShowBreakup((v) => !v)}
                className="inline-flex items-center gap-0.5 font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                {showBreakup
                  ? t("Hide items", "सामान छुपाएं")
                  : excludedItemIds.length > 0
                  ? t(
                      `${includedItemsCount}/${totalBillableItemsCount} items in bill • Toggle / Prices`,
                      `${includedItemsCount}/${totalBillableItemsCount} सामान बिल में • चालू/बंद व दाम`
                    )
                  : t(
                      `Review ${includedItemsCount} items (on/off & prices)`,
                      `${includedItemsCount} सामान देखें (चालू/बंद व दाम)`
                    )}
                {showBreakup ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={
                creatingInvoice ||
                !selectedSchool ||
                !selectedVendor ||
                (isTwoSeparateBills
                  ? separateBillsCount === 0
                  : activeSummary.grandTotal <= 0)
              }
              onClick={() => void handleGenerateInvoice("DRAFT")}
              className="inline-flex items-center justify-center gap-1.5 bg-white dark:bg-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-100 font-semibold text-xs sm:text-sm px-4 py-3 rounded-xl transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save className="w-4 h-4" />
              {isTwoSeparateBills && separateBillsCount === 2
                ? t("Save 2 Drafts", "2 ड्राफ्ट सेव")
                : t("Save Draft", "ड्राफ्ट सेव")}
            </button>

            <button
              type="button"
              disabled={
                creatingInvoice ||
                !selectedSchool ||
                !selectedVendor ||
                (isTwoSeparateBills
                  ? separateBillsCount === 0
                  : activeSummary.grandTotal <= 0)
              }
              onClick={() => void handleGenerateInvoice("ISSUED")}
              className="inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-semibold text-sm px-5 py-3 rounded-xl shadow-xs transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {creatingInvoice
                ? t("Creating Bill...", "बिल बन रहा है...")
                : isTwoSeparateBills
                ? separateBillsCount === 2
                  ? t("Create 2 Separate Bills", "2 अलग बिल बनाएं")
                  : hasSepBill15
                  ? t("Create Class 1–5 Bill", "कक्षा 1–5 बिल बनाएं")
                  : hasSepBill68
                  ? t("Create Class 6–8 Bill", "कक्षा 6–8 बिल बनाएं")
                  : t("Create Monthly Bill", "मासिक बिल बनाएं")
                : t("Create Monthly Bill", "मासिक बिल बनाएं")}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Collapsible Item & Rate Table */}
        {showBreakup && (
          <div className="border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            {isTwoSeparateBills && hasSepBill15 && hasSepBill68 && (
              <div className="px-4 py-2.5 bg-emerald-50/40 dark:bg-emerald-950/20 border-b border-zinc-200/80 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                  {t("Inspect Bill Items:", "बिल का सामान देखें:")}
                </span>
                <div className="inline-flex bg-zinc-200/70 dark:bg-zinc-800 p-0.5 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setActiveBreakupBillTab("1_5")}
                    className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
                      effectiveBreakupTab === "1_5"
                        ? "bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50 shadow-xs"
                        : "text-zinc-600 dark:text-zinc-400"
                    }`}
                  >
                    {t("Class 1–5", "कक्षा 1–5")} (₹
                    {formatInrCurrency(sepBill15.summary.grandTotal)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveBreakupBillTab("6_8")}
                    className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
                      effectiveBreakupTab === "6_8"
                        ? "bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50 shadow-xs"
                        : "text-zinc-600 dark:text-zinc-400"
                    }`}
                  >
                    {t("Class 6–8", "कक्षा 6–8")} (₹
                    {formatInrCurrency(sepBill68.summary.grandTotal)})
                  </button>
                </div>
              </div>
            )}
            <div className="px-4 py-2.5 bg-zinc-50/80 dark:bg-zinc-950/40 border-b border-zinc-200/80 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="text-zinc-600 dark:text-zinc-300">
                {t(
                  "Toggle items on/off or adjust prices",
                  "सामान चालू/बंद करें या दाम बदलें"
                )}{" "}
                <span className="font-mono-num text-[11px] text-zinc-500 dark:text-zinc-400">
                  ({includedItemsCount}/{totalBillableItemsCount}{" "}
                  {t("in bill", "बिल में")})
                </span>
                {activeCardOverrideCount > 0 && (
                  <span className="ml-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    ({activeCardOverrideCount}{" "}
                    {t("custom prices active", "कस्टम दाम लागू")})
                  </span>
                )}
                {rateSaveNotice && (
                  <span className="ml-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    • {rateSaveNotice}
                  </span>
                )}
              </div>

              {(customOverrideCount > 0 || excludedItemIds.length > 0) && (
                <div className="flex flex-wrap items-center gap-2">
                  {excludedItemIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setExcludedItemIds([])}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                    >
                      {t(
                        `Include all (${excludedItemIds.length} off)`,
                        `सभी जोड़ें (${excludedItemIds.length} बंद)`
                      )}
                    </button>
                  )}
                  {customOverrideCount > 0 && (
                    <>
                      <button
                        type="button"
                        disabled={savingBillRates}
                        onClick={() => {
                          setCustomRates({});
                          setRateSaveNotice(null);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="w-3 h-3" />
                        {t("Reset", "रीसेट")} ({customOverrideCount})
                      </button>
                      <button
                        type="button"
                        disabled={savingBillRates}
                        onClick={() => void handleSaveBillRatesToCard()}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                      >
                        <Save className="w-3 h-3" />
                        {savingBillRates
                          ? t("Saving...", "सेव हो रहा है...")
                          : t("Save these prices", "ये दाम सेव करें")}
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-zinc-50 dark:bg-zinc-900/60 text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-800">
                  <tr>
                    <th className="py-2.5 pl-4 pr-2 font-semibold">
                      {t("Include • Item", "शामिल • सामान")}
                    </th>
                    <th className="py-2.5 px-2 font-semibold text-right">
                      {t("Qty", "मात्रा")}
                    </th>
                    <th className="py-2.5 px-2 font-semibold text-right">
                      {t("Price (₹)", "दर (₹)")}
                    </th>
                    <th className="py-2.5 pl-2 pr-4 font-semibold text-right">
                      {t("Amount", "राशि")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                  {items.map((item) => {
                    const isIncluded = item.isGovtSupplied
                      ? includeRiceInBill
                      : !excludedItemSet.has(item.id);
                    const line = isIncluded
                      ? activeLineByItemId.get(item.id)
                      : undefined;
                    const rateInfo = resolvedRates.resolvedByItem[item.id];
                    const source = rateInfo?.source ?? "GLOBAL_DEFAULT";
                    const badge = RATE_SOURCE_STYLE[source];
                    const effectiveRate =
                      line?.rate ?? rateInfo?.rate ?? item.defaultRate;
                    const title = formatItemTitle(
                      {
                        name: item.name,
                        hindiName: item.hindiName ?? "",
                      },
                      lang
                    );

                    return (
                      <tr
                        key={item.id}
                        className={
                          isIncluded
                            ? ""
                            : "bg-zinc-50/60 dark:bg-zinc-950/30 opacity-65"
                        }
                      >
                        <td className="py-2.5 pl-4 pr-2">
                          <div className="flex items-start gap-2.5 min-w-[145px]">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={isIncluded}
                              aria-label={
                                isIncluded
                                  ? `${t("Exclude from bill:", "बिल से हटाएं:")} ${
                                      title.primary
                                    }`
                                  : `${t("Include in bill:", "बिल में जोड़ें:")} ${
                                      title.primary
                                    }`
                              }
                              onClick={() => toggleBillItemIncluded(item)}
                              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer mt-0.5 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                                isIncluded
                                  ? "bg-emerald-600"
                                  : "bg-zinc-300 dark:bg-zinc-700"
                              }`}
                            >
                              <span
                                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                                  isIncluded
                                    ? "translate-x-[18px]"
                                    : "translate-x-[3px]"
                                }`}
                              />
                            </button>

                            <div className="min-w-0">
                              <div
                                className={`font-medium ${
                                  isIncluded
                                    ? "text-zinc-900 dark:text-zinc-100"
                                    : "text-zinc-500 dark:text-zinc-400 line-through"
                                }`}
                              >
                                {title.primary}
                              </div>
                              <div className="text-[11px] text-zinc-400">
                                {!isIncluded ? (
                                  <span className="text-rose-600 dark:text-rose-400 font-medium">
                                    {t("Off • Not in bill", "बंद • बिल में नहीं")}
                                  </span>
                                ) : (
                                  <>
                                    {title.secondary}
                                    {title.secondary && item.gstRate > 0
                                      ? " • "
                                      : ""}
                                    {item.gstRate > 0
                                      ? `${item.gstRate}% GST`
                                      : ""}
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-zinc-600 dark:text-zinc-300">
                          {isIncluded && line ? (
                            <>
                              {line.unit === "KGS"
                                ? line.qty.toFixed(3)
                                : line.qty}{" "}
                              <span className="text-[11px] text-zinc-400">
                                {line.unit}
                              </span>
                            </>
                          ) : (
                            <span className="text-zinc-400">—</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {source !== "GLOBAL_DEFAULT" && (
                              <span
                                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${badge.className}`}
                              >
                                {t(badge.en, badge.hi)}
                              </span>
                            )}
                            <input
                              type="number"
                              inputMode="decimal"
                              min={0}
                              step="0.01"
                              disabled={!isIncluded}
                              value={effectiveRate}
                              onChange={(e) => {
                                setRateSaveNotice(null);
                                const val = Math.max(
                                  0,
                                  Number(e.target.value) || 0
                                );
                                setCustomRates((prev) => ({
                                  ...prev,
                                  [item.id]: val,
                                }));
                              }}
                              aria-label={`${t("Price for", "दर:")} ${
                                item.name
                              }`}
                              className="w-16 text-right rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2 py-1 text-xs font-semibold font-mono-num disabled:opacity-50 disabled:cursor-not-allowed"
                            />
                            {source === "CUSTOM_BILL" && (
                              <button
                                type="button"
                                title={t(
                                  `Reset to ₹${rateInfo?.baseRate ?? 0}`,
                                  `₹${rateInfo?.baseRate ?? 0} पर वापस लाएं`
                                )}
                                onClick={() =>
                                  setCustomRates((prev) => {
                                    const next = { ...prev };
                                    delete next[item.id];
                                    return next;
                                  })
                                }
                                className="p-0.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 pl-2 pr-4 text-right font-semibold font-mono-num text-zinc-900 dark:text-zinc-100">
                          {isIncluded && line ? (
                            `₹${formatInrCurrency(line.amount)}`
                          ) : (
                            <span className="text-zinc-400">₹0.00</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <SchoolFormModal
        open={schoolModalOpen}
        initialSchool={null}
        onClose={() => setSchoolModalOpen(false)}
        onSubmit={async (values) => {
          const created = await createSchool(values);
          setSelectedSchoolId(created.id);
        }}
      />

      <VendorFormModal
        open={vendorModalOpen}
        initialVendor={null}
        onClose={() => setVendorModalOpen(false)}
        onSubmit={async (values) => {
          const created = await createVendor(values);
          setSelectedVendorId(created.id);
        }}
      />
    </div>
  );
}
