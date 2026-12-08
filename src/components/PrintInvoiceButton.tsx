"use client";

import { Download, Printer } from "lucide-react";
import { downloadInvoicePdf } from "@/lib/pdf-generator";
import type { Invoice } from "@/types/mdm";

export function PrintInvoiceButton({ invoice }: { invoice: Invoice }) {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => downloadInvoicePdf(invoice)}
        className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-xs sm:text-sm font-semibold px-3.5 py-2 rounded-xl transition cursor-pointer shadow-xs"
      >
        <Download className="w-4 h-4" />
        <span>Download PDF</span>
      </button>

      <button
        type="button"
        onClick={() => window.print()}
        title="Print A4 Sheet"
        className="inline-flex items-center gap-1.5 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs sm:text-sm font-semibold px-3 py-2 rounded-xl transition cursor-pointer"
      >
        <Printer className="w-4 h-4" />
        <span className="hidden sm:inline">Print</span>
      </button>
    </div>
  );
}
