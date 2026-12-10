"use client";

import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";

export function NotFoundView() {
  const { t, tb } = useLanguage();

  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-6">
      <h2 className="text-xl font-bold text-zinc-950 dark:text-zinc-50">
        {tb("Page Not Found", "पेज नहीं मिला")}
      </h2>
      <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1.5">
        {t(
          "The requested bill or page could not be found.",
          "मांगा गया बिल या पेज उपलब्ध नहीं है।"
        )}
      </p>
      <Link
        href="/"
        className="mt-4 inline-flex items-center px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition"
      >
        {t("Back to Home", "होम पर वापस जाएं")}
      </Link>
    </div>
  );
}
