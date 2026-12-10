"use client";

import { useCallback, useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

type ThemePref = "light" | "dark" | "system";

function resolveIsDark(pref: ThemePref): boolean {
  if (pref === "dark") return true;
  if (pref === "light") return false;
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function applyThemeToDom(pref: ThemePref): boolean {
  const dark = resolveIsDark(pref);
  document.documentElement.classList.toggle("dark", dark);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", dark ? "#080b0a" : "#059669");
  }
  return dark;
}

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { t } = useLanguage();
  const [pref, setPref] = useState<ThemePref>("system");
  const [isDark, setIsDark] = useState(false);

  const syncFromPref = useCallback((nextPref: ThemePref) => {
    setPref(nextPref);
    setIsDark(applyThemeToDom(nextPref));
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("mdm-theme");
      const initial: ThemePref =
        saved === "light" || saved === "dark" || saved === "system"
          ? saved
          : "system";
      syncFromPref(initial);
    } catch {
      syncFromPref("system");
    }
  }, [syncFromPref]);

  useEffect(() => {
    if (pref !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      setIsDark(applyThemeToDom("system"));
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [pref]);

  function selectPref(nextPref: ThemePref) {
    try {
      localStorage.setItem("mdm-theme", nextPref);
    } catch {
      // Ignore storage failures
    }
    syncFromPref(nextPref);
  }

  function toggleCompact() {
    selectPref(isDark ? "light" : "dark");
  }

  if (compact) {
    return (
      <button
        type="button"
        onClick={toggleCompact}
        aria-label={
          isDark
            ? t("Switch to light mode", "लाइट मोड चालू करें")
            : t("Switch to dark mode", "डार्क मोड चालू करें")
        }
        title={
          isDark
            ? t("Light mode", "लाइट मोड")
            : t("Dark mode", "डार्क मोड")
        }
        className="w-8 h-8 inline-flex items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
      >
        {isDark ? (
          <Sun className="w-4 h-4 text-amber-400" />
        ) : (
          <Moon className="w-4 h-4 text-zinc-600" />
        )}
      </button>
    );
  }

  const options: {
    value: ThemePref;
    label: string;
    icon: typeof Sun;
  }[] = [
    { value: "light", label: t("Light", "लाइट"), icon: Sun },
    { value: "dark", label: t("Dark", "डार्क"), icon: Moon },
    { value: "system", label: t("Auto", "ऑटो"), icon: Monitor },
  ];

  const activeIndex = Math.max(
    0,
    options.findIndex((o) => o.value === pref)
  );

  return (
    <div
      role="group"
      aria-label={t("Theme mode", "थीम मोड")}
      className="relative grid grid-cols-3 rounded-xl border border-zinc-200/90 dark:border-zinc-800 bg-zinc-100/90 dark:bg-zinc-900 p-1 shadow-inner"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-lg bg-white dark:bg-zinc-800 shadow-xs ring-1 ring-zinc-950/5 dark:ring-white/10 transition-transform duration-200 ease-out"
        style={{ transform: `translateX(${activeIndex * 100}%)` }}
      />

      {options.map((opt) => {
        const Icon = opt.icon;
        const active = pref === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => selectPref(opt.value)}
            aria-pressed={active}
            className={`relative z-10 inline-flex items-center justify-center gap-1 py-1.5 px-1 rounded-lg text-[11px] font-semibold transition-colors duration-150 cursor-pointer active:scale-[0.97] ${
              active
                ? "text-zinc-950 dark:text-zinc-50"
                : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
            }`}
          >
            <Icon
              className={`w-3.5 h-3.5 shrink-0 ${
                active && opt.value === "light"
                  ? "text-amber-500"
                  : active && opt.value === "dark"
                  ? "text-emerald-400"
                  : active
                  ? "text-emerald-600 dark:text-emerald-400"
                  : ""
              }`}
            />
            <span className="truncate">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
