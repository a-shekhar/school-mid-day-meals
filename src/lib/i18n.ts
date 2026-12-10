import { formatBillingMonthLabel } from "@/lib/billing-engine";
import type { InvoiceStatus, MdmItem } from "@/types/mdm";

export type AppLanguage = "en" | "hi" | "both";

const HINDI_MONTH_NAMES = [
  "जनवरी",
  "फरवरी",
  "मार्च",
  "अप्रैल",
  "मई",
  "जून",
  "जुलाई",
  "अगस्त",
  "सितंबर",
  "अक्टूबर",
  "नवंबर",
  "दिसंबर",
];

const SHORT_HINDI_MONTH_NAMES = [
  "जन",
  "फर",
  "मार्च",
  "अप्रै",
  "मई",
  "जून",
  "जुल",
  "अग",
  "सित",
  "अक्टू",
  "नव",
  "दिस",
];

/**
 * Picks compact single-language copy (`en` for English/Both, `hi` for Hindi)
 * so tight buttons and badges never wrap awkwardly.
 */
export function pickText(lang: AppLanguage, en: string, hi: string): string {
  return lang === "hi" ? hi : en;
}

/**
 * Picks bilingual copy when `lang === "both"` for headings, nav labels,
 * status indicators, and guided helper text.
 */
export function biText(lang: AppLanguage, en: string, hi: string): string {
  if (lang === "hi") return hi;
  if (lang === "both") return en === hi ? en : `${en} • ${hi}`;
  return en;
}

export function formatItemTitle(
  item: Pick<MdmItem, "name" | "hindiName">,
  lang: AppLanguage
): { primary: string; secondary: string | null } {
  const hi = item.hindiName?.trim() || "";
  if (lang === "hi") {
    return {
      primary: hi || item.name,
      secondary: hi ? item.name : null,
    };
  }
  if (lang === "both") {
    return {
      primary: hi ? `${item.name} • ${hi}` : item.name,
      secondary: null,
    };
  }
  return {
    primary: item.name,
    secondary: hi || null,
  };
}

export function formatMonthLocalized(
  yearMonth: string | undefined,
  fallbackLabel: string,
  lang: AppLanguage,
  short = false
): string {
  if (!yearMonth || !/^\d{4}-\d{2}$/.test(yearMonth)) {
    return fallbackLabel;
  }
  const [yrStr, moStr] = yearMonth.split("-");
  const monthIdx = Number(moStr) - 1;
  if (monthIdx < 0 || monthIdx > 11) return fallbackLabel;

  const enLabel = formatBillingMonthLabel(yearMonth);
  const hiMonth = short
    ? SHORT_HINDI_MONTH_NAMES[monthIdx]
    : HINDI_MONTH_NAMES[monthIdx];
  const hiLabel = `${hiMonth} ${yrStr}`;

  if (lang === "hi") return hiLabel;
  if (lang === "both") return `${enLabel} (${hiMonth})`;
  return enLabel;
}

export function getNextYearMonth(yearMonth?: string): string | null {
  if (!yearMonth || !/^\d{4}-\d{2}$/.test(yearMonth)) return null;
  const [yStr, mStr] = yearMonth.split("-");
  let year = Number(yStr);
  let month = Number(mStr);
  if (!Number.isFinite(year) || !Number.isFinite(month)) return null;
  month += 1;
  if (month > 12) {
    month = 1;
    year += 1;
  }
  return `${year}-${String(month).padStart(2, "0")}`;
}

export interface InvoiceStatusUi {
  dot: string;
  text: string;
  badgeBg: string;
  label: string;
  shortLabel: string;
}

export function getInvoiceStatusMeta(
  status: InvoiceStatus,
  lang: AppLanguage
): InvoiceStatusUi {
  switch (status) {
    case "PAID":
      return {
        dot: "bg-emerald-500",
        text: "text-emerald-700 dark:text-emerald-400",
        badgeBg:
          "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200/70 dark:border-emerald-900/60",
        label: biText(lang, "Paid", "भुगतान हुआ"),
        shortLabel: pickText(lang, "Paid", "भुगतान हुआ"),
      };
    case "ISSUED":
      return {
        dot: "bg-sky-500",
        text: "text-sky-700 dark:text-sky-400",
        badgeBg:
          "bg-sky-50 dark:bg-sky-950/60 border-sky-200/70 dark:border-sky-900/60",
        label: biText(lang, "Pending", "बाकी (जारी)"),
        shortLabel: pickText(lang, "Pending", "बाकी"),
      };
    case "DRAFT":
      return {
        dot: "bg-amber-500",
        text: "text-amber-700 dark:text-amber-400",
        badgeBg:
          "bg-amber-50 dark:bg-amber-950/60 border-amber-200/70 dark:border-amber-900/60",
        label: biText(lang, "Draft", "ड्राफ्ट"),
        shortLabel: pickText(lang, "Draft", "ड्राफ्ट"),
      };
    case "CANCELLED":
    default:
      return {
        dot: "bg-rose-500",
        text: "text-rose-700 dark:text-rose-400",
        badgeBg:
          "bg-rose-50 dark:bg-rose-950/60 border-rose-200/70 dark:border-rose-900/60",
        label: biText(lang, "Cancelled", "रद्द"),
        shortLabel: pickText(lang, "Cancelled", "रद्द"),
      };
  }
}
