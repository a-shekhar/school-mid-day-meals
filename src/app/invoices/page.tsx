"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Download, Plus, ReceiptText, Search } from "lucide-react";
import { useMdm } from "@/context/MdmContext";
import { formatInrCurrency } from "@/lib/billing-engine";
import { downloadInvoicePdf } from "@/lib/pdf-generator";
import type { BillingCycle, InvoiceStatus } from "@/types/mdm";

const STATUS_FILTERS: ("ALL" | InvoiceStatus)[] = [
  "ALL",
  "ISSUED",
  "PAID",
  "DRAFT",
];
const CYCLE_FILTERS: ("ALL" | BillingCycle)[] = ["MONTHLY", "WEEKLY", "ALL"];

const STATUS_DOT: Record<
  InvoiceStatus,
  { dot: string; text: string; label: string }
> = {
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

export default function InvoicesPage() {
  const { invoices, updateInvoiceStatus } = useMdm();
  const [statusFilter, setStatusFilter] = useState<"ALL" | InvoiceStatus>(
    "ALL"
  );
  const [cycleFilter, setCycleFilter] = useState<"ALL" | BillingCycle>(
    "MONTHLY"
  );
  const [query, setQuery] = useState("");

  const filtered = invoices.filter((inv) => {
    const matchesStatus =
      statusFilter === "ALL" || inv.status === statusFilter;
    const matchesCycle =
      cycleFilter === "ALL" || inv.billingCycle === cycleFilter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      inv.buyer.name.toLowerCase().includes(q) ||
      inv.vendor.name.toLowerCase().includes(q) ||
      String(inv.slNo).includes(q);
    return matchesStatus && matchesCycle && matchesQuery;
  });

  const filteredTotal = filtered.reduce((s, inv) => s + inv.grandTotal, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
            Bills &amp; Invoices
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {filtered.length} bills • Total{" "}
            <span className="font-semibold text-zinc-800 dark:text-zinc-200 font-mono-num">
              ₹{formatInrCurrency(filteredTotal)}
            </span>
          </p>
        </div>

        <Link
          href="/attendance"
          className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold px-3.5 py-2 rounded-xl transition"
        >
          <Plus className="w-4 h-4" />
          New Bill
        </Link>
      </div>

      {/* Search + Filters */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search school, vendor, or Sl. No..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex bg-zinc-200/70 dark:bg-zinc-900 p-1 rounded-xl border border-zinc-200/60 dark:border-zinc-800">
            {CYCLE_FILTERS.map((cycle) => (
              <button
                key={cycle}
                type="button"
                onClick={() => setCycleFilter(cycle)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  cycleFilter === cycle
                    ? "bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-xs"
                    : "text-zinc-600 dark:text-zinc-400"
                }`}
              >
                {cycle === "MONTHLY"
                  ? "Monthly"
                  : cycle === "WEEKLY"
                  ? "Weekly"
                  : "All"}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            {STATUS_FILTERS.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition shrink-0 cursor-pointer ${
                  statusFilter === status
                    ? "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950"
                    : "bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                }`}
              >
                {status === "ALL"
                  ? "All"
                  : status.charAt(0) + status.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Clean Ledger List */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        {filtered.length > 0 ? (
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
            {filtered.map((inv) => {
              const statusInfo = STATUS_DOT[inv.status];
              return (
                <div
                  key={inv.id}
                  className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                >
                  <Link href={`/invoices/${inv.id}`} className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {inv.buyer.name}
                      </span>
                      <span className="text-[11px] text-zinc-400 dark:text-zinc-500 font-mono-num shrink-0">
                        #{inv.slNo}
                      </span>
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                      {inv.periodLabel} • {inv.vendor.name}
                    </div>
                  </Link>

                  <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
                    {inv.status !== "PAID" && (
                      <button
                        type="button"
                        onClick={() => updateInvoiceStatus(inv.id, "PAID")}
                        title="Mark bill as Paid"
                        className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-emerald-950/60 dark:hover:text-emerald-400 transition cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        Paid
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => downloadInvoicePdf(inv)}
                      title="Download A4 PDF"
                      aria-label={`Download PDF for ${inv.buyer.name}`}
                      className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 dark:hover:bg-emerald-950/60 dark:hover:text-emerald-400 transition cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                    </button>

                    <Link href={`/invoices/${inv.id}`} className="text-right">
                      <div className="text-sm sm:text-base font-bold text-zinc-950 dark:text-zinc-50 font-mono-num">
                        ₹{formatInrCurrency(inv.grandTotal)}
                      </div>
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-medium">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${statusInfo.dot}`}
                        />
                        <span className={statusInfo.text}>
                          {statusInfo.label}
                        </span>
                      </div>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
            <ReceiptText className="w-8 h-8 mx-auto text-zinc-300 dark:text-zinc-700 mb-2" />
            No bills match this filter.
          </div>
        )}
      </section>
    </div>
  );
}
