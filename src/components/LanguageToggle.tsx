"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Globe } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import type { AppLanguage } from "@/lib/i18n";

const OPTIONS: {
  value: AppLanguage;
  pillLabel: string;
  compactBadge: string;
  title: string;
  subtitle: string;
  badgeText: string;
}[] = [
  {
    value: "en",
    pillLabel: "English",
    compactBadge: "EN",
    title: "English",
    subtitle: "Clean English interface",
    badgeText: "Aa",
  },
  {
    value: "hi",
    pillLabel: "हिंदी",
    compactBadge: "हिंदी",
    title: "हिंदी (Hindi)",
    subtitle: "संपूर्ण हिंदी में देखें",
    badgeText: "अ",
  },
  {
    value: "both",
    pillLabel: "Both",
    compactBadge: "EN+हिं",
    title: "Both • दोनों",
    subtitle: "English & Hindi together",
    badgeText: "Aअ",
  },
];

export function LanguageToggle({ compact = false }: { compact?: boolean }) {
  const { lang, setLang } = useLanguage();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: PointerEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const activeIndex = Math.max(
    0,
    OPTIONS.findIndex((o) => o.value === lang)
  );
  const activeOption = OPTIONS[activeIndex];

  if (compact) {
    return (
      <div ref={containerRef} className="relative">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-label="Change language"
          className={`h-8 inline-flex items-center gap-1.5 px-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
            open
              ? "border-emerald-500/70 bg-emerald-50/90 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 ring-2 ring-emerald-500/20"
              : "border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 hover:border-emerald-400/60 hover:bg-emerald-50/40 dark:hover:bg-zinc-800"
          }`}
        >
          <Globe className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span className="leading-none">{activeOption.compactBadge}</span>
          <ChevronDown
            className={`w-3 h-3 text-zinc-400 transition-transform duration-150 ${
              open ? "rotate-180 text-emerald-600 dark:text-emerald-400" : ""
            }`}
          />
        </button>

        {open && (
          <div
            role="listbox"
            aria-label="Language options"
            className="absolute right-0 mt-2 w-56 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-lg shadow-zinc-950/10 dark:shadow-black/40 p-1.5 z-50"
          >
            <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              Select Language • भाषा चुनें
            </div>
            <div className="space-y-0.5">
              {OPTIONS.map((opt) => {
                const selected = opt.value === lang;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      setLang(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left transition cursor-pointer ${
                      selected
                        ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-100"
                        : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/70"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg text-[11px] font-bold flex items-center justify-center shrink-0 ${
                          selected
                            ? "bg-emerald-600 text-white shadow-xs"
                            : "bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
                        }`}
                      >
                        {opt.badgeText}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold leading-tight truncate">
                          {opt.title}
                        </div>
                        <div className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                          {opt.subtitle}
                        </div>
                      </div>
                    </div>

                    {selected && (
                      <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="px-1 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
          <Globe className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>Language • भाषा</span>
        </span>
        <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
          {activeOption.compactBadge}
        </span>
      </div>

      <div
        role="group"
        aria-label="Language selector"
        className="relative grid grid-cols-3 rounded-xl border border-zinc-200/90 dark:border-zinc-800 bg-zinc-100/90 dark:bg-zinc-900 p-1 shadow-inner"
      >
        {/* Sliding active indicator */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-lg bg-white dark:bg-zinc-800 shadow-xs ring-1 ring-emerald-500/20 dark:ring-emerald-400/20 transition-transform duration-200 ease-out"
          style={{ transform: `translateX(${activeIndex * 100}%)` }}
        />

        {OPTIONS.map((opt) => {
          const active = lang === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setLang(opt.value)}
              aria-pressed={active}
              className={`relative z-10 py-1.5 px-1 rounded-lg text-xs font-semibold transition-colors duration-150 cursor-pointer text-center active:scale-[0.97] ${
                active
                  ? "text-emerald-700 dark:text-emerald-300"
                  : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
              }`}
            >
              {opt.pillLabel}
            </button>
          );
        })}
      </div>
    </div>
  );
}
