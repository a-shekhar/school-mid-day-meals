"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  CopyPlus,
  Download,
  FileSpreadsheet,
  History,
  Save,
  Smartphone,
  Trash2,
} from "lucide-react";
import { PrintInvoiceButton } from "@/components/PrintInvoiceButton";
import { useLanguage } from "@/context/LanguageContext";
import { useMdm } from "@/context/MdmContext";
import { formatInrCurrency } from "@/lib/billing-engine";
import { suggestHindiItemName } from "@/lib/hindi-item-names";
import {
  formatItemTitle,
  formatMonthLocalized,
  getInvoiceStatusMeta,
} from "@/lib/i18n";
import { downloadInvoicePdf } from "@/lib/pdf-generator";
import type { Invoice, InvoiceStatus } from "@/types/mdm";

const ALL_STATUSES: InvoiceStatus[] = ["DRAFT", "ISSUED", "PAID", "CANCELLED"];

export function InvoiceViewer({ id }: { id: string }) {
  const router = useRouter();
  const { lang, t, tb } = useLanguage();
  const {
    invoices,
    invoicesLoading,
    items,
    fetchInvoiceById,
    updateInvoice,
    updateInvoiceStatus,
    deleteInvoice,
  } = useMdm();
  const [viewMode, setViewMode] = useState<"mobile" | "a4">("mobile");
  const [fetchedInvoice, setFetchedInvoice] = useState<Invoice | null>(null);
  const [fetchingById, setFetchingById] = useState(false);
  const [pairedId, setPairedId] = useState<string | null>(null);
  const [fetchedPaired, setFetchedPaired] = useState<Invoice | null>(null);
  const [showMoreActions, setShowMoreActions] = useState(false);
  const [busyStatus, setBusyStatus] = useState(false);
  const [noteInput, setNoteInput] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [noteSavedNotice, setNoteSavedNotice] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const contextInvoice = invoices.find((inv) => inv.id === id) ?? null;
  const invoice = contextInvoice ?? fetchedInvoice;
  const pairedInvoice = useMemo(() => {
    if (!pairedId || pairedId === id) return null;
    return (
      invoices.find((inv) => inv.id === pairedId) ??
      (fetchedPaired?.id === pairedId ? fetchedPaired : null)
    );
  }, [pairedId, id, invoices, fetchedPaired]);

  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("paired");
    setPairedId(param && param !== id ? param : null);
  }, [id]);

  useEffect(() => {
    if (!pairedId || pairedId === id || invoicesLoading) return;
    if (invoices.some((inv) => inv.id === pairedId)) return;
    let active = true;
    void fetchInvoiceById(pairedId)
      .then((res) => {
        if (active && res) setFetchedPaired(res);
      })
      .catch(() => {
        // Ignore if paired bill no longer exists
      });
    return () => {
      active = false;
    };
  }, [pairedId, id, invoices, invoicesLoading, fetchInvoiceById]);

  useEffect(() => {
    setNoteInput(invoice?.passedAmountNote ?? "");
    setNoteSavedNotice(false);
  }, [invoice?.id, invoice?.passedAmountNote]);

  const itemById = useMemo(
    () => new Map(items.map((item) => [item.id, item])),
    [items]
  );

  // All bills for this same school so user can see & jump between previous months
  const schoolBills = useMemo(() => {
    if (!invoice) return [];
    return invoices.filter((inv) => inv.buyer.id === invoice.buyer.id);
  }, [invoices, invoice]);

  useEffect(() => {
    if (contextInvoice || invoicesLoading) return;
    let active = true;
    setFetchingById(true);
    void fetchInvoiceById(id)
      .then((res) => {
        if (active) setFetchedInvoice(res);
      })
      .catch(() => {
        // Leave null so Not Found renders cleanly
      })
      .finally(() => {
        if (active) setFetchingById(false);
      });
    return () => {
      active = false;
    };
  }, [id, contextInvoice, invoicesLoading, fetchInvoiceById]);

  const taxSummaryLabel = useMemo(() => {
    if (!invoice) return "CGST + SGST";
    const taxedSlabs = invoice.taxBreakup.filter((s) => s.gstRate > 0);
    if (taxedSlabs.length === 0) return "GST (0%)";
    if (taxedSlabs.length === 1) {
      const s = taxedSlabs[0];
      return `CGST + SGST (${s.cgstRate}% + ${s.sgstRate}%)`;
    }
    return `CGST + SGST (${taxedSlabs
      .map((s) => `${s.gstRate}%`)
      .join(", ")})`;
  }, [invoice]);

  async function handleStatusChange(nextStatus: InvoiceStatus) {
    if (!invoice || nextStatus === invoice.status) return;
    setActionError(null);
    setBusyStatus(true);
    try {
      const updated = await updateInvoiceStatus(invoice.id, nextStatus);
      setFetchedInvoice(updated);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : t("Failed to update bill status.", "बिल की स्थिति अपडेट नहीं हो सकी।")
      );
    } finally {
      setBusyStatus(false);
    }
  }

  async function handleSaveNote(e: React.FormEvent) {
    e.preventDefault();
    if (!invoice) return;
    setActionError(null);
    setNoteSavedNotice(false);
    setSavingNote(true);
    try {
      const trimmed = noteInput.trim();
      const updated = await updateInvoice(invoice.id, {
        passedAmountNote: trimmed ? trimmed : null,
      });
      setFetchedInvoice(updated);
      setNoteSavedNotice(true);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : t("Failed to save payment note.", "भुगतान नोट सेव नहीं हो सका।")
      );
    } finally {
      setSavingNote(false);
    }
  }

  async function handleDelete() {
    if (!invoice) return;
    setActionError(null);
    setDeleting(true);
    try {
      await deleteInvoice(invoice.id);
      router.push("/invoices");
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : t("Failed to delete bill.", "बिल हटाया नहीं जा सका।")
      );
      setDeleting(false);
    }
  }

  if ((invoicesLoading || fetchingById) && !invoice) {
    return (
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
        {t("Loading bill...", "बिल लोड हो रहा है...")}
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-8 text-center space-y-3">
        <div className="text-base font-bold text-zinc-900 dark:text-zinc-100">
          {tb("Bill Not Found", "बिल नहीं मिला")}
        </div>
        <Link
          href="/invoices"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          {t("Back to Bills", "सभी बिल पर वापस जाएं")}
        </Link>
      </div>
    );
  }

  const statusMeta = getInvoiceStatusMeta(invoice.status, lang);
  const localizedMonth = formatMonthLocalized(
    invoice.yearMonth,
    invoice.billingMonth,
    lang
  );

  return (
    <div className="space-y-4">
      {/* Clean Action Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2.5 bg-white dark:bg-zinc-900 p-3 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <Link
          href="/invoices"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white px-1"
        >
          <ArrowLeft className="w-4 h-4" />
          {t("All Bills", "सभी बिल")}
        </Link>

        <div className="inline-flex bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setViewMode("mobile")}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
              viewMode === "mobile"
                ? "bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50 shadow-xs"
                : "text-zinc-500 dark:text-zinc-400"
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            {t("Receipt", "रसीद")}
          </button>
          <button
            type="button"
            onClick={() => setViewMode("a4")}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
              viewMode === "a4"
                ? "bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50 shadow-xs"
                : "text-zinc-500 dark:text-zinc-400"
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            {t("English A4 Sheet", "अंग्रेज़ी A4 पेज")}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {invoice.status !== "PAID" && invoice.status !== "CANCELLED" && (
            <button
              type="button"
              disabled={busyStatus || deleting}
              onClick={() => void handleStatusChange("PAID")}
              className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-900/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition cursor-pointer disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              {busyStatus
                ? t("Saving...", "सेव हो रहा है...")
                : t("Mark Paid", "भुगतान दर्ज करें")}
            </button>
          )}
          <PrintInvoiceButton invoice={invoice} />
          <button
            type="button"
            disabled={busyStatus || deleting}
            onClick={() => setConfirmDelete((v) => !v)}
            title={t("Delete Bill", "बिल हटाएं")}
            aria-label={t("Delete Bill", "बिल हटाएं")}
            className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-2 rounded-xl border border-rose-200/80 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" />
            <span className="hidden sm:inline">{t("Delete", "हटाएं")}</span>
          </button>
        </div>
      </div>

      {pairedInvoice && (
        <div className="no-print rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="text-emerald-950 dark:text-emerald-100">
            <span className="font-bold">
              {t("Separate Class Bill Ready:", "अलग कक्षा का बिल भी तैयार है:")}
            </span>{" "}
            <span>
              #{pairedInvoice.slNo} ({pairedInvoice.periodLabel}) • ₹
              {formatInrCurrency(pairedInvoice.grandTotal)}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                downloadInvoicePdf(invoice);
                downloadInvoicePdf(pairedInvoice);
              }}
              className="inline-flex items-center gap-1 font-semibold px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/50 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {t("Download Both PDFs", "दोनों PDF डाउनलोड करें")}
            </button>
            <Link
              href={`/invoices/${pairedInvoice.id}?paired=${invoice.id}`}
              className="inline-flex items-center gap-1 font-semibold px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition"
            >
              {t(`Open Bill #${pairedInvoice.slNo} →`, `बिल #${pairedInvoice.slNo} खोलें →`)}
            </Link>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="no-print rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-semibold text-rose-900 dark:text-rose-200">
            {t(
              `Delete Bill #${invoice.slNo} (${localizedMonth}) permanently?`,
              `क्या बिल #${invoice.slNo} (${localizedMonth}) को हमेशा के लिए हटाना है?`
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={deleting}
              onClick={() => void handleDelete()}
              className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white transition cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {deleting
                ? t("Deleting...", "हटाया जा रहा है...")
                : t("Confirm Delete", "पक्का हटाएं")}
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => setConfirmDelete(false)}
              className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 cursor-pointer disabled:opacity-50"
            >
              {t("Cancel", "रद्द करें")}
            </button>
          </div>
        </div>
      )}

      {actionError && (
        <div className="no-print rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
          {actionError}
        </div>
      )}

      {/* Mobile Receipt View (Bilingual UI, zero horizontal scroll) */}
      {viewMode === "mobile" && (
        <div className="no-print bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          {/* Receipt Header */}
          <div className="p-5 border-b border-zinc-100 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                <span>
                  {t("Bill", "बिल")} #{invoice.slNo} • {localizedMonth}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${statusMeta.badgeBg} ${statusMeta.text}`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`}
                  />
                  {statusMeta.label}
                </span>
              </div>
              <h1 className="text-xl font-bold text-zinc-950 dark:text-zinc-50 mt-1">
                {invoice.buyer.name}
              </h1>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                {t("Supplier:", "राशन दुकान:")} {invoice.vendor.name}
                {invoice.vendor.gstin ? ` (${invoice.vendor.gstin})` : ""}
              </div>
              {(invoice.totalStudents1To5 !== undefined ||
                invoice.riceQtyKg !== undefined ||
                invoice.targetBudget !== undefined) && (
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {invoice.totalStudents1To5 !== undefined && (
                    <span className="text-[11px] font-mono-num px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                      {invoice.totalStudents1To5 > 0 &&
                      (invoice.totalStudents6To8 ?? 0) === 0
                        ? `${t("Class 1–5:", "कक्षा 1–5:")} ${invoice.totalStudents1To5.toLocaleString(
                            "en-IN"
                          )}`
                        : (invoice.totalStudents6To8 ?? 0) > 0 &&
                          invoice.totalStudents1To5 === 0
                        ? `${t("Class 6–8:", "कक्षा 6–8:")} ${(
                            invoice.totalStudents6To8 ?? 0
                          ).toLocaleString("en-IN")}`
                        : `${t("1–5:", "कक्षा 1–5:")} ${invoice.totalStudents1To5.toLocaleString(
                            "en-IN"
                          )} | ${t("6–8:", "6–8:")} ${(
                            invoice.totalStudents6To8 ?? 0
                          ).toLocaleString("en-IN")}`}
                    </span>
                  )}
                  {invoice.riceQtyKg !== undefined && (
                    <span className="text-[11px] font-mono-num px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300">
                      {t("Rice:", "चावल:")} {invoice.riceQtyKg.toFixed(3)} kg
                    </span>
                  )}
                  {invoice.targetBudget !== undefined && (
                    <span className="text-[11px] font-mono-num px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                      {t("Fund", "फंड")} ₹{formatInrCurrency(invoice.targetBudget)}{" "}
                      • ₹{formatInrCurrency(invoice.remainingBalance ?? 0)}{" "}
                      {t("left", "शेष")}
                    </span>
                  )}
                </div>
              )}
              {invoice.passedAmountNote && (
                <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-900/50">
                  <span>{t("Payment Note:", "भुगतान नोट:")}</span>
                  <span>{invoice.passedAmountNote}</span>
                </div>
              )}
            </div>

            <div className="sm:text-right">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                {tb("Total Bill", "कुल राशि")}
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-zinc-950 dark:text-zinc-50 font-mono-num">
                ₹{formatInrCurrency(invoice.grandTotal)}
              </div>
              <Link
                href={`/attendance?fromInvoice=${invoice.id}`}
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                <CopyPlus className="w-3.5 h-3.5" />
                {t(
                  "Copy for next month's bill →",
                  "अगले महीने के लिए कॉपी करें →"
                )}
              </Link>
            </div>
          </div>

          {/* Line Items */}
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
            {invoice.lines.map((line) => {
              const masterItem = itemById.get(line.itemId);
              const hindiName =
                masterItem?.hindiName?.trim() ||
                suggestHindiItemName(line.description);
              const title = formatItemTitle(
                { name: line.description, hindiName },
                lang
              );

              return (
                <div
                  key={line.itemId}
                  className="px-5 py-3 flex items-center justify-between gap-3 text-sm"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {line.slNo}. {title.primary}
                    </div>
                    {title.secondary && (
                      <div className="text-xs text-zinc-500 dark:text-zinc-400">
                        {title.secondary}
                      </div>
                    )}
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 font-mono-num mt-0.5">
                      {line.qty > 0
                        ? `${
                            line.unit === "KGS"
                              ? line.qty.toFixed(3)
                              : line.qty
                          } ${line.unit} × ₹${line.rate}`
                        : t("Fixed", "निश्चित")}
                      {line.gstRate > 0 ? ` • GST ${line.gstRate}%` : ""}
                    </div>
                  </div>
                  <div className="font-bold text-zinc-900 dark:text-zinc-100 font-mono-num shrink-0">
                    ₹{line.amount.toFixed(2)}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Receipt Totals & Bank Footer */}
          <div className="p-5 bg-zinc-50 dark:bg-zinc-950/60 border-t border-zinc-200/80 dark:border-zinc-800 space-y-2 text-xs">
            <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <span>{t("Subtotal", "उप-योग")}</span>
              <span className="font-mono-num">
                ₹{invoice.subtotal.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <span>{taxSummaryLabel}</span>
              <span className="font-mono-num">
                ₹{invoice.totalTax.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <span>{t("Round Off", "राउंड ऑफ")}</span>
              <span className="font-mono-num">
                {invoice.roundOff.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-sm font-bold text-zinc-950 dark:text-zinc-50 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <span>{tb("Net Payable", "कुल देय राशि")}</span>
              <span className="font-mono-num">
                ₹{formatInrCurrency(invoice.grandTotal)}
              </span>
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 pt-1">
              {invoice.amountWords}
            </div>
            {(invoice.vendor.bankName || invoice.vendor.bankAccountNo) && (
              <div className="pt-2 border-t border-zinc-200/70 dark:border-zinc-800 text-[11px] text-zinc-500 dark:text-zinc-400">
                {t("Bank:", "बैंक:")} {invoice.vendor.bankName || "—"}
                {invoice.vendor.bankAccountNo && (
                  <>
                    {" "}
                    • {t("A/c", "खाता")}{" "}
                    <span className="font-mono-num">
                      {invoice.vendor.bankAccountNo}
                    </span>
                  </>
                )}
                {invoice.vendor.branchIfsc && (
                  <>
                    {" "}
                    • IFSC{" "}
                    <span className="font-mono-num">
                      {invoice.vendor.branchIfsc}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* A4 English Tax Invoice Container (shown when A4 Sheet selected, ALWAYS printed in standard English) */}
      <div
        className={`overflow-x-auto pb-4 ${
          viewMode === "mobile" ? "hidden print:block" : "block"
        }`}
      >
        <article className="print-sheet bg-white text-black border border-slate-900 mx-auto w-[794px] max-w-none p-7 shadow-sm text-[12px] leading-snug">
          {/* Top Title & Seller Info */}
          <div className="text-center border-b-2 border-black pb-2">
            <div className="text-[16px] font-bold tracking-widest uppercase">
              TAX INVOICE
            </div>
            <div className="text-[18px] font-bold mt-0.5 uppercase">
              {invoice.vendor.name}
            </div>
          </div>

          <div className="grid grid-cols-12 gap-2 py-2.5 border-b border-black">
            <div className="col-span-8 space-y-0.5">
              {invoice.vendor.address && (
                <div className="text-[11px]">{invoice.vendor.address}</div>
              )}
              {invoice.vendor.gstin && (
                <div>
                  <span className="font-semibold">GSTIN/UIN:</span>{" "}
                  {invoice.vendor.gstin}
                </div>
              )}
              <div>
                <span className="font-semibold">State Name:</span>{" "}
                {invoice.vendor.stateName}, Code : {invoice.vendor.stateCode}
              </div>
            </div>
            <div className="col-span-4 text-right space-y-1">
              <div className="flex justify-between gap-4">
                <span className="text-slate-700">Sl. No.-</span>
                <span className="font-bold">{invoice.slNo}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-700">Date</span>
                <span className="font-semibold">{invoice.invoiceDate}</span>
              </div>
            </div>
          </div>

          {/* Buyer */}
          <div className="py-2.5 border-b border-black flex items-start justify-between gap-4">
            <div>
              <div className="text-[11px] uppercase text-slate-700">
                BUYER (BILL TO)
              </div>
              <div className="text-[14px] font-bold uppercase mt-0.5">
                {invoice.buyer.name}
              </div>
              <div className="text-[11px] text-slate-700">
                Block: {invoice.buyer.blockName}, District:{" "}
                {invoice.buyer.district}
              </div>
            </div>
            <div className="text-right text-[11px]">
              <div className="uppercase text-slate-600">Billing Period</div>
              <div className="font-semibold">{invoice.periodLabel}</div>
            </div>
          </div>

          {/* Items Table */}
          <div className="mt-2">
            <div className="text-[11px] font-semibold uppercase mb-1">
              ITEMS
            </div>
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-y border-black bg-slate-100 text-[11px] uppercase">
                  <th className="py-1.5 px-1.5 text-left w-8">SL</th>
                  <th className="py-1.5 px-1.5 text-left">
                    DESCRIPTION OF GOODS
                  </th>
                  <th className="py-1.5 px-1.5 text-left w-20">HSN/SAC</th>
                  <th className="py-1.5 px-1.5 text-right w-14">GST RATE</th>
                  <th className="py-1.5 px-1.5 text-right w-20">QTY</th>
                  <th className="py-1.5 px-1.5 text-right w-14">RATE</th>
                  <th className="py-1.5 px-1.5 text-center w-14">PER</th>
                  <th className="py-1.5 px-1.5 text-right w-24">AMOUNT</th>
                </tr>
              </thead>
              <tbody>
                {invoice.lines.map((line) => (
                  <tr
                    key={line.itemId}
                    className="border-b border-slate-300 text-[12px]"
                  >
                    <td className="py-1 px-1.5">{line.slNo}</td>
                    <td className="py-1 px-1.5 font-medium">
                      {line.description}
                    </td>
                    <td className="py-1 px-1.5">{line.hsnSac}</td>
                    <td className="py-1 px-1.5 text-right">{line.gstRate}%</td>
                    <td className="py-1 px-1.5 text-right tabular-nums">
                      {line.qty > 0
                        ? line.unit === "KGS"
                          ? line.qty.toFixed(3)
                          : line.qty
                        : ""}
                    </td>
                    <td className="py-1 px-1.5 text-right tabular-nums">
                      {line.rate > 0 ? line.rate : ""}
                    </td>
                    <td className="py-1 px-1.5 text-center">{line.unit}</td>
                    <td className="py-1 px-1.5 text-right tabular-nums font-medium">
                      {line.amount.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Tax Breakup */}
          <div className="mt-4">
            <div className="text-[11px] font-semibold uppercase mb-1">
              TAX BREAKUP
            </div>
            <table className="w-full border-collapse text-[11px]">
              <thead>
                <tr className="border-y border-black bg-slate-100">
                  <th className="py-1 px-1.5 text-left">Taxable Value</th>
                  <th className="py-1 px-1.5 text-right">CGST Rate</th>
                  <th className="py-1 px-1.5 text-right">Amount</th>
                  <th className="py-1 px-1.5 text-right">SGST Rate</th>
                  <th className="py-1 px-1.5 text-right">Amount</th>
                  <th className="py-1 px-1.5 text-right">Total Tax</th>
                </tr>
              </thead>
              <tbody>
                {invoice.taxBreakup.map((slab) => (
                  <tr
                    key={slab.gstRate}
                    className="border-b border-slate-300 tabular-nums"
                  >
                    <td className="py-1 px-1.5">
                      {slab.taxableValue.toFixed(2)}
                    </td>
                    <td className="py-1 px-1.5 text-right">
                      {slab.cgstRate.toFixed(2)}%
                    </td>
                    <td className="py-1 px-1.5 text-right">
                      {slab.cgstAmount.toFixed(2)}
                    </td>
                    <td className="py-1 px-1.5 text-right">
                      {slab.sgstRate.toFixed(2)}%
                    </td>
                    <td className="py-1 px-1.5 text-right">
                      {slab.sgstAmount.toFixed(2)}
                    </td>
                    <td className="py-1 px-1.5 text-right">
                      {slab.totalTax.toFixed(2)}
                    </td>
                  </tr>
                ))}
                <tr className="border-b border-black font-bold tabular-nums">
                  <td className="py-1 px-1.5">{invoice.subtotal.toFixed(2)}</td>
                  <td className="py-1 px-1.5 text-right"></td>
                  <td className="py-1 px-1.5 text-right">
                    {invoice.cgstTotal.toFixed(2)}
                  </td>
                  <td className="py-1 px-1.5 text-right"></td>
                  <td className="py-1 px-1.5 text-right">
                    {invoice.sgstTotal.toFixed(2)}
                  </td>
                  <td className="py-1 px-1.5 text-right">
                    {invoice.totalTax.toFixed(2)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Tax Amount in Words */}
          <div className="mt-2.5 border-l-4 border-black pl-2.5 py-0.5 text-[11px]">
            <span className="italic">Tax Amount (in words): </span>
            <span className="font-semibold">{invoice.taxAmountWords}</span>
          </div>

          {/* Totals Box */}
          <div className="mt-3 flex justify-end">
            <div className="w-64 space-y-1 text-[12px] tabular-nums">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{invoice.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>CGST</span>
                <span>{invoice.cgstTotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>SGST</span>
                <span>{invoice.sgstTotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between border-b border-black pb-1">
                <span>Round Off</span>
                <span>{invoice.roundOff.toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-bold text-[14px] pt-0.5">
                <span>Total</span>
                <span>₹{formatInrCurrency(invoice.grandTotal)}</span>
              </div>
            </div>
          </div>

          {/* Grand Total in Words */}
          <div className="mt-3 border-l-4 border-black pl-2.5 py-0.5 text-[11px]">
            <span className="italic">Amount Chargeable (in words): </span>
            <span className="font-semibold">{invoice.amountWords}</span>
          </div>

          {/* Bank Details & Signatory */}
          <div className="mt-5 grid grid-cols-12 gap-4 items-end pt-3 border-t border-slate-300">
            <div className="col-span-7 text-[11px] space-y-0.5">
              {(invoice.vendor.bankAccountHolder ||
                invoice.vendor.bankName ||
                invoice.vendor.bankAccountNo ||
                invoice.vendor.branchIfsc) && (
                <>
                  <div className="font-bold uppercase mb-1">
                    COMPANY&apos;S BANK DETAILS
                  </div>
                  {invoice.vendor.bankAccountHolder && (
                    <div>
                      <span className="text-slate-700">
                        A/c Holder&apos;s Name:{" "}
                      </span>
                      <span className="font-semibold">
                        {invoice.vendor.bankAccountHolder}
                      </span>
                    </div>
                  )}
                  {invoice.vendor.bankName && (
                    <div>
                      <span className="text-slate-700">Bank Name: </span>
                      <span className="font-semibold">
                        {invoice.vendor.bankName}
                      </span>
                    </div>
                  )}
                  {invoice.vendor.bankAccountNo && (
                    <div>
                      <span className="text-slate-700">A/c No.: </span>
                      <span className="font-semibold">
                        {invoice.vendor.bankAccountNo}
                      </span>
                    </div>
                  )}
                  {invoice.vendor.branchIfsc && (
                    <div>
                      <span className="text-slate-700">Branch &amp; IFSC: </span>
                      <span className="font-semibold">
                        {invoice.vendor.branchIfsc}
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="col-span-5 text-right flex flex-col justify-between h-24">
              <div className="text-[11px] text-slate-500">
                School Verification (HM / Secretary)
              </div>
              <div className="font-bold text-[11px] uppercase">
                For {invoice.vendor.name}
              </div>
            </div>
          </div>

          <div className="mt-4 text-center text-[10px] text-slate-600 border-t border-slate-200 pt-2">
            This is a computer generated invoice.
          </div>
        </article>
      </div>

      {/* Previous & Other Bills for This School */}
      {schoolBills.length > 1 && (
        <section className="no-print bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="px-4 sm:px-5 py-3 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-zinc-900 dark:text-zinc-100">
              <History className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>
                {tb(
                  `Previous Bills — ${invoice.buyer.name}`,
                  `इस विद्यालय के पिछले बिल (${schoolBills.length})`
                )}
              </span>
            </div>
            <Link
              href={`/invoices?school=${invoice.buyer.id}`}
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline shrink-0"
            >
              {t("View all →", "सभी देखें →")}
            </Link>
          </div>

          <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
            {schoolBills.slice(0, 6).map((b) => {
              const isCurrent = b.id === invoice.id;
              const bStatus = getInvoiceStatusMeta(b.status, lang);
              return (
                <Link
                  key={b.id}
                  href={`/invoices/${b.id}`}
                  className={`px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3 text-xs transition-colors ${
                    isCurrent
                      ? "bg-emerald-50/70 dark:bg-emerald-950/30"
                      : "hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono-num text-zinc-400">
                      #{b.slNo}
                    </span>
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {formatMonthLocalized(b.yearMonth, b.billingMonth, lang)}
                    </span>
                    {isCurrent && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-600 text-white shrink-0">
                        {t("Viewing", "खुला हुआ")}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-medium ${bStatus.text}`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${bStatus.dot}`}
                      />
                      {bStatus.shortLabel}
                    </span>
                    <span className="font-bold font-mono-num text-zinc-900 dark:text-zinc-100">
                      ₹{formatInrCurrency(b.grandTotal)}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Status & Payment Note Card below Bill */}
      <div className="no-print bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 px-4 py-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-3">
        <button
          type="button"
          onClick={() => setShowMoreActions((v) => !v)}
          className="w-full flex items-center justify-between text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
        >
          <span>
            {tb(
              "Payment Status & PFMS / Cheque Note",
              "बिल स्थिति और भुगतान नोट (PFMS / चेक नंबर)"
            )}
          </span>
          {showMoreActions ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>

        {showMoreActions && (
          <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-3">
            <form
              onSubmit={(e) => void handleSaveNote(e)}
              className="flex flex-col sm:flex-row gap-2"
            >
              <input
                type="text"
                maxLength={200}
                value={noteInput}
                onChange={(e) => {
                  setNoteInput(e.target.value);
                  setNoteSavedNotice(false);
                }}
                placeholder={t(
                  "e.g. PFMS Ref #12345 — ₹28,450 paid",
                  "उदा. PFMS नं. 12345 से ₹28,450 भुगतान हुआ"
                )}
                className="flex-1 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
              <button
                type="submit"
                disabled={savingNote || deleting}
                className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition cursor-pointer disabled:opacity-50 shrink-0"
              >
                <Save className="w-3.5 h-3.5" />
                {savingNote
                  ? t("Saving...", "सेव हो रहा है...")
                  : t("Save Note", "नोट सेव करें")}
              </button>
            </form>
            {noteSavedNotice && (
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {t("Payment note saved.", "भुगतान नोट सेव हो गया।")}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2 text-xs">
                <span className="text-zinc-500 dark:text-zinc-400">
                  {t("Status:", "स्थिति:")}
                </span>
                <select
                  value={invoice.status}
                  disabled={busyStatus || deleting}
                  onChange={(e) =>
                    void handleStatusChange(e.target.value as InvoiceStatus)
                  }
                  aria-label={t("Invoice status", "बिल की स्थिति")}
                  className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2.5 py-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 cursor-pointer disabled:opacity-50"
                >
                  {ALL_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {getInvoiceStatusMeta(st, lang).label}
                    </option>
                  ))}
                </select>
              </div>

              {confirmDelete ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => void handleDelete()}
                    className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white transition cursor-pointer disabled:opacity-50"
                  >
                    {deleting
                      ? t("Deleting...", "हटाया जा रहा है...")
                      : t("Confirm Delete", "पक्का हटाएं")}
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => setConfirmDelete(false)}
                    className="text-xs font-medium px-2.5 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 cursor-pointer"
                  >
                    {t("Cancel", "रद्द करें")}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={busyStatus || deleting}
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 px-3 py-1.5 rounded-xl transition cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {t("Delete Bill", "बिल हटाएं")}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
