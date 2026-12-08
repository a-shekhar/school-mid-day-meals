"use client";

import Link from "next/link";
import { ArrowUpRight, Plus, RotateCcw } from "lucide-react";
import { useMdm } from "@/context/MdmContext";
import { formatInrCurrency } from "@/lib/billing-engine";

const STATUS_DOT: Record<string, { dot: string; text: string; label: string }> = {
  PAID: {
    dot: "bg-emerald-500",
    text: "text-emerald-700 dark:text-emerald-400",
    label: "Paid",
  },
  ISSUED: {
    dot: "bg-sky-500",
    text: "text-sky-700 dark:text-sky-400",
    label: "Issued",
  },
  DRAFT: {
    dot: "bg-amber-500",
    text: "text-amber-700 dark:text-amber-400",
    label: "Draft",
  },
  CANCELLED: {
    dot: "bg-rose-500",
    text: "text-rose-700 dark:text-rose-400",
    label: "Cancelled",
  },
};

export default function DashboardPage() {
  const { invoices, schools, attendanceLogs, resetDefaults } = useMdm();

  const totalBilled = invoices.reduce((sum, inv) => sum + inv.grandTotal, 0);
  const totalPaid = invoices
    .filter((i) => i.status === "PAID")
    .reduce((sum, inv) => sum + inv.grandTotal, 0);
  const activeMeals = attendanceLogs.reduce(
    (sum, l) => sum + (l.isHoliday ? 0 : l.students1To5 + l.students6To8),
    0
  );

  return (
    <div className="space-y-6">
      {/* Main Balance / Billing Summary Sheet */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 p-5 sm:p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5">
          <div>
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              September 2026 • Total Billed
            </div>
            <div className="text-3xl sm:text-4xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50 mt-1 font-mono-num">
              ₹{formatInrCurrency(totalBilled)}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400 mt-2">
              <span>
                Settled:{" "}
                <strong className="text-zinc-800 dark:text-zinc-200 font-mono-num">
                  ₹{formatInrCurrency(totalPaid)}
                </strong>
              </span>
              <span>•</span>
              <span>{invoices.length} invoices</span>
              <span>•</span>
              <span>{activeMeals.toLocaleString("en-IN")} meals logged</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/attendance"
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-sm font-semibold px-4 py-2.5 rounded-xl shadow-xs transition"
            >
              <Plus className="w-4 h-4" />
              New Monthly Bill
            </Link>
            <Link
              href="/attendance?cycle=WEEKLY"
              className="inline-flex items-center gap-1.5 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-sm font-medium px-3.5 py-2.5 rounded-xl transition"
            >
              Weekly
            </Link>
          </div>
        </div>
      </section>

      {/* Schools Billing Ledger */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Schools &amp; KMS Units
          </h2>
          <Link
            href="/masters"
            className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
          >
            Manage →
          </Link>
        </div>

        <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
          {schools.map((school) => {
            const latestInv = invoices.find((i) => i.buyer.id === school.id);
            const statusInfo = latestInv
              ? STATUS_DOT[latestInv.status]
              : undefined;

            return (
              <div
                key={school.id}
                className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                    {school.name}
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {school.blockName} • {school.enrolled1To5 + school.enrolled6To8}{" "}
                    students
                  </div>
                </div>

                {latestInv ? (
                  <Link
                    href={`/invoices/${latestInv.id}`}
                    className="text-right group shrink-0"
                  >
                    <div className="text-sm font-bold text-zinc-950 dark:text-zinc-50 font-mono-num group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                      ₹{formatInrCurrency(latestInv.grandTotal)}
                    </div>
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-medium mt-0.5">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${statusInfo?.dot}`}
                      />
                      <span className={statusInfo?.text}>
                        {latestInv.billingCycle === "MONTHLY"
                          ? "Monthly"
                          : "Weekly"}{" "}
                        • {statusInfo?.label}
                      </span>
                    </div>
                  </Link>
                ) : (
                  <Link
                    href={`/attendance?school=${school.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 px-3 py-1.5 rounded-lg transition shrink-0"
                  >
                    Bill now
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent Bills */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Recent Bills
          </h2>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={resetDefaults}
              className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
            <Link
              href="/invoices"
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              All bills →
            </Link>
          </div>
        </div>

        <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
          {invoices.slice(0, 4).map((inv) => {
            const statusInfo = STATUS_DOT[inv.status];
            return (
              <Link
                key={inv.id}
                href={`/invoices/${inv.id}`}
                className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                    {inv.buyer.name}
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                    #{inv.slNo} • {inv.periodLabel} • {inv.vendor.name}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-sm font-bold text-zinc-950 dark:text-zinc-50 font-mono-num">
                    ₹{formatInrCurrency(inv.grandTotal)}
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-medium mt-0.5">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${statusInfo?.dot}`}
                    />
                    <span className={statusInfo?.text}>
                      {statusInfo?.label}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
