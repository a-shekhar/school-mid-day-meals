"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SchoolsVendorsManager } from "@/components/SchoolsVendorsManager";
import { useLanguage } from "@/context/LanguageContext";

export default function MastersPage() {
  const { t, tb } = useLanguage();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
            {tb("Schools & Suppliers", "विद्यालय और राशन दुकानें")}
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            {t(
              "Add or update the schools and kirana suppliers used on monthly bills.",
              "मासिक बिलों में उपयोग होने वाले विद्यालय और किराना दुकान जोड़ें या बदलें।"
            )}
          </p>
        </div>

        <Link
          href="/menu-norms"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-3 py-2 rounded-xl transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {t("Back to Setup", "सेटिंग्स पर वापस")}
        </Link>
      </div>

      <SchoolsVendorsManager />
    </div>
  );
}
