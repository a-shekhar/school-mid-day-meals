"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Download,
  HelpCircle,
  Home,
  Lock,
  PlusCircle,
  ReceiptText,
  SlidersHorizontal,
} from "lucide-react";
import { LanguageToggle } from "@/components/LanguageToggle";
import { PinLockScreen } from "@/components/PinLockScreen";
import { QuickGuideModal } from "@/components/QuickGuideModal";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useLanguage } from "@/context/LanguageContext";
import { useMdm } from "@/context/MdmContext";
import { getCurrentYearMonth } from "@/lib/billing-engine";
import { formatMonthLocalized } from "@/lib/i18n";

const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || "MDM Ledger";
const DEFAULT_BLOCK = process.env.NEXT_PUBLIC_DEFAULT_BLOCK || "Beldour";
const DEFAULT_DISTRICT = process.env.NEXT_PUBLIC_DEFAULT_DISTRICT || "Khagaria";
const DEFAULT_STATE = process.env.NEXT_PUBLIC_DEFAULT_STATE || "Bihar";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    authChecked,
    pinRequired,
    isAuthenticated,
    appEnvironment,
    lockApp,
    schools,
    invoices,
  } = useMdm();
  const { lang, t, tb } = useLanguage();
  const [guideOpen, setGuideOpen] = useState(false);
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    function handleBeforeInstall(e: Event) {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    }
    function handleAppInstalled() {
      setInstallPrompt(null);
    }
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  async function handleInstallClick() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const result = await installPrompt.userChoice;
    if (result.outcome === "accepted") {
      setInstallPrompt(null);
    }
  }

  const navItems = useMemo(
    () => [
      {
        href: "/",
        label: tb("Home", "होम"),
        mobileLabel: t("Home", "होम"),
        icon: Home,
      },
      {
        href: "/attendance",
        label: tb("New Bill", "नया बिल"),
        mobileLabel: t("New Bill", "नया बिल"),
        icon: PlusCircle,
      },
      {
        href: "/invoices",
        label: tb("All Bills", "सभी बिल"),
        mobileLabel: t("All Bills", "सभी बिल"),
        icon: ReceiptText,
        badgeCount: invoices.length > 0 ? invoices.length : undefined,
      },
      {
        href: "/menu-norms",
        label: tb("Setup", "सेटिंग्स"),
        mobileLabel: t("Setup", "सेटिंग्स"),
        icon: SlidersHorizontal,
        matchPrefixes: ["/menu-norms", "/masters"],
      },
    ],
    [t, tb, invoices.length]
  );

  const locationLabel = useMemo(() => {
    if (schools.length === 0) {
      return `${DEFAULT_BLOCK} • ${DEFAULT_DISTRICT}`;
    }
    const blocks = Array.from(
      new Set(schools.map((s) => s.blockName.trim()).filter(Boolean))
    );
    const districts = Array.from(
      new Set(schools.map((s) => s.district.trim()).filter(Boolean))
    );
    const blockPart =
      blocks.length === 1
        ? blocks[0]
        : blocks.length > 1
        ? `${blocks[0]} +${blocks.length - 1}`
        : DEFAULT_BLOCK;
    const districtPart =
      districts.length === 1
        ? districts[0]
        : districts.length > 1
        ? `${districts[0]} +${districts.length - 1}`
        : DEFAULT_DISTRICT;
    return `${blockPart} • ${districtPart}`;
  }, [schools]);

  const mobileSubtitle = useMemo(() => {
    if (schools.length === 0) {
      return `${DEFAULT_BLOCK}`;
    }
    const blocks = Array.from(
      new Set(schools.map((s) => s.blockName.trim()).filter(Boolean))
    );
    if (blocks.length === 1) return blocks[0];
    if (blocks.length > 1) {
      return t(`${blocks.length} Blocks`, `${blocks.length} प्रखंड`);
    }
    return DEFAULT_BLOCK;
  }, [schools, t]);

  const activeMonthLabel = useMemo(() => {
    const latestWithMonth = invoices.find((inv) => Boolean(inv.yearMonth));
    const targetMonth = latestWithMonth?.yearMonth ?? getCurrentYearMonth();
    return formatMonthLocalized(targetMonth, targetMonth, lang, true);
  }, [invoices, lang]);

  function isActive(item: (typeof navItems)[number]) {
    if (item.href === "/") return pathname === "/";
    if (item.matchPrefixes) {
      return item.matchPrefixes.some((p) => pathname.startsWith(p));
    }
    return pathname.startsWith(item.href);
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-xs text-zinc-500 dark:text-zinc-400">
        {t("Loading workspace...", "लोड हो रहा है...")}
      </div>
    );
  }

  if (pinRequired && !isAuthenticated) {
    return <PinLockScreen />;
  }

  const showEnvBadge =
    appEnvironment !== "production" && appEnvironment !== "development";

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white dark:bg-[#0d1210] border-r border-zinc-200/80 dark:border-zinc-800/80">
        <div className="px-5 py-5 flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-white font-bold text-sm flex items-center justify-center shadow-xs shrink-0">
              M
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold tracking-tight text-zinc-950 dark:text-zinc-50 truncate">
                  {APP_NAME}
                </span>
                {showEnvBadge && (
                  <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 shrink-0">
                    {appEnvironment}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                {locationLabel}
              </div>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            title={t("How to use", "मदद / कैसे चलाएं")}
            aria-label={t("How to use", "मदद / कैसे चलाएं")}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition cursor-pointer shrink-0"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-2 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-[13px] transition-colors ${
                  active
                    ? "bg-emerald-50/90 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200 font-semibold"
                    : "text-zinc-600 dark:text-zinc-400 font-medium hover:bg-zinc-50 dark:hover:bg-zinc-900/50 hover:text-zinc-900 dark:hover:text-zinc-200"
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-zinc-400 dark:text-zinc-500"
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badgeCount !== undefined && (
                  <span
                    className={`text-[11px] font-mono-num px-1.5 py-0.5 rounded-md shrink-0 ${
                      active
                        ? "bg-emerald-100 dark:bg-emerald-900/70 text-emerald-800 dark:text-emerald-200"
                        : "bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400"
                    }`}
                  >
                    {item.badgeCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-2">
          {installPrompt && (
            <button
              type="button"
              onClick={() => void handleInstallClick()}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {t("Install App", "ऐप इंस्टॉल करें")}
            </button>
          )}
          <LanguageToggle />
          <ThemeToggle />
          {pinRequired && (
            <button
              type="button"
              onClick={() => void lockApp()}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              {t("Lock App", "ऐप लॉक करें")}
            </button>
          )}
          <div className="px-1 flex items-center justify-between text-[11px] text-zinc-400 dark:text-zinc-500">
            <span>PM POSHAN {DEFAULT_STATE}</span>
            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {activeMonthLabel}
            </span>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="no-print md:hidden sticky top-0 z-30 bg-white/95 dark:bg-[#0d1210]/95 backdrop-blur-md px-3.5 py-2.5 flex items-center justify-between gap-2 border-b border-zinc-200/80 dark:border-zinc-800/80">
        <Link href="/" className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-emerald-700 text-white font-bold text-xs flex items-center justify-center shrink-0">
            M
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold leading-none text-zinc-950 dark:text-zinc-50 truncate">
              {APP_NAME}
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
              {mobileSubtitle}
            </div>
          </div>
        </Link>

        <div className="flex items-center gap-1.5 shrink-0">
          {installPrompt && (
            <button
              type="button"
              onClick={() => void handleInstallClick()}
              title={t("Install App", "ऐप इंस्टॉल करें")}
              aria-label={t("Install App", "ऐप इंस्टॉल करें")}
              className="w-8 h-8 inline-flex items-center justify-center rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            aria-label={t("How to use", "मदद / कैसे चलाएं")}
            className="w-8 h-8 inline-flex items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
          {pinRequired && (
            <button
              type="button"
              onClick={() => void lockApp()}
              aria-label={t("Lock App", "ऐप लॉक करें")}
              className="w-8 h-8 inline-flex items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
            </button>
          )}
          <LanguageToggle compact />
          <ThemeToggle compact />
        </div>
      </header>

      {/* Main Canvas */}
      <main className="flex-1 md:pl-64 pb-24 md:pb-12">
        <div className="max-w-4xl mx-auto px-4 py-5 md:px-8 md:py-7">
          {children}
        </div>
      </main>

      {/* 4-Tab Mobile Bottom Bar */}
      <nav className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#0d1210]/95 backdrop-blur-md border-t border-zinc-200/80 dark:border-zinc-800/80 grid grid-cols-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex flex-col items-center justify-center py-2 px-1 text-[11px] transition-colors ${
                active
                  ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                  : "text-zinc-500 dark:text-zinc-400 font-medium"
              }`}
            >
              <div className="relative">
                <Icon
                  className="w-5 h-5 mb-0.5"
                  strokeWidth={active ? 2.2 : 1.8}
                />
                {item.badgeCount !== undefined && (
                  <span className="absolute -top-1 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-emerald-600 text-white text-[9px] font-bold font-mono-num flex items-center justify-center">
                    {item.badgeCount > 99 ? "99+" : item.badgeCount}
                  </span>
                )}
              </div>
              <span className="truncate max-w-full">{item.mobileLabel}</span>
            </Link>
          );
        })}
      </nav>

      <QuickGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
