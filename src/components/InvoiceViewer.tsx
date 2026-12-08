"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  FileSpreadsheet,
  Smartphone,
} from "lucide-react";
import { useMdm } from "@/context/MdmContext";
import { formatInrCurrency } from "@/lib/billing-engine";
import { PrintInvoiceButton } from "@/components/PrintInvoiceButton";

export function InvoiceViewer({ id }: { id: string }) {
  const { invoices, updateInvoiceStatus } = useMdm();
  const [viewMode, setViewMode] = useState<"mobile" | "a4">("mobile");

  const invoice = invoices.find((inv) => inv.id === id);

  if (!invoice) {
    return (
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-8 text-center space-y-3">
        <div className="text-base font-bold text-zinc-900 dark:text-zinc-100">
          Bill Not Found
        </div>
        <Link
          href="/invoices"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Bills
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Clean Action Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2.5 bg-white dark:bg-zinc-900 p-3 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <Link
          href="/invoices"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white px-1"
        >
          <ArrowLeft className="w-4 h-4" />
          Bills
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
            Receipt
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
            A4 Sheet
          </button>
        </div>

        <div className="flex items-center gap-2">
          {invoice.status !== "PAID" && (
            <button
              type="button"
              onClick={() => updateInvoiceStatus(invoice.id, "PAID")}
              className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-emerald-950/60 dark:hover:text-emerald-400 transition cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Mark Paid
            </button>
          )}
          <PrintInvoiceButton invoice={invoice} />
        </div>
      </div>

      {/* Crisp Fintech Receipt View (Default on screen, zero horizontal scroll) */}
      {viewMode === "mobile" && (
        <div className="no-print bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          {/* Receipt Header */}
          <div className="p-5 border-b border-zinc-100 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Tax Invoice #{invoice.slNo} • {invoice.periodLabel}
              </div>
              <h1 className="text-xl font-bold text-zinc-950 dark:text-zinc-50 mt-0.5">
                {invoice.buyer.name}
              </h1>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                From {invoice.vendor.name} ({invoice.vendor.gstin})
              </div>
            </div>

            <div className="sm:text-right">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">
                Grand Total ({invoice.status})
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-zinc-950 dark:text-zinc-50 font-mono-num">
                ₹{formatInrCurrency(invoice.grandTotal)}
              </div>
            </div>
          </div>

          {/* Line Items */}
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
            {invoice.lines.map((line) => (
              <div
                key={line.itemId}
                className="px-5 py-2.5 flex items-center justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <div className="font-medium text-zinc-900 dark:text-zinc-100">
                    {line.slNo}. {line.description}
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 font-mono-num">
                    {line.qty > 0
                      ? `${
                          line.unit === "KGS" ? line.qty.toFixed(3) : line.qty
                        } ${line.unit} × ₹${line.rate}`
                      : "Fixed"}
                    {line.gstRate > 0 ? ` • GST ${line.gstRate}%` : ""}
                  </div>
                </div>
                <div className="font-semibold text-zinc-900 dark:text-zinc-100 font-mono-num shrink-0">
                  ₹{line.amount.toFixed(2)}
                </div>
              </div>
            ))}
          </div>

          {/* Receipt Totals & Bank Footer */}
          <div className="p-5 bg-zinc-50 dark:bg-zinc-950/60 border-t border-zinc-200/80 dark:border-zinc-800 space-y-2 text-xs">
            <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <span>Subtotal</span>
              <span className="font-mono-num">
                ₹{invoice.subtotal.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <span>CGST + SGST (2.5% + 2.5%)</span>
              <span className="font-mono-num">
                ₹{invoice.totalTax.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <span>Round Off</span>
              <span className="font-mono-num">
                {invoice.roundOff.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-sm font-bold text-zinc-950 dark:text-zinc-50 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <span>Net Payable</span>
              <span className="font-mono-num">
                ₹{formatInrCurrency(invoice.grandTotal)}
              </span>
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 pt-1">
              {invoice.amountWords}
            </div>
            <div className="pt-2 border-t border-zinc-200/70 dark:border-zinc-800 text-[11px] text-zinc-500 dark:text-zinc-400">
              Bank: {invoice.vendor.bankName} • A/c{" "}
              <span className="font-mono-num">{invoice.vendor.bankAccountNo}</span>{" "}
              • IFSC <span className="font-mono-num">{invoice.vendor.branchIfsc}</span>
            </div>
          </div>
        </div>
      )}

      {/* A4 Tax Invoice Container (shown when A4 Sheet selected, ALWAYS printed) */}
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
              <div className="text-[11px]">{invoice.vendor.address}</div>
              <div>
                <span className="font-semibold">GSTIN/UIN:</span>{" "}
                {invoice.vendor.gstin}
              </div>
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
              <div className="font-bold uppercase mb-1">
                COMPANY&apos;S BANK DETAILS
              </div>
              <div>
                <span className="text-slate-700">A/c Holder&apos;s Name: </span>
                <span className="font-semibold">
                  {invoice.vendor.bankAccountHolder}
                </span>
              </div>
              <div>
                <span className="text-slate-700">Bank Name: </span>
                <span className="font-semibold">{invoice.vendor.bankName}</span>
              </div>
              <div>
                <span className="text-slate-700">A/c No.: </span>
                <span className="font-semibold">
                  {invoice.vendor.bankAccountNo}
                </span>
              </div>
              <div>
                <span className="text-slate-700">Branch &amp; IFSC: </span>
                <span className="font-semibold">
                  {invoice.vendor.branchIfsc}
                </span>
              </div>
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
    </div>
  );
}
