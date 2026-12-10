"use client";

import { useState } from "react";
import { Eye, EyeOff, Lock, Unlock } from "lucide-react";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/context/LanguageContext";
import { useMdm } from "@/context/MdmContext";

const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || "MDM Ledger";

export function PinLockScreen() {
  const { t, tb } = useLanguage();
  const { unlockWithPin } = useMdm();

  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!pin.trim() || submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      await unlockWithPin(pin.trim());
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("Incorrect PIN. Try again.", "गलत पिन। कृपया पुनः प्रयास करें।")
      );
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10 bg-gradient-to-br from-[#f6f8f7] via-white to-emerald-50/70 dark:from-[#080b0a] dark:via-[#0b100e] dark:to-emerald-950/30">
      <div className="w-full max-w-sm bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-white font-bold text-sm flex items-center justify-center shrink-0">
              M
            </div>
            <div>
              <div className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
                {APP_NAME}
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {t("Protected Workspace", "सुरक्षित खाता")}
              </div>
            </div>
          </div>

          <LanguageToggle compact />
        </div>

        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <Lock className="w-3.5 h-3.5" />
            <span>{tb("Enter Access PIN", "एक्सेस पिन दर्ज करें")}</span>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {t(
              "Enter the coordinator PIN to view schools and monthly bills.",
              "विद्यालय और मासिक बिल देखने के लिए पिन डालें।"
            )}
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          {error && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="relative">
            <input
              type={showPin ? "text" : "password"}
              inputMode="numeric"
              autoComplete="current-password"
              autoFocus
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder={t("Enter PIN...", "पिन लिखें...")}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 pl-3.5 pr-10 py-2.5 text-base font-mono-num tracking-widest text-zinc-950 dark:text-zinc-50 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
            <button
              type="button"
              onClick={() => setShowPin((v) => !v)}
              aria-label={
                showPin ? t("Hide PIN", "पिन छुपाएं") : t("Show PIN", "पिन देखें")
              }
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
            >
              {showPin ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>

          <button
            type="submit"
            disabled={!pin.trim() || submitting}
            className="w-full inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-sm font-semibold py-2.5 rounded-xl shadow-xs transition cursor-pointer disabled:opacity-50"
          >
            <Unlock className="w-4 h-4" />
            {submitting
              ? t("Unlocking...", "खुल रहा है...")
              : t("Unlock App", "ऐप खोलें")}
          </button>
        </form>
      </div>
    </div>
  );
}
