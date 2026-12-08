"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, RotateCcw } from "lucide-react";
import { useMdm } from "@/context/MdmContext";
import type { NormWeekday } from "@/types/mdm";

const DAY_ORDER: { key: NormWeekday; label: string; hindi: string }[] = [
  { key: "MON", label: "Monday", hindi: "सोमवार" },
  { key: "TUE", label: "Tuesday", hindi: "मंगलवार" },
  { key: "WED", label: "Wednesday", hindi: "बुधवार" },
  { key: "THU", label: "Thursday", hindi: "गुरूवार" },
  { key: "FRI", label: "Friday", hindi: "शुक्रवार" },
  { key: "SAT", label: "Saturday", hindi: "शनिवार" },
  { key: "ALL", label: "Daily Staples", hindi: "दैनिक" },
];

export default function MenuNormsPage() {
  const {
    items,
    norms,
    schools,
    vendors,
    updateNormRule,
    updateItemRate,
    resetDefaults,
  } = useMdm();

  const [tab, setTab] = useState<"menu" | "rates" | "masters">("menu");
  const itemMap = new Map(items.map((item) => [item.id, item]));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
            Menu &amp; Setup
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Govt. grammage norms, item rates, and vendor/school masters.
          </p>
        </div>

        <button
          type="button"
          onClick={resetDefaults}
          className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Defaults
        </button>
      </div>

      {/* Unified Setup Segmented Tabs */}
      <div className="inline-flex bg-zinc-200/70 dark:bg-zinc-900 p-1 rounded-xl border border-zinc-200/60 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => setTab("menu")}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
            tab === "menu"
              ? "bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-xs"
              : "text-zinc-600 dark:text-zinc-400"
          }`}
        >
          Govt. Menu
        </button>
        <button
          type="button"
          onClick={() => setTab("rates")}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
            tab === "rates"
              ? "bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-xs"
              : "text-zinc-600 dark:text-zinc-400"
          }`}
        >
          Item Rates (11)
        </button>
        <button
          type="button"
          onClick={() => setTab("masters")}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
            tab === "masters"
              ? "bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-xs"
              : "text-zinc-600 dark:text-zinc-400"
          }`}
        >
          Schools &amp; Vendors
        </button>
      </div>

      {/* Tab 1: Govt Menu Register */}
      {tab === "menu" && (
        <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {DAY_ORDER.map((day) => {
              const rules = norms.filter((r) => r.weekday === day.key);
              return (
                <div key={day.key} className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                      {day.label}{" "}
                      <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400">
                        • {day.hindi}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {rules.map((rule) => {
                      const item = itemMap.get(rule.itemId);
                      const suffix = rule.unit === "G" ? "g" : "pc";
                      return (
                        <div
                          key={rule.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200/70 dark:border-zinc-800 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                              {item?.name ?? rule.itemId}
                            </div>
                            <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                              {item?.hindiName}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0 font-mono-num">
                            <label className="flex items-center gap-1 text-zinc-600 dark:text-zinc-400">
                              <span>1–5:</span>
                              <input
                                type="number"
                                inputMode="decimal"
                                step="0.5"
                                min={0}
                                value={rule.gramsOrQty1To5}
                                onChange={(e) =>
                                  updateNormRule(
                                    rule.id,
                                    Number(e.target.value) || 0,
                                    rule.gramsOrQty6To8
                                  )
                                }
                                className="w-11 text-center rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-1 py-0.5 font-semibold text-zinc-900 dark:text-zinc-100"
                              />
                              <span>{suffix}</span>
                            </label>
                            <label className="flex items-center gap-1 text-zinc-600 dark:text-zinc-400">
                              <span>6–8:</span>
                              <input
                                type="number"
                                inputMode="decimal"
                                step="0.5"
                                min={0}
                                value={rule.gramsOrQty6To8}
                                onChange={(e) =>
                                  updateNormRule(
                                    rule.id,
                                    rule.gramsOrQty1To5,
                                    Number(e.target.value) || 0
                                  )
                                }
                                className="w-11 text-center rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-1 py-0.5 font-semibold text-zinc-900 dark:text-zinc-100"
                              />
                              <span>{suffix}</span>
                            </label>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Tab 2: Standard 11 Items & Rates */}
      {tab === "rates" && (
        <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-zinc-50 dark:bg-zinc-900/60 text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-800">
                <tr>
                  <th className="py-2.5 pl-4 pr-2 font-semibold">Item</th>
                  <th className="py-2.5 px-2 font-semibold">HSN</th>
                  <th className="py-2.5 px-2 font-semibold text-right">GST</th>
                  <th className="py-2.5 pl-2 pr-4 font-semibold text-right">
                    Rate (₹)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 pl-4 pr-2">
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                        {item.slNo}. {item.name}
                      </div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {item.hindiName}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 font-mono-num text-xs text-zinc-500 dark:text-zinc-400">
                      {item.hsnSac}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono-num text-zinc-600 dark:text-zinc-300">
                      {item.gstRate}%
                    </td>
                    <td className="py-2.5 pl-2 pr-4 text-right">
                      <div className="inline-flex items-center gap-1 font-mono-num">
                        <span className="text-zinc-400">₹</span>
                        <input
                          type="number"
                          inputMode="decimal"
                          min={0}
                          value={item.defaultRate}
                          onChange={(e) =>
                            updateItemRate(item.id, Number(e.target.value) || 0)
                          }
                          className="w-16 text-right rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2 py-1 text-xs font-semibold text-zinc-900 dark:text-zinc-100"
                        />
                        <span className="text-[11px] text-zinc-400">
                          /{item.unit}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 3: Schools & Vendors */}
      {tab === "masters" && (
        <div className="space-y-4">
          <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="px-4 py-3 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Schools &amp; KMS Buyers ({schools.length})
              </h2>
              <Link
                href="/masters"
                className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                Full view →
              </Link>
            </div>
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
              {schools.map((school) => (
                <div
                  key={school.id}
                  className="px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {school.name}
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">
                      {school.blockName} • 1–5: {school.enrolled1To5} | 6–8:{" "}
                      {school.enrolled6To8}
                    </div>
                  </div>
                  <Link
                    href={`/attendance?school=${school.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline shrink-0"
                  >
                    Bill
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="px-4 py-3 border-b border-zinc-100 dark:border-zinc-800">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Suppliers / Vendors ({vendors.length})
              </h2>
            </div>
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
              {vendors.map((vendor) => (
                <div key={vendor.id} className="px-4 py-3 space-y-1">
                  <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {vendor.name}
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    GSTIN: <span className="font-mono-num">{vendor.gstin}</span> •{" "}
                    {vendor.bankName} ({vendor.branchIfsc})
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
