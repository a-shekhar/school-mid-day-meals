"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Calendar,
  Check,
  CopyPlus,
  Download,
  FileSpreadsheet,
  FileText,
  FilterX,
  Layers,
  List,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  Share2,
  Trash2,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useMdm } from "@/context/MdmContext";
import { formatInrCurrency } from "@/lib/billing-engine";
import { downloadInvoicesCsv } from "@/lib/csv-export";
import { formatMonthLocalized, getInvoiceStatusMeta } from "@/lib/i18n";
import {
  downloadInvoicePdf,
  downloadMonthlySummaryPdf,
  shareInvoiceOnWhatsApp,
} from "@/lib/pdf-generator";
import type { Invoice, InvoiceStatus } from "@/types/mdm";

type StatusFilterValue = "ALL" | "PENDING" | InvoiceStatus;

const STATUS_FILTERS: StatusFilterValue[] = [
  "ALL",
  "PENDING",
  "PAID",
  "ISSUED",
  "DRAFT",
  "CANCELLED",
];

function getMonthKey(inv: Invoice): string {
  return inv.yearMonth || inv.billingMonth || "Unknown";
}

export default function InvoicesPage() {
  const { lang, t, tb } = useLanguage();
  const {
    invoices,
    invoicesLoading,
    invoicesError,
    refreshInvoices,
    updateInvoiceStatus,
    deleteInvoice,
    schools,
  } = useMdm();

  const [statusFilter, setStatusFilter] = useState<StatusFilterValue>("ALL");
  const [schoolFilter, setSchoolFilter] = useState<string>("ALL");
  const [monthFilter, setMonthFilter] = useState<string>("ALL");
  const [groupByMonth, setGroupByMonth] = useState<boolean>(true);
  const [query, setQuery] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [sharingId, setSharingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const schoolParam = params.get("school");
    const monthParam = params.get("month");
    const statusParam = params.get("status");

    if (schoolParam) setSchoolFilter(schoolParam);
    if (monthParam) setMonthFilter(monthParam);
    if (
      statusParam === "ALL" ||
      statusParam === "PENDING" ||
      statusParam === "PAID" ||
      statusParam === "ISSUED" ||
      statusParam === "DRAFT" ||
      statusParam === "CANCELLED"
    ) {
      setStatusFilter(statusParam);
    }
  }, []);

  const schoolOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of schools) {
      map.set(s.id, s.name);
    }
    for (const inv of invoices) {
      if (!map.has(inv.buyer.id)) {
        map.set(inv.buyer.id, inv.buyer.name);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [schools, invoices]);

  const monthOptions = useMemo(() => {
    const map = new Map<string, { yearMonth?: string; label: string }>();
    for (const inv of invoices) {
      const key = getMonthKey(inv);
      if (!map.has(key)) {
        map.set(key, {
          yearMonth: inv.yearMonth,
          label: inv.billingMonth,
        });
      }
    }
    return Array.from(map.entries())
      .map(([key, meta]) => ({
        key,
        label: formatMonthLocalized(meta.yearMonth, meta.label, lang),
      }))
      .sort((a, b) => b.key.localeCompare(a.key));
  }, [invoices, lang]);

  // Overall status totals (respecting school & month filters so summary stays contextual)
  const summaryStats = useMemo(() => {
    const scoped = invoices.filter((inv) => {
      const matchesSchool =
        schoolFilter === "ALL" || inv.buyer.id === schoolFilter;
      const matchesMonth =
        monthFilter === "ALL" || getMonthKey(inv) === monthFilter;
      return matchesSchool && matchesMonth && inv.status !== "CANCELLED";
    });
    const paid = scoped.filter((i) => i.status === "PAID");
    const pending = scoped.filter(
      (i) => i.status === "ISSUED" || i.status === "DRAFT"
    );
    return {
      allCount: scoped.length,
      allTotal: scoped.reduce((s, i) => s + i.grandTotal, 0),
      paidCount: paid.length,
      paidTotal: paid.reduce((s, i) => s + i.grandTotal, 0),
      pendingCount: pending.length,
      pendingTotal: pending.reduce((s, i) => s + i.grandTotal, 0),
    };
  }, [invoices, schoolFilter, monthFilter]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return invoices.filter((inv) => {
      const matchesStatus =
        statusFilter === "ALL"
          ? true
          : statusFilter === "PENDING"
          ? inv.status === "ISSUED" || inv.status === "DRAFT"
          : inv.status === statusFilter;
      const matchesSchool =
        schoolFilter === "ALL" || inv.buyer.id === schoolFilter;
      const matchesMonth =
        monthFilter === "ALL" || getMonthKey(inv) === monthFilter;
      const matchesQuery =
        !q ||
        inv.buyer.name.toLowerCase().includes(q) ||
        inv.vendor.name.toLowerCase().includes(q) ||
        inv.billingMonth.toLowerCase().includes(q) ||
        String(inv.slNo).includes(q);
      return matchesStatus && matchesSchool && matchesMonth && matchesQuery;
    });
  }, [invoices, statusFilter, schoolFilter, monthFilter, query]);

  const groupedByMonth = useMemo(() => {
    const groups = new Map<
      string,
      { key: string; label: string; total: number; items: Invoice[] }
    >();
    for (const inv of filtered) {
      const key = getMonthKey(inv);
      const existing = groups.get(key);
      const invAmount = inv.status === "CANCELLED" ? 0 : inv.grandTotal;
      if (existing) {
        existing.items.push(inv);
        existing.total += invAmount;
      } else {
        groups.set(key, {
          key,
          label: formatMonthLocalized(inv.yearMonth, inv.billingMonth, lang),
          total: invAmount,
          items: [inv],
        });
      }
    }
    return Array.from(groups.values());
  }, [filtered, lang]);

  const filteredTotal = filtered
    .filter((i) => i.status !== "CANCELLED")
    .reduce((s, inv) => s + inv.grandTotal, 0);

  const hasActiveFilters =
    statusFilter !== "ALL" ||
    schoolFilter !== "ALL" ||
    monthFilter !== "ALL" ||
    query.trim() !== "";

  function clearFilters() {
    setStatusFilter("ALL");
    setSchoolFilter("ALL");
    setMonthFilter("ALL");
    setQuery("");
  }

  function getStatusFilterLabel(status: StatusFilterValue): string {
    switch (status) {
      case "ALL":
        return t("All", "सभी");
      case "PENDING":
        return t("Pending", "बाकी");
      case "PAID":
        return t("Paid", "भुगतान हुआ");
      case "ISSUED":
        return t("Issued", "जारी");
      case "DRAFT":
        return t("Draft", "ड्राफ्ट");
      case "CANCELLED":
        return t("Cancelled", "रद्द");
    }
  }

  async function handleMarkPaid(invoiceId: string) {
    setActionError(null);
    setUpdatingId(invoiceId);
    try {
      await updateInvoiceStatus(invoiceId, "PAID");
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : t("Failed to update bill status.", "बिल की स्थिति अपडेट नहीं हो सकी।")
      );
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleShare(invoice: Invoice) {
    setActionError(null);
    setSharingId(invoice.id);
    try {
      await shareInvoiceOnWhatsApp(invoice);
    } catch {
      setActionError(
        t("Could not open share dialog.", "शेयर विकल्प नहीं खुल सका।")
      );
    } finally {
      setSharingId(null);
    }
  }

  async function handleDeleteInvoice(invoiceId: string) {
    setActionError(null);
    setDeletingId(invoiceId);
    try {
      await deleteInvoice(invoiceId);
      setConfirmDeleteId(null);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : t("Failed to delete bill.", "बिल हटाया नहीं जा सका।")
      );
    } finally {
      setDeletingId(null);
    }
  }

  function renderBillRow(inv: Invoice) {
    const statusInfo = getInvoiceStatusMeta(inv.status, lang);
    const isUpdating = updatingId === inv.id;
    const isSharing = sharingId === inv.id;
    const isDeleting = deletingId === inv.id;
    const isConfirmingDelete = confirmDeleteId === inv.id;
    const monthText = formatMonthLocalized(
      inv.yearMonth,
      inv.billingMonth,
      lang
    );

    return (
      <div
        key={inv.id}
        className="px-4 sm:px-5 py-3.5 space-y-2.5 hover:bg-zinc-50/70 dark:hover:bg-zinc-800/35 transition-colors"
      >
        <div className="flex items-start justify-between gap-3">
          <Link href={`/invoices/${inv.id}`} className="min-w-0 flex-1 group">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-sm font-bold text-zinc-950 dark:text-zinc-50 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 transition-colors truncate">
                {inv.buyer.name}
              </span>
              <span className="text-[11px] font-mono-num px-1.5 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 shrink-0">
                #{inv.slNo}
              </span>
              {inv.calculationMode === "BUDGET_TO_ATTENDANCE" && (
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 shrink-0">
                  {t("Fund ₹0", "फंड ₹0")}
                </span>
              )}
              {((inv.totalStudents1To5 ?? 0) > 0 &&
                (inv.totalStudents6To8 ?? 0) === 0) ||
              inv.periodLabel.includes("Class 1–5") ? (
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 shrink-0">
                  {t("1–5", "1–5")}
                </span>
              ) : ((inv.totalStudents6To8 ?? 0) > 0 &&
                  (inv.totalStudents1To5 ?? 0) === 0) ||
                inv.periodLabel.includes("Class 6–8") ? (
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 shrink-0">
                  {t("6–8", "6–8")}
                </span>
              ) : null}
            </div>

            <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                {monthText}
              </span>
              <span>•</span>
              <span className="truncate">{inv.vendor.name}</span>
              {(inv.totalStudents1To5 !== undefined ||
                inv.totalStudents6To8 !== undefined) && (
                <>
                  <span>•</span>
                  <span className="font-mono-num text-[11px]">
                    1–5: {(inv.totalStudents1To5 ?? 0).toLocaleString("en-IN")} |
                    6–8: {(inv.totalStudents6To8 ?? 0).toLocaleString("en-IN")}
                  </span>
                </>
              )}
            </div>
            {inv.passedAmountNote && (
              <div className="mt-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 truncate">
                {t("Note:", "नोट:")} {inv.passedAmountNote}
              </div>
            )}
          </Link>

          <Link href={`/invoices/${inv.id}`} className="text-right shrink-0">
            <div className="text-base font-extrabold text-zinc-950 dark:text-zinc-50 font-mono-num">
              ₹{formatInrCurrency(inv.grandTotal)}
            </div>
            <div
              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full border mt-0.5 ${statusInfo.badgeBg} ${statusInfo.text}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dot}`} />
              <span>{statusInfo.shortLabel}</span>
            </div>
          </Link>
        </div>

        {/* Mobile + Desktop Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {inv.status !== "PAID" && inv.status !== "CANCELLED" && (
              <button
                type="button"
                disabled={isUpdating}
                onClick={() => void handleMarkPaid(inv.id)}
                className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-900/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition cursor-pointer disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" />
                {isUpdating
                  ? t("Saving...", "सेव हो रहा है...")
                  : t("Mark Paid", "भुगतान दर्ज करें")}
              </button>
            )}

            <button
              type="button"
              onClick={() => downloadInvoicePdf(inv)}
              className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t("PDF", "PDF")}</span>
            </button>

            <button
              type="button"
              disabled={isSharing}
              onClick={() => void handleShare(inv)}
              className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition cursor-pointer disabled:opacity-50"
            >
              <Share2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{t("Share", "शेयर")}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/attendance?fromInvoice=${inv.id}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-emerald-700 dark:hover:text-emerald-400 px-2 py-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
            >
              <CopyPlus className="w-3.5 h-3.5" />
              <span>{t("Repeat next month", "अगले महीने कॉपी करें")}</span>
            </Link>

            {isConfirmingDelete ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => void handleDeleteInvoice(inv.id)}
                  className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white transition cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3 h-3" />
                  {isDeleting
                    ? t("Deleting...", "हट रहा है...")
                    : t("Confirm Delete", "पक्का हटाएं")}
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setConfirmDeleteId(null)}
                  className="text-xs font-medium px-2 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 cursor-pointer disabled:opacity-50"
                >
                  {t("Cancel", "रद्द")}
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={isDeleting || isUpdating}
                onClick={() => setConfirmDeleteId(inv.id)}
                title={t("Delete bill", "बिल हटाएं")}
                aria-label={`${t("Delete bill", "बिल हटाएं")} #${inv.slNo}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 px-2 py-1.5 rounded-lg transition cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t("Delete", "हटाएं")}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
            {tb("All Previous Bills", "पिछले और सभी बिल")}
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            {t(
              `${filtered.length} bill${
                filtered.length === 1 ? "" : "s"
              } shown • Total`,
              `${filtered.length} बिल दिखाए गए • कुल`
            )}{" "}
            <span className="font-semibold text-zinc-800 dark:text-zinc-200 font-mono-num">
              ₹{formatInrCurrency(filteredTotal)}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {filtered.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => downloadInvoicesCsv(filtered)}
                title={t(
                  "Download filtered bills as Excel CSV",
                  "एक्सेल (CSV) शीट डाउनलोड करें"
                )}
                className="inline-flex items-center gap-1.5 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-semibold px-3 py-2 rounded-xl transition cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>{t("Excel (CSV)", "एक्सेल")}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  downloadMonthlySummaryPdf(
                    filtered,
                    `${filtered.length} Bills Register`
                  )
                }
                title={t(
                  "Download 1-page summary PDF register",
                  "सभी बिल की सारांश PDF डाउनलोड करें"
                )}
                className="inline-flex items-center gap-1.5 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-semibold px-3 py-2 rounded-xl transition cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                <span>{t("Summary PDF", "सारांश PDF")}</span>
              </button>
            </>
          )}

          <Link
            href="/attendance"
            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold px-3.5 py-2 rounded-xl shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            {t("New Bill", "नया बिल")}
          </Link>
        </div>
      </div>

      {invoicesError && (
        <div className="rounded-2xl border border-amber-300/80 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div>
              <div className="font-semibold">
                {tb("Could not load bills", "बिल लोड नहीं हो सके")}
              </div>
              <p className="text-amber-800 dark:text-amber-300">
                {invoicesError}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void refreshInvoices()}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-100 hover:bg-amber-200 dark:hover:bg-amber-800/70 transition self-start sm:self-center shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {t("Retry", "पुनः प्रयास करें")}
          </button>
        </div>
      )}

      {actionError && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
          {actionError}
        </div>
      )}

      {/* Clickable Paid / Pending / Total Summary Cards */}
      {invoices.length > 0 && (
        <div className="grid grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => setStatusFilter("ALL")}
            className={`text-left rounded-2xl border p-3 sm:p-3.5 transition cursor-pointer ${
              statusFilter === "ALL"
                ? "border-zinc-900 dark:border-zinc-200 bg-white dark:bg-zinc-900 shadow-xs"
                : "border-zinc-200/80 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/70 hover:bg-white dark:hover:bg-zinc-900"
            }`}
          >
            <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 truncate">
              {t("Total Billed", "कुल बिल")} ({summaryStats.allCount})
            </div>
            <div className="text-sm sm:text-lg font-extrabold font-mono-num text-zinc-950 dark:text-zinc-50 mt-0.5 truncate">
              ₹{formatInrCurrency(summaryStats.allTotal)}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter("PAID")}
            className={`text-left rounded-2xl border p-3 sm:p-3.5 transition cursor-pointer ${
              statusFilter === "PAID"
                ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 shadow-xs"
                : "border-zinc-200/80 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/70 hover:bg-white dark:hover:bg-zinc-900"
            }`}
          >
            <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 truncate">
              {t("Paid", "भुगतान हुआ")} ({summaryStats.paidCount})
            </div>
            <div className="text-sm sm:text-lg font-extrabold font-mono-num text-emerald-800 dark:text-emerald-300 mt-0.5 truncate">
              ₹{formatInrCurrency(summaryStats.paidTotal)}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter("PENDING")}
            className={`text-left rounded-2xl border p-3 sm:p-3.5 transition cursor-pointer ${
              statusFilter === "PENDING"
                ? "border-sky-500 bg-sky-50/70 dark:bg-sky-950/30 shadow-xs"
                : "border-zinc-200/80 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/70 hover:bg-white dark:hover:bg-zinc-900"
            }`}
          >
            <div className="text-[11px] font-medium text-sky-700 dark:text-sky-400 truncate">
              {t("Pending", "बाकी")} ({summaryStats.pendingCount})
            </div>
            <div className="text-sm sm:text-lg font-extrabold font-mono-num text-sky-800 dark:text-sky-300 mt-0.5 truncate">
              ₹{formatInrCurrency(summaryStats.pendingTotal)}
            </div>
          </button>
        </div>
      )}

      {/* Search + School + Month + Status Filters */}
      {invoices.length > 0 && (
        <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 p-3.5 space-y-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t(
                "Search school, shop, month, or bill #...",
                "विद्यालय, दुकान, महीना या बिल नंबर खोजें..."
              )}
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <select
              value={schoolFilter}
              onChange={(e) => setSchoolFilter(e.target.value)}
              aria-label={t("Filter by school", "विद्यालय चुनें")}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            >
              <option value="ALL">
                {t("All Schools", "सभी विद्यालय")}
              </option>
              {schoolOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              aria-label={t("Filter by month", "महीना चुनें")}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            >
              <option value="ALL">
                {t("All Months (Previous & Current)", "सभी महीने (पुराने और नए)")}
              </option>
              {monthOptions.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {STATUS_FILTERS.map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition shrink-0 cursor-pointer ${
                    statusFilter === status
                      ? "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950"
                      : "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-700"
                  }`}
                >
                  {getStatusFilterLabel(status)}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                >
                  <FilterX className="w-3.5 h-3.5" />
                  {t("Clear", "हटाएं")}
                </button>
              )}

              <div className="inline-flex bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-lg text-xs">
                <button
                  type="button"
                  onClick={() => setGroupByMonth(true)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md font-semibold transition cursor-pointer ${
                    groupByMonth
                      ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs"
                      : "text-zinc-500 dark:text-zinc-400"
                  }`}
                >
                  <Layers className="w-3 h-3" />
                  {t("By Month", "महीनेवार")}
                </button>
                <button
                  type="button"
                  onClick={() => setGroupByMonth(false)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md font-semibold transition cursor-pointer ${
                    !groupByMonth
                      ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs"
                      : "text-zinc-500 dark:text-zinc-400"
                  }`}
                >
                  <List className="w-3 h-3" />
                  {t("List", "सूची")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bills List (Grouped by Month or Flat List) */}
      {invoicesLoading && invoices.length === 0 ? (
        <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 p-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
          {t("Loading monthly bills...", "मासिक बिल लोड हो रहे हैं...")}
        </section>
      ) : filtered.length === 0 ? (
        <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 p-10 text-center space-y-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <ReceiptText className="w-9 h-9 mx-auto text-zinc-300 dark:text-zinc-700" />
          <div className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
            {invoices.length === 0
              ? tb("No bills created yet.", "अभी तक कोई बिल नहीं बना है।")
              : tb("No bills match your filter.", "खोज से मेल खाने वाला कोई बिल नहीं मिला।")}
          </div>
          {invoices.length === 0 ? (
            <Link
              href="/attendance"
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-2 rounded-xl transition"
            >
              <Plus className="w-3.5 h-3.5" />
              {t("Create Your First Bill", "अपना पहला बिल बनाएं")}
            </Link>
          ) : (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1.5 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-semibold px-4 py-2 rounded-xl transition cursor-pointer"
            >
              {t("Show all bills", "सभी बिल दिखाएं")}
            </button>
          )}
        </section>
      ) : groupByMonth ? (
        <div className="space-y-4">
          {groupedByMonth.map((group) => (
            <section
              key={group.key}
              className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
            >
              <div className="px-4 sm:px-5 py-2.5 bg-zinc-50/90 dark:bg-zinc-950/60 border-b border-zinc-200/80 dark:border-zinc-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-bold text-zinc-900 dark:text-zinc-100">
                  <Calendar className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{group.label}</span>
                  <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    • {group.items.length}{" "}
                    {t(
                      group.items.length === 1 ? "bill" : "bills",
                      "बिल"
                    )}
                  </span>
                </div>
                <div className="text-xs font-extrabold font-mono-num text-zinc-900 dark:text-zinc-100">
                  ₹{formatInrCurrency(group.total)}
                </div>
              </div>
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                {group.items.map(renderBillRow)}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
            {filtered.map(renderBillRow)}
          </div>
        </section>
      )}
    </div>
  );
}
