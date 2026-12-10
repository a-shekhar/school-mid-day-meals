import Decimal from "decimal.js";
import type {
  InvoiceLine,
  ItemRateOverride,
  MdmItem,
  MenuNormRule,
  RateSource,
  ResolvedItemRate,
  TaxSlabBreakup,
  Weekday,
  WeekdayAttendanceMap,
  WeekdayDistributionMode,
} from "@/types/mdm";

export const WEEKDAYS: Weekday[] = ["MON", "TUE", "WED", "THU", "FRI", "SAT"];

export const EQUAL_WEEKDAY_WEIGHTS: Record<Weekday, number> = {
  MON: 1,
  TUE: 1,
  WED: 1,
  THU: 1,
  FRI: 1,
  SAT: 1,
};

const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];

const TENS = [
  "",
  "",
  "Twenty",
  "Thirty",
  "Forty",
  "Fifty",
  "Sixty",
  "Seventy",
  "Eighty",
  "Ninety",
];

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const SHORT_MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function twoDigitWords(n: number): string {
  if (n === 0) return "";
  if (n < 20) return ONES[n];
  const ten = Math.floor(n / 10);
  const one = n % 10;
  return one > 0 ? `${TENS[ten]} ${ONES[one]}` : TENS[ten];
}

function integerToIndianWords(num: number): string {
  if (num === 0) return "Zero";
  let n = Math.floor(Math.abs(num));
  const parts: string[] = [];

  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  if (crore > 0) parts.push(`${integerToIndianWords(crore)} Crore`);

  const lakh = Math.floor(n / 100000);
  n %= 100000;
  if (lakh > 0) parts.push(`${twoDigitWords(lakh)} Lakh`);

  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (thousand > 0) parts.push(`${twoDigitWords(thousand)} Thousand`);

  const hundred = Math.floor(n / 100);
  n %= 100;
  if (hundred > 0) parts.push(`${ONES[hundred]} Hundred`);

  if (n > 0) parts.push(twoDigitWords(n));

  return parts.join(" ").trim();
}

export function formatInrWords(amount: number): string {
  const fixed = new Decimal(amount).toFixed(2);
  const [rupeeStr, paiseStr] = fixed.split(".");
  const rupees = Number(rupeeStr);
  const paise = Number(paiseStr);

  const rupeeWords = `${integerToIndianWords(rupees)} Rupees`;
  if (paise > 0) {
    return `INR ${rupeeWords} and ${twoDigitWords(paise)} Paise Only`;
  }
  return `INR ${rupeeWords} Only`;
}

export function formatInrCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function getCurrentYearMonth(): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function parseYearMonth(yearMonth: string): { year: number; month: number } {
  const match = /^(\d{4})-(\d{2})$/.exec(yearMonth.trim());
  if (!match) {
    const now = new Date();
    return { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 };
  }
  const year = Number(match[1]);
  const month = Math.min(12, Math.max(1, Number(match[2])));
  return { year, month };
}

export function getMonthWeekdayCounts(
  yearMonth: string
): Record<Weekday, number> {
  const { year, month } = parseYearMonth(yearMonth);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const counts: Record<Weekday, number> = {
    MON: 0,
    TUE: 0,
    WED: 0,
    THU: 0,
    FRI: 0,
    SAT: 0,
  };
  const dayToWeekday: Record<number, Weekday | undefined> = {
    1: "MON",
    2: "TUE",
    3: "WED",
    4: "THU",
    5: "FRI",
    6: "SAT",
  };

  for (let day = 1; day <= daysInMonth; day++) {
    const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    const wd = dayToWeekday[dow];
    if (wd) counts[wd] += 1;
  }

  return counts;
}

export function getWeekdayWeightsForMonth(
  yearMonth: string,
  mode: WeekdayDistributionMode
): Record<Weekday, number> {
  return mode === "EQUAL"
    ? { ...EQUAL_WEEKDAY_WEIGHTS }
    : getMonthWeekdayCounts(yearMonth);
}

export function formatBillingMonthLabel(yearMonth: string): string {
  const { year, month } = parseYearMonth(yearMonth);
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

export function formatShortMonthLabel(yearMonth: string): string {
  const { year, month } = parseYearMonth(yearMonth);
  return `${SHORT_MONTH_NAMES[month - 1]} ${year}`;
}

export function getMonthPeriodLabel(yearMonth: string): string {
  const { year, month } = parseYearMonth(yearMonth);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lastDay = String(daysInMonth).padStart(2, "0");
  return `Monthly • 01–${lastDay} ${SHORT_MONTH_NAMES[month - 1]} ${year}`;
}

export function apportionInteger(
  total: number,
  weights: Record<Weekday, number>
): Record<Weekday, number> {
  const safeTotal = Math.max(0, Math.round(Number.isFinite(total) ? total : 0));
  const result: Record<Weekday, number> = {
    MON: 0,
    TUE: 0,
    WED: 0,
    THU: 0,
    FRI: 0,
    SAT: 0,
  };

  if (safeTotal === 0) return result;

  const totalWeight = WEEKDAYS.reduce(
    (sum, wd) => sum + Math.max(0, weights[wd] ?? 0),
    0
  );
  const safeWeights: Record<Weekday, number> =
    totalWeight > 0 ? weights : EQUAL_WEEKDAY_WEIGHTS;
  const denom =
    totalWeight > 0
      ? totalWeight
      : WEEKDAYS.reduce((s, wd) => s + safeWeights[wd], 0);

  const remainders: { wd: Weekday; frac: number }[] = [];
  let allocated = 0;

  for (const wd of WEEKDAYS) {
    const exact = (safeTotal * Math.max(0, safeWeights[wd])) / denom;
    const floorVal = Math.floor(exact);
    result[wd] = floorVal;
    allocated += floorVal;
    remainders.push({ wd, frac: exact - floorVal });
  }

  let leftover = safeTotal - allocated;
  remainders.sort((a, b) => b.frac - a.frac);
  let idx = 0;
  while (leftover > 0) {
    result[remainders[idx % remainders.length].wd] += 1;
    leftover -= 1;
    idx += 1;
  }

  return result;
}

export function distributeMonthlyAttendance(
  total1To5: number,
  total6To8: number,
  weights: Record<Weekday, number>
): WeekdayAttendanceMap {
  const split15 = apportionInteger(total1To5, weights);
  const split68 = apportionInteger(total6To8, weights);

  return {
    MON: { c15: split15.MON, c68: split68.MON },
    TUE: { c15: split15.TUE, c68: split68.TUE },
    WED: { c15: split15.WED, c68: split68.WED },
    THU: { c15: split15.THU, c68: split68.THU },
    FRI: { c15: split15.FRI, c68: split68.FRI },
    SAT: { c15: split15.SAT, c68: split68.SAT },
  };
}

export function sumWeekdayAttendance(weekdayCounts: WeekdayAttendanceMap): {
  total1To5: number;
  total6To8: number;
} {
  let total1To5 = 0;
  let total6To8 = 0;
  for (const wd of WEEKDAYS) {
    total1To5 += Math.max(0, Math.round(weekdayCounts[wd]?.c15 ?? 0));
    total6To8 += Math.max(0, Math.round(weekdayCounts[wd]?.c68 ?? 0));
  }
  return { total1To5, total6To8 };
}

/**
 * Resolves effective per-item rates using the cascade:
 * 1. Per-bill custom override (`customRates`)
 * 2. Vendor + Month override (`vendorId` + `yearMonth`)
 * 3. Vendor standing default (`vendorId` + `""`)
 * 4. Global Month override (`null` + `yearMonth`)
 * 5. Global Master default (`item.defaultRate`)
 */
export function resolveItemRates(
  items: MdmItem[],
  rateOverrides: ItemRateOverride[],
  options?: {
    vendorId?: string | null;
    yearMonth?: string;
    customRates?: Record<string, number>;
  }
): {
  resolvedByItem: Record<string, ResolvedItemRate>;
  rateMap: Record<string, number>;
} {
  const vendorId = options?.vendorId || null;
  const yearMonth = options?.yearMonth?.trim() || "";
  const customRates = options?.customRates;

  const vendorMonthMap = new Map<string, number>();
  const vendorDefaultMap = new Map<string, number>();
  const globalMonthMap = new Map<string, number>();

  for (const ov of rateOverrides) {
    if (vendorId && ov.vendorId === vendorId) {
      if (yearMonth && ov.yearMonth === yearMonth) {
        vendorMonthMap.set(ov.itemId, ov.rate);
      } else if (ov.yearMonth === "") {
        vendorDefaultMap.set(ov.itemId, ov.rate);
      }
    } else if (ov.vendorId === null && yearMonth && ov.yearMonth === yearMonth) {
      globalMonthMap.set(ov.itemId, ov.rate);
    }
  }

  const resolvedByItem: Record<string, ResolvedItemRate> = {};
  const rateMap: Record<string, number> = {};

  for (const item of items) {
    let baseRate = item.defaultRate;
    let baseSource: Exclude<RateSource, "CUSTOM_BILL"> = "GLOBAL_DEFAULT";

    if (vendorMonthMap.has(item.id)) {
      baseRate = vendorMonthMap.get(item.id)!;
      baseSource = "VENDOR_MONTH";
    } else if (vendorDefaultMap.has(item.id)) {
      baseRate = vendorDefaultMap.get(item.id)!;
      baseSource = "VENDOR_DEFAULT";
    } else if (globalMonthMap.has(item.id)) {
      baseRate = globalMonthMap.get(item.id)!;
      baseSource = "GLOBAL_MONTH";
    }

    const hasCustom =
      customRates !== undefined &&
      Object.prototype.hasOwnProperty.call(customRates, item.id) &&
      Number.isFinite(customRates[item.id]);

    const rate = hasCustom ? Math.max(0, customRates[item.id]) : baseRate;
    const source: RateSource = hasCustom ? "CUSTOM_BILL" : baseSource;

    resolvedByItem[item.id] = {
      itemId: item.id,
      rate,
      source,
      baseRate,
      baseSource,
    };
    rateMap[item.id] = rate;
  }

  return { resolvedByItem, rateMap };
}

/**
 * Computes item quantities (in KGS / PCS) from Mon-Sat student-days and govt menu norms.
 * Formula per item: sum over Mon-Sat of ((c15 * norm15) + (c68 * norm68)) / 1000 (for grams->KGS)
 */
export function calculateLinesFromWeekdayAttendance(
  weekdayCounts: WeekdayAttendanceMap,
  norms: MenuNormRule[],
  items: MdmItem[],
  options?: {
    customRates?: Record<string, number>;
    includeGovtSupplied?: boolean;
  }
): InvoiceLine[] {
  const includeGovt = options?.includeGovtSupplied ?? false;
  const activeItems = items.filter(
    (item) => item.isActive !== false && (includeGovt || !item.isGovtSupplied)
  );

  return activeItems.map((item, idx) => {
    let totalQty = new Decimal(0);

    for (const wd of WEEKDAYS) {
      const counts = weekdayCounts[wd];
      if (!counts) continue;
      const c15 = Math.max(0, counts.c15 || 0);
      const c68 = Math.max(0, counts.c68 || 0);
      if (c15 === 0 && c68 === 0) continue;

      for (const rule of norms) {
        if (
          rule.itemId !== item.id ||
          (rule.weekday !== "ALL" && rule.weekday !== wd)
        ) {
          continue;
        }
        const q1 = new Decimal(c15).mul(rule.gramsOrQty1To5);
        const q2 = new Decimal(c68).mul(rule.gramsOrQty6To8);
        const dayTotal = q1.plus(q2);
        const converted = rule.unit === "G" ? dayTotal.div(1000) : dayTotal;
        totalQty = totalQty.plus(converted);
      }
    }

    const roundedQty = Number(totalQty.toFixed(item.unit === "KGS" ? 3 : 0));
    const rate = options?.customRates?.[item.id] ?? item.defaultRate;
    const amount = Number(new Decimal(roundedQty).mul(rate).toFixed(2));

    return {
      slNo: idx + 1,
      itemId: item.id,
      description: item.name,
      hsnSac: item.hsnSac,
      gstRate: item.gstRate,
      qty: roundedQty,
      rate,
      unit: item.unit,
      amount,
    };
  });
}

export function calculateRiceQtyKg(
  weekdayCounts: WeekdayAttendanceMap,
  norms: MenuNormRule[],
  riceItemId: string | string[] = "i-rice"
): number {
  const targetIds = new Set(
    Array.isArray(riceItemId) ? riceItemId : [riceItemId]
  );
  let totalKg = new Decimal(0);
  for (const wd of WEEKDAYS) {
    const counts = weekdayCounts[wd];
    if (!counts) continue;
    const c15 = Math.max(0, counts.c15 || 0);
    const c68 = Math.max(0, counts.c68 || 0);
    if (c15 === 0 && c68 === 0) continue;

    for (const rule of norms) {
      if (
        !targetIds.has(rule.itemId) ||
        (rule.weekday !== "ALL" && rule.weekday !== wd)
      ) {
        continue;
      }
      const q1 = new Decimal(c15).mul(rule.gramsOrQty1To5);
      const q2 = new Decimal(c68).mul(rule.gramsOrQty6To8);
      const dayTotal = q1.plus(q2);
      totalKg = totalKg.plus(rule.unit === "G" ? dayTotal.div(1000) : dayTotal);
    }
  }
  return Number(totalKg.toFixed(3));
}

export function calculateInvoiceSummary(lines: InvoiceLine[]) {
  const slabMap = new Map<number, Decimal>();

  let subtotal = new Decimal(0);
  for (const line of lines) {
    const lineAmt = new Decimal(line.amount);
    subtotal = subtotal.plus(lineAmt);
    const prev = slabMap.get(line.gstRate) ?? new Decimal(0);
    slabMap.set(line.gstRate, prev.plus(lineAmt));
  }

  const taxBreakup: TaxSlabBreakup[] = Array.from(slabMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([gstRate, taxable]) => {
      const halfRate = new Decimal(gstRate).div(2);
      const cgstAmount = taxable.mul(halfRate).div(100).toDecimalPlaces(2);
      const sgstAmount = taxable.mul(halfRate).div(100).toDecimalPlaces(2);
      const totalTax = cgstAmount.plus(sgstAmount);

      return {
        gstRate,
        taxableValue: Number(taxable.toFixed(2)),
        cgstRate: Number(halfRate.toFixed(2)),
        cgstAmount: Number(cgstAmount.toFixed(2)),
        sgstRate: Number(halfRate.toFixed(2)),
        sgstAmount: Number(sgstAmount.toFixed(2)),
        totalTax: Number(totalTax.toFixed(2)),
      };
    });

  const cgstTotal = taxBreakup.reduce(
    (acc, row) => acc.plus(row.cgstAmount),
    new Decimal(0)
  );
  const sgstTotal = taxBreakup.reduce(
    (acc, row) => acc.plus(row.sgstAmount),
    new Decimal(0)
  );
  const totalTax = cgstTotal.plus(sgstTotal);
  const grossTotal = subtotal.plus(totalTax);
  const grandTotal = grossTotal.toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
  const roundOff = grandTotal.minus(grossTotal);

  return {
    taxBreakup,
    subtotal: Number(subtotal.toFixed(2)),
    cgstTotal: Number(cgstTotal.toFixed(2)),
    sgstTotal: Number(sgstTotal.toFixed(2)),
    totalTax: Number(totalTax.toFixed(2)),
    roundOff: Number(roundOff.toFixed(2)),
    grandTotal: Number(grandTotal.toFixed(2)),
    taxAmountWords: formatInrWords(Number(totalTax.toFixed(2))),
    amountWords: formatInrWords(Number(grandTotal.toFixed(2))),
  };
}

export interface BudgetDistributionInput {
  targetAmount: number;
  share1To5: number; // 0..1
  dayWeights: Record<Weekday, number>;
  norms: MenuNormRule[];
  items: MdmItem[];
  customRates?: Record<string, number>;
  includeGovtSupplied?: boolean;
}

export interface BudgetDistributionResult {
  targetAmount: number;
  roundedTarget: number;
  weekdayCounts: WeekdayAttendanceMap;
  total1To5: number;
  total6To8: number;
  lines: InvoiceLine[];
  summary: ReturnType<typeof calculateInvoiceSummary>;
  riceQtyKg: number;
  remainingBalance: number;
  exactDelta: number;
}

function emptyWeekdayCounts(): WeekdayAttendanceMap {
  return {
    MON: { c15: 0, c68: 0 },
    TUE: { c15: 0, c68: 0 },
    WED: { c15: 0, c68: 0 },
    THU: { c15: 0, c68: 0 },
    FRI: { c15: 0, c68: 0 },
    SAT: { c15: 0, c68: 0 },
  };
}

function cloneWeekdayCounts(src: WeekdayAttendanceMap): WeekdayAttendanceMap {
  return {
    MON: { ...src.MON },
    TUE: { ...src.TUE },
    WED: { ...src.WED },
    THU: { ...src.THU },
    FRI: { ...src.FRI },
    SAT: { ...src.SAT },
  };
}

/**
 * Case 2 Reverse Engine:
 * Given a government-sanctioned amount (INR), computes balanced integer Mon-Sat attendance
 * (Class 1-5 and Class 6-8) and exact item quantities so the generated bill matches the
 * target amount and remaining balance reaches Rs 0.
 */
export function solveAttendanceForBudget(
  input: BudgetDistributionInput
): BudgetDistributionResult {
  const safeTarget = Math.max(
    0,
    Number.isFinite(input.targetAmount) ? input.targetAmount : 0
  );
  const roundedTarget = Math.round(safeTarget);
  const share15 = Math.min(
    1,
    Math.max(0, Number.isFinite(input.share1To5) ? input.share1To5 : 0.5)
  );
  const lineOpts = {
    customRates: input.customRates,
    includeGovtSupplied: input.includeGovtSupplied,
  };

  const evaluate = (counts: WeekdayAttendanceMap) => {
    const lines = calculateLinesFromWeekdayAttendance(
      counts,
      input.norms,
      input.items,
      lineOpts
    );
    const summary = calculateInvoiceSummary(lines);
    const gross = Number(
      new Decimal(summary.subtotal).plus(summary.totalTax).toFixed(2)
    );
    return { lines, summary, gross };
  };

  if (roundedTarget === 0) {
    const counts = emptyWeekdayCounts();
    const res = evaluate(counts);
    return {
      targetAmount: safeTarget,
      roundedTarget,
      weekdayCounts: counts,
      total1To5: 0,
      total6To8: 0,
      lines: res.lines,
      summary: res.summary,
      riceQtyKg: 0,
      remainingBalance: Number((safeTarget - res.summary.grandTotal).toFixed(2)),
      exactDelta: Number((safeTarget - res.gross).toFixed(2)),
    };
  }

  const weights = input.dayWeights;
  const totalWeight = WEEKDAYS.reduce(
    (s, wd) => s + Math.max(0, weights[wd] ?? 0),
    0
  );
  const safeWeights = totalWeight > 0 ? weights : EQUAL_WEEKDAY_WEIGHTS;
  const weightSum = WEEKDAYS.reduce((s, wd) => s + safeWeights[wd], 0);

  // Dynamically probe per-student cost under the active norms and rates
  const probe15 = emptyWeekdayCounts();
  const probe68 = emptyWeekdayCounts();
  for (const wd of WEEKDAYS) {
    const w = Math.max(0, safeWeights[wd]) * 100;
    probe15[wd] = { c15: w, c68: 0 };
    probe68[wd] = { c15: 0, c68: w };
  }
  const probeDenom = weightSum * 100;
  const unitCost15 = probeDenom > 0 ? evaluate(probe15).gross / probeDenom : 0;
  const unitCost68 = probeDenom > 0 ? evaluate(probe68).gross / probeDenom : 0;
  const blendedCost = share15 * unitCost15 + (1 - share15) * unitCost68;

  if (blendedCost <= 0) {
    const counts = emptyWeekdayCounts();
    const res = evaluate(counts);
    return {
      targetAmount: safeTarget,
      roundedTarget,
      weekdayCounts: counts,
      total1To5: 0,
      total6To8: 0,
      lines: res.lines,
      summary: res.summary,
      riceQtyKg: 0,
      remainingBalance: Number((safeTarget - res.summary.grandTotal).toFixed(2)),
      exactDelta: Number((safeTarget - res.gross).toFixed(2)),
    };
  }

  const estTotalStudents = Math.max(1, Math.round(safeTarget / blendedCost));
  const init15 = share15 === 0 ? 0 : Math.round(estTotalStudents * share15);
  const init68 =
    share15 === 1 ? 0 : Math.round(estTotalStudents * (1 - share15));

  const counts = distributeMonthlyAttendance(init15, init68, safeWeights);
  const baseCounts = cloneWeekdayCounts(counts);

  const score = (
    c: WeekdayAttendanceMap,
    evalRes: ReturnType<typeof evaluate>
  ): number => {
    const grandDiff = Math.abs(evalRes.summary.grandTotal - roundedTarget);
    const grossDiff = Math.abs(evalRes.gross - safeTarget);
    let dev = 0;
    for (const wd of WEEKDAYS) {
      dev +=
        Math.abs(c[wd].c15 - baseCounts[wd].c15) +
        Math.abs(c[wd].c68 - baseCounts[wd].c68);
    }
    return grandDiff * 100000 + grossDiff * 100 + dev * 0.01;
  };

  let cur = evaluate(counts);
  let curScore = score(counts, cur);
  const allow15 = share15 > 0 && unitCost15 > 0;
  const allow68 = share15 < 1 && unitCost68 > 0;
  const activeClasses: ("c15" | "c68")[] = [
    ...(allow15 ? (["c15"] as const) : []),
    ...(allow68 ? (["c68"] as const) : []),
  ];

  for (let iter = 0; iter < 400; iter++) {
    let bestApply: (() => void) | null = null;
    let bestScore = curScore;
    const gap = Math.abs(cur.summary.grandTotal - roundedTarget);

    // Coarse proportional step across all weekdays when far from target
    if (gap > 150) {
      const deltaEach = Math.max(
        1,
        Math.round((roundedTarget - cur.summary.grandTotal) / (blendedCost * 6))
      );
      const tryMultipliers = [deltaEach, Math.round(deltaEach / 2), 5, -5];
      for (const m of tryMultipliers) {
        if (m === 0) continue;
        let valid = true;
        for (const wd of WEEKDAYS) {
          const d15 = allow15 ? Math.round(m * share15) : 0;
          const d68 = allow68 ? Math.round(m * (1 - share15)) : 0;
          if (counts[wd].c15 + d15 < 0 || counts[wd].c68 + d68 < 0) {
            valid = false;
            break;
          }
        }
        if (!valid) continue;
        const snapshot = cloneWeekdayCounts(counts);
        for (const wd of WEEKDAYS) {
          if (allow15) counts[wd].c15 += Math.round(m * share15);
          if (allow68) counts[wd].c68 += Math.round(m * (1 - share15));
        }
        const r = evaluate(counts);
        const s = score(counts, r);
        if (s < bestScore) {
          bestScore = s;
          const winner = cloneWeekdayCounts(counts);
          bestApply = () => {
            for (const wd of WEEKDAYS) {
              counts[wd].c15 = winner[wd].c15;
              counts[wd].c68 = winner[wd].c68;
            }
          };
        }
        for (const wd of WEEKDAYS) {
          counts[wd].c15 = snapshot[wd].c15;
          counts[wd].c68 = snapshot[wd].c68;
        }
      }
    }

    // Single weekday-cell step
    const stepCandidates =
      gap > 200
        ? [25, -25, 5, -5, 1, -1]
        : gap > 30
        ? [5, -5, 2, -2, 1, -1]
        : [2, -2, 1, -1];

    for (const wd of WEEKDAYS) {
      for (const cls of activeClasses) {
        for (const d of stepCandidates) {
          if (counts[wd][cls] + d < 0) continue;
          counts[wd][cls] += d;
          const r = evaluate(counts);
          const s = score(counts, r);
          if (s < bestScore) {
            bestScore = s;
            bestApply = () => {
              counts[wd][cls] += d;
            };
          }
          counts[wd][cls] -= d;
        }
      }
    }

    // Fine-grain weekday redistribution (+1 / -1 swaps) when within Rs 25
    if (gap <= 25) {
      for (const wd1 of WEEKDAYS) {
        for (const wd2 of WEEKDAYS) {
          if (wd1 === wd2) continue;
          for (const cls of activeClasses) {
            if (counts[wd1][cls] < 1) continue;
            counts[wd1][cls] -= 1;
            counts[wd2][cls] += 1;
            const r = evaluate(counts);
            const s = score(counts, r);
            if (s < bestScore) {
              bestScore = s;
              bestApply = () => {
                counts[wd1][cls] -= 1;
                counts[wd2][cls] += 1;
              };
            }
            counts[wd1][cls] += 1;
            counts[wd2][cls] -= 1;
          }
        }
      }
    }

    if (!bestApply) break;
    bestApply();
    cur = evaluate(counts);
    curScore = bestScore;
    if (
      cur.summary.grandTotal === roundedTarget &&
      Math.abs(cur.gross - safeTarget) < 0.15
    ) {
      break;
    }
  }

  const { total1To5, total6To8 } = sumWeekdayAttendance(counts);
  const govtItemIds = input.items
    .filter((item) => item.isGovtSupplied)
    .map((item) => item.id);
  const riceQtyKg = calculateRiceQtyKg(
    counts,
    input.norms,
    govtItemIds.length > 0 ? govtItemIds : "i-rice"
  );

  return {
    targetAmount: safeTarget,
    roundedTarget,
    weekdayCounts: counts,
    total1To5,
    total6To8,
    lines: cur.lines,
    summary: cur.summary,
    riceQtyKg,
    remainingBalance: Number(
      (roundedTarget - cur.summary.grandTotal).toFixed(2)
    ),
    exactDelta: Number((safeTarget - cur.gross).toFixed(2)),
  };
}
