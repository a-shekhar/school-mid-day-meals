"use client";

import { useState } from "react";
import { Download, Printer, Share2 } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import {
  downloadInvoicePdf,
  shareInvoiceOnWhatsApp,
} from "@/lib/pdf-generator";
import type { Invoice } from "@/types/mdm";

export function PrintInvoiceButton({ invoice }: { invoice: Invoice }) {
  const { t } = useLanguage();
  const [sharing, setSharing] = useState(false);

  async function handleShare() {
    setSharing(true);
    try {
      await shareInvoiceOnWhatsApp(invoice);
    } finally {
      setSharing(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => downloadInvoicePdf(invoice)}
        className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-xs sm:text-sm font-semibold px-3.5 py-2 rounded-xl transition cursor-pointer shadow-xs"
      >
        <Download className="w-4 h-4" />
        <span>{t("Download PDF", "PDF डाउनलोड")}</span>
      </button>

      <button
        type="button"
        disabled={sharing}
        onClick={() => void handleShare()}
        title={t("Share on WhatsApp", "व्हाट्सएप पर भेजें")}
        className="inline-flex items-center gap-1.5 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs sm:text-sm font-semibold px-3 py-2 rounded-xl transition cursor-pointer disabled:opacity-50"
      >
        <Share2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
        <span className="hidden sm:inline">{t("Share", "शेयर")}</span>
      </button>

      <button
        type="button"
        onClick={() => window.print()}
        title={t("Print A4 Sheet", "A4 प्रिंट करें")}
        className="inline-flex items-center gap-1.5 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs sm:text-sm font-semibold px-3 py-2 rounded-xl transition cursor-pointer"
      >
        <Printer className="w-4 h-4" />
        <span className="hidden sm:inline">{t("Print", "प्रिंट")}</span>
      </button>
    </div>
  );
}
