"use client";

import { useEffect } from "react";
import Link from "next/link";
import {
  Building2,
  Calculator,
  CheckCircle2,
  FileText,
  ReceiptText,
  X,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

interface QuickGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function QuickGuideModal({ open, onClose }: QuickGuideModalProps) {
  const { t, tb } = useLanguage();

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const steps = [
    {
      num: "1",
      icon: Building2,
      color:
        "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300",
      title: tb("One-Time Setup", "पहली बार सेटअप करें"),
      desc: t(
        "Add your School (Class 1–5 & 6–8 students) and Kirana Ration Shop once inside Setup.",
        "सेटिंग्स में जाकर एक बार अपने विद्यालय (कक्षा 1–5 और 6–8 बच्चे) और राशन दुकान का नाम जोड़ें।"
      ),
      href: "/menu-norms",
      cta: t("Open Setup", "सेटिंग्स खोलें"),
    },
    {
      num: "2",
      icon: Calculator,
      color: "bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300",
      title: tb("Create Monthly Bill", "महीने का नया बिल बनाएं"),
      desc: t(
        "Pick School & Month, then enter student meals OR enter sanctioned Govt. Fund (₹) — single or separate 1–5 & 6–8 budgets — for an exact ₹0 balance bill.",
        "विद्यालय और महीना चुनें, फिर बच्चों की कुल हाजिरी डालें या सरकारी फंड (₹) — एक साथ या 1–5 व 6–8 अलग-अलग — डालकर ₹0 बैलेंस वाला बिल बनाएं।"
      ),
      href: "/attendance",
      cta: t("New Bill", "नया बिल बनाएं"),
    },
    {
      num: "3",
      icon: ReceiptText,
      color:
        "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300",
      title: tb(
        "Download PDF & Track All Bills",
        "PDF डाउनलोड और पिछले बिल देखें"
      ),
      desc: t(
        "Download your English A4 GST Tax Invoice PDF, share on WhatsApp, mark bills as Paid, or copy last month's bill in 1 click.",
        "अंग्रेज़ी A4 टैक्स इनवॉइस PDF डाउनलोड करें, व्हाट्सएप पर भेजें, भुगतान दर्ज करें, या पिछले महीने जैसा नया बिल बनाएं।"
      ),
      href: "/invoices",
      cta: t("View All Bills", "सभी बिल देखें"),
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-t-2xl sm:rounded-2xl shadow-xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-3">
          <div>
            <h2
              id="guide-modal-title"
              className="text-base font-bold text-zinc-950 dark:text-zinc-50"
            >
              {tb("How to Use MDM Ledger", "MDM लेजर कैसे उपयोग करें")}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {t(
                "3 easy steps — switch between EN / हिंदी / Both anytime at the top.",
                "3 आसान चरण — ऊपर दिए बटन से कभी भी English या हिंदी चुनें।"
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Close guide", "बंद करें")}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-3">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.num}
                className="rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/50 p-4 flex items-start gap-3.5"
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${step.color}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-[11px] font-bold shrink-0">
                      {step.num}
                    </span>
                    <h3 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
                      {step.title}
                    </h3>
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {step.desc}
                  </p>
                  <Link
                    href={step.href}
                    onClick={onClose}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline pt-0.5"
                  >
                    {step.cta} →
                  </Link>
                </div>
              </div>
            );
          })}

          <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/25 p-3.5 flex items-start gap-2.5 text-xs text-emerald-900 dark:text-emerald-200">
            <FileText className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
            <div>
              <span className="font-semibold">
                {t("PDF Tax Invoice:", "PDF टैक्स बिल:")}
              </span>{" "}
              {t(
                "All downloaded and printed A4 GST Tax Invoices stay in clean standard English for official school and audit records.",
                "डाउनलोड या प्रिंट होने वाला A4 GST टैक्स बिल हमेशा साफ अंग्रेज़ी में बनता है ताकि सरकारी ऑडिट में आसानी रहे।"
              )}
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-zinc-100 dark:border-zinc-800 flex justify-end bg-zinc-50/60 dark:bg-zinc-950/40">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {t("Got it", "समझ गया")}
          </button>
        </div>
      </div>
    </div>
  );
}
