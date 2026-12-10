"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Coins,
  Download,
  HelpCircle,
  Plus,
  ReceiptText,
  RefreshCw,
} from "lucide-react";
import { QuickGuideModal } from "@/components/QuickGuideModal";
import { SchoolFormModal } from "@/components/SchoolFormModal";
import { VendorFormModal } from "@/components/VendorFormModal";
import { useLanguage } from "@/context/LanguageContext";
import { useMdm } from "@/context/MdmContext";
import { formatInrCurrency } from "@/lib/billing-engine";
import { formatMonthLocalized, getInvoiceStatusMeta } from "@/lib/i18n";
import { downloadInvoicePdf } from "@/lib/pdf-generator";

export default function DashboardPage() {
  const { lang, t, tb } = useLanguage();
  const {
    invoices,
    invoicesLoading,
    invoicesError,
    refreshInvoices,
    schools,
    schoolsLoading,
    schoolsError,
    refreshSchools,
    createSchool,
    vendors,
    vendorsLoading,
    vendorsError,
    refreshVendors,
    createVendor,
    monthlyAttendance,
    attendanceError,
    refreshAttendance,
  } = useMdm();

  const [schoolModalOpen, setSchoolModalOpen] = useState(false);
  const [vendorModalOpen, setVendorModalOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const nonCancelledInvoices = useMemo(
    () => invoices.filter((i) => i.status !== "CANCELLED"),
    [invoices]
  );

  const totalBilled = useMemo(
    () => nonCancelledInvoices.reduce((sum, inv) => sum + inv.grandTotal, 0),
    [nonCancelledInvoices]
  );

  const totalPaid = useMemo(
    () =>
      nonCancelledInvoices
        .filter((i) => i.status === "PAID")
        .reduce((sum, inv) => sum + inv.grandTotal, 0),
    [nonCancelledInvoices]
  );

  const totalPending = Math.max(0, totalBilled - totalPaid);
  const paidPct =
    totalBilled > 0 ? Math.min(100, Math.round((totalPaid / totalBilled) * 100)) : 0;

  const activeMeals = useMemo(
    () =>
      monthlyAttendance.reduce(
        (sum, entry) => sum + entry.students1To5 + entry.students6To8,
        0
      ),
    [monthlyAttendance]
  );

  const syncError =
    schoolsError || vendorsError || invoicesError || attendanceError;

  const isLoadingInitial = schoolsLoading || vendorsLoading || invoicesLoading;
  const needsOnboarding =
    !isLoadingInitial &&
    (schools.length === 0 || vendors.length === 0 || invoices.length === 0);
  const readyToBill = schools.length > 0 && vendors.length > 0;

  return (
    <div className="space-y-6">
      {syncError && (
        <div className="rounded-2xl border border-amber-300/80 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div className="space-y-0.5">
              <div className="font-semibold">
                {tb("Connection warning", "कनेक्शन चेतावनी")}
              </div>
              <p className="text-amber-800 dark:text-amber-300">{syncError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              void refreshSchools();
              void refreshVendors();
              void refreshInvoices();
              void refreshAttendance();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-100 hover:bg-amber-200 dark:hover:bg-amber-800/70 transition self-start sm:self-center shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {t("Retry", "पुनः प्रयास करें")}
          </button>
        </div>
      )}

      {/* Hero Summary Card */}
      <section className="relative overflow-hidden bg-gradient-to-br from-white via-white to-emerald-50/80 dark:from-zinc-900 dark:via-zinc-900 dark:to-emerald-950/25 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              {tb("Total Billed So Far", "अब तक का कुल बिल")}
            </div>
            <div className="text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50 mt-1 font-mono-num">
              ₹{formatInrCurrency(totalBilled)}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/80 dark:bg-zinc-950/60 text-zinc-700 dark:text-zinc-300 hover:border-emerald-300 hover:text-emerald-700 dark:hover:text-emerald-400 transition shrink-0 cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{t("How it works", "कैसे चलाएं?")}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-zinc-600 dark:text-zinc-400 mt-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            {t("Paid:", "भुगतान हुआ:")}{" "}
            <strong className="text-zinc-900 dark:text-zinc-100 font-mono-num">
              ₹{formatInrCurrency(totalPaid)}
            </strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-sky-500" />
            {t("Pending:", "बाकी:")}{" "}
            <strong className="text-zinc-900 dark:text-zinc-100 font-mono-num">
              ₹{formatInrCurrency(totalPending)}
            </strong>
          </span>
          <span>•</span>
          <span>
            {t(
              `${invoices.length} bills`,
              `${invoices.length} बिल`
            )}
          </span>
          {activeMeals > 0 && (
            <>
              <span>•</span>
              <span>
                {activeMeals.toLocaleString("en-IN")}{" "}
                {t("student meals", "भोजन संख्या")}
              </span>
            </>
          )}
        </div>

        {totalBilled > 0 && (
          <div className="mt-3 space-y-1">
            <div className="h-1.5 w-full rounded-full bg-zinc-200/80 dark:bg-zinc-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${paidPct}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
              <span>
                {t(`${paidPct}% received`, `${paidPct}% भुगतान प्राप्त`)}
              </span>
              {totalPending > 0 && (
                <span>
                  {t(
                    `₹${formatInrCurrency(totalPending)} awaiting payment`,
                    `₹${formatInrCurrency(totalPending)} भुगतान बाकी`
                  )}
                </span>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5 mt-5">
          <Link
            href="/attendance"
            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-sm font-semibold px-4 py-2.5 rounded-xl shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            {t("New Monthly Bill", "नया मासिक बिल बनाएं")}
          </Link>
          <Link
            href="/invoices"
            className="inline-flex items-center gap-1.5 bg-white dark:bg-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-100 text-sm font-semibold px-3.5 py-2.5 rounded-xl transition"
          >
            <ReceiptText className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            {t("Previous Bills", "पिछले सभी बिल")}
            {invoices.length > 0 && (
              <span className="ml-0.5 text-xs font-mono-num px-1.5 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300">
                {invoices.length}
              </span>
            )}
          </Link>
          <Link
            href="/attendance?mode=budget"
            className="inline-flex items-center gap-1.5 bg-emerald-50/80 dark:bg-emerald-950/40 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/50 border border-emerald-200/80 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 text-sm font-medium px-3.5 py-2.5 rounded-xl transition"
          >
            <Coins className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            {t("Match Fund (₹0)", "फंड के अनुसार (₹0)")}
          </Link>
        </div>
      </section>

      {/* Guided 3-Step First-Time Setup Checklist */}
      {needsOnboarding && (
        <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/60 p-5 space-y-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div>
            <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
              {tb("Quick Start — 3 Simple Steps", "शुरुआत करें — 3 आसान चरण")}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {t(
                "Complete these once, then create monthly PDF bills in seconds.",
                "इन्हें एक बार सेट करें, फिर हर महीने सेकंडों में PDF बिल बनाएं।"
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Step 1: School */}
            <div
              className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 ${
                schools.length > 0
                  ? "border-emerald-200/70 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20"
                  : "border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/40"
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-zinc-900 dark:text-zinc-100">
                    {t("1. Add Your School", "1. विद्यालय जोड़ें")}
                  </span>
                  {schools.length > 0 && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  )}
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {schools.length > 0
                    ? t(
                        `${schools.length} school${
                          schools.length === 1 ? "" : "s"
                        } ready`,
                        `${schools.length} विद्यालय तैयार`
                      )
                    : t(
                        "Enter school name and student count.",
                        "विद्यालय का नाम और बच्चों की संख्या डालें।"
                      )}
                </p>
              </div>
              {schools.length === 0 && (
                <button
                  type="button"
                  onClick={() => setSchoolModalOpen(true)}
                  className="inline-flex items-center justify-center gap-1 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 rounded-lg transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t("Add School", "विद्यालय जोड़ें")}
                </button>
              )}
            </div>

            {/* Step 2: Supplier */}
            <div
              className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 ${
                vendors.length > 0
                  ? "border-emerald-200/70 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20"
                  : "border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/40"
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-zinc-900 dark:text-zinc-100">
                    {t("2. Add Ration Shop", "2. राशन दुकान जोड़ें")}
                  </span>
                  {vendors.length > 0 && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  )}
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {vendors.length > 0
                    ? t(
                        `${vendors.length} supplier${
                          vendors.length === 1 ? "" : "s"
                        } ready`,
                        `${vendors.length} दुकान तैयार`
                      )
                    : t(
                        "Kirana store name for the invoice header.",
                        "बिल के ऊपर छपने के लिए किराना दुकान का नाम।"
                      )}
                </p>
              </div>
              {vendors.length === 0 && (
                <button
                  type="button"
                  onClick={() => setVendorModalOpen(true)}
                  className="inline-flex items-center justify-center gap-1 text-xs font-semibold bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-zinc-950 px-3 py-2 rounded-lg transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t("Add Supplier", "दुकान जोड़ें")}
                </button>
              )}
            </div>

            {/* Step 3: Create Bill */}
            <div
              className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 ${
                invoices.length > 0
                  ? "border-emerald-200/70 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20"
                  : "border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/40"
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-zinc-900 dark:text-zinc-100">
                    {t("3. Create First Bill", "3. पहला बिल बनाएं")}
                  </span>
                  {invoices.length > 0 && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  )}
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {readyToBill
                    ? t(
                        "Everything is set! Generate your A4 PDF.",
                        "सब तैयार है! अभी अपना A4 PDF बिल बनाएं।"
                      )
                    : t(
                        "Finish steps 1 & 2 to unlock billing.",
                        "बिल शुरू करने के लिए ऊपर के 2 चरण पूरे करें।"
                      )}
                </p>
              </div>
              {invoices.length === 0 && (
                <Link
                  href="/attendance"
                  className={`inline-flex items-center justify-center gap-1 text-xs font-semibold px-3 py-2 rounded-lg transition ${
                    readyToBill
                      ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                      : "bg-zinc-200 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 pointer-events-none"
                  }`}
                >
                  {t("Create Bill", "बिल बनाएं")}
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Schools Billing Ledger */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {tb("Schools", "विद्यालय")} ({schools.length})
          </h2>
          <Link
            href="/menu-norms"
            className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
          >
            {t("Manage in Setup →", "सेटिंग्स में बदलें →")}
          </Link>
        </div>

        <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
          {schoolsLoading && schools.length === 0 ? (
            <div className="px-5 py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
              {t("Loading schools...", "विद्यालय लोड हो रहे हैं...")}
            </div>
          ) : schools.length === 0 ? (
            <div className="px-5 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                {t(
                  "No schools added yet.",
                  "अभी तक कोई विद्यालय नहीं जोड़ा गया है।"
                )}
              </div>
              <button
                type="button"
                onClick={() => setSchoolModalOpen(true)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 px-3 py-1.5 rounded-lg transition self-start sm:self-center shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {t("Add School", "विद्यालय जोड़ें")}
              </button>
            </div>
          ) : (
            schools.map((school) => {
              const schoolBills = invoices.filter(
                (i) => i.buyer.id === school.id
              );
              const latestInv = schoolBills[0];
              const statusInfo = latestInv
                ? getInvoiceStatusMeta(latestInv.status, lang)
                : undefined;

              return (
                <div
                  key={school.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {school.name}
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {school.blockName} •{" "}
                      {school.enrolled1To5 + school.enrolled6To8}{" "}
                      {t("students", "बच्चे")} (1–5: {school.enrolled1To5}, 6–8:{" "}
                      {school.enrolled6To8})
                    </div>
                  </div>

                  {latestInv ? (
                    <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 shrink-0">
                      <Link
                        href={`/invoices/${latestInv.id}`}
                        className="sm:text-right group"
                      >
                        <div className="text-sm font-bold text-zinc-950 dark:text-zinc-50 font-mono-num group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                          ₹{formatInrCurrency(latestInv.grandTotal)}
                        </div>
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-medium mt-0.5">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${statusInfo?.dot}`}
                          />
                          <span className={statusInfo?.text}>
                            {formatMonthLocalized(
                              latestInv.yearMonth,
                              latestInv.billingMonth,
                              lang,
                              true
                            )}{" "}
                            • {statusInfo?.shortLabel}
                          </span>
                        </div>
                      </Link>

                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/invoices?school=${school.id}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 px-2.5 py-1.5 rounded-lg transition"
                        >
                          {t(
                            `All (${schoolBills.length})`,
                            `सभी (${schoolBills.length})`
                          )}
                        </Link>
                        <Link
                          href={`/attendance?school=${school.id}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 px-2.5 py-1.5 rounded-lg transition"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          {t("Bill", "बिल")}
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <Link
                      href={`/attendance?school=${school.id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 px-3 py-1.5 rounded-lg transition self-start sm:self-center shrink-0"
                    >
                      {t("Bill now", "अभी बिल बनाएं")}
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Recent & Previous Bills */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {tb("Recent & Previous Bills", "हाल के और पिछले बिल")}
          </h2>
          <Link
            href="/invoices"
            className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
          >
            {t(
              `View all (${invoices.length}) →`,
              `सभी बिल देखें (${invoices.length}) →`
            )}
          </Link>
        </div>

        <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
          {invoicesLoading && invoices.length === 0 ? (
            <div className="px-5 py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
              {t("Loading bills...", "बिल लोड हो रहे हैं...")}
            </div>
          ) : invoices.length === 0 ? (
            <div className="px-5 py-8 text-center space-y-2.5">
              <ReceiptText className="w-8 h-8 mx-auto text-zinc-300 dark:text-zinc-700" />
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                {t("No bills created yet.", "अभी तक कोई बिल नहीं बना है।")}
              </div>
              {readyToBill && (
                <Link
                  href="/attendance"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  {t("Create your first bill →", "अपना पहला बिल बनाएं →")}
                </Link>
              )}
            </div>
          ) : (
            invoices.slice(0, 5).map((inv) => {
              const statusInfo = getInvoiceStatusMeta(inv.status, lang);
              return (
                <div
                  key={inv.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                >
                  <Link
                    href={`/invoices/${inv.id}`}
                    className="min-w-0 flex-1"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {inv.buyer.name}
                      </span>
                      <span className="text-[11px] text-zinc-400 dark:text-zinc-500 font-mono-num shrink-0">
                        #{inv.slNo}
                      </span>
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                      {formatMonthLocalized(
                        inv.yearMonth,
                        inv.billingMonth,
                        lang
                      )}{" "}
                      • {inv.vendor.name}
                    </div>
                  </Link>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => downloadInvoicePdf(inv)}
                      title={t("Download A4 PDF", "PDF डाउनलोड करें")}
                      aria-label={t(
                        `Download PDF for ${inv.buyer.name}`,
                        `${inv.buyer.name} का PDF डाउनलोड करें`
                      )}
                      className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-300 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 dark:hover:bg-emerald-950/60 dark:hover:text-emerald-400 transition cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>

                    <Link href={`/invoices/${inv.id}`} className="text-right">
                      <div className="text-sm font-bold text-zinc-950 dark:text-zinc-50 font-mono-num">
                        ₹{formatInrCurrency(inv.grandTotal)}
                      </div>
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-medium mt-0.5">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${statusInfo.dot}`}
                        />
                        <span className={statusInfo.text}>
                          {statusInfo.shortLabel}
                        </span>
                      </div>
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      <SchoolFormModal
        open={schoolModalOpen}
        initialSchool={null}
        onClose={() => setSchoolModalOpen(false)}
        onSubmit={async (values) => {
          await createSchool(values);
        }}
      />

      <VendorFormModal
        open={vendorModalOpen}
        initialVendor={null}
        onClose={() => setVendorModalOpen(false)}
        onSubmit={async (values) => {
          await createVendor(values);
        }}
      />

      <QuickGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
