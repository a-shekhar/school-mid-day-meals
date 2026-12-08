import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { MOCK_SCHOOLS, MOCK_VENDORS } from "@/data/mock-data";

export default function MastersPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
            Vendors &amp; Schools Master
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Suppliers and school buyers configured for Beldour &amp; Chautham
            blocks.
          </p>
        </div>

        <Link
          href="/menu-norms"
          className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Menu &amp; Setup
        </Link>
      </div>

      {/* Vendors Section */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Suppliers / Kirana Vendors ({MOCK_VENDORS.length})
          </h2>
        </div>

        <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
          {MOCK_VENDORS.map((vendor) => (
            <div key={vendor.id} className="p-5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-semibold text-sm text-zinc-950 dark:text-zinc-50">
                  {vendor.name}
                </h3>
                <span className="text-[11px] font-mono-num text-zinc-500 dark:text-zinc-400">
                  {vendor.invoicePrefix}
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {vendor.address}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 text-xs text-zinc-600 dark:text-zinc-300">
                <div>
                  <span className="text-zinc-400">GSTIN: </span>
                  <span className="font-mono-num font-medium">
                    {vendor.gstin}
                  </span>{" "}
                  ({vendor.stateName} {vendor.stateCode})
                </div>
                <div>
                  <span className="text-zinc-400">Bank: </span>
                  {vendor.bankName} •{" "}
                  <span className="font-mono-num">{vendor.bankAccountNo}</span>{" "}
                  ({vendor.branchIfsc})
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Schools Section */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Schools &amp; KMS Units ({MOCK_SCHOOLS.length})
          </h2>
        </div>

        <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
          {MOCK_SCHOOLS.map((school) => (
            <div
              key={school.id}
              className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-sm text-zinc-950 dark:text-zinc-50">
                    {school.name}
                  </h3>
                  <span className="text-[11px] text-zinc-400 font-mono-num">
                    UDISE {school.udiseCode}
                  </span>
                </div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">
                  {school.blockName}, {school.district} • Class 1–5:{" "}
                  {school.enrolled1To5} | Class 6–8: {school.enrolled6To8}
                </div>
                <div className="text-[11px] text-zinc-400 dark:text-zinc-500">
                  HM: {school.headmasterName}
                </div>
              </div>

              <Link
                href={`/attendance?school=${school.id}`}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 px-3 py-2 rounded-xl transition self-start sm:self-center shrink-0"
              >
                Create Bill
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
