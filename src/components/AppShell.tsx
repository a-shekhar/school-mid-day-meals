"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  PlusCircle,
  ReceiptText,
  SlidersHorizontal,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

const NAV_ITEMS = [
  { href: "/", label: "Overview", mobileLabel: "Home", icon: Home },
  {
    href: "/attendance",
    label: "New Bill",
    mobileLabel: "New Bill",
    icon: PlusCircle,
  },
  {
    href: "/invoices",
    label: "Bills",
    mobileLabel: "Bills",
    icon: ReceiptText,
  },
  {
    href: "/menu-norms",
    label: "Menu & Setup",
    mobileLabel: "Setup",
    icon: SlidersHorizontal,
    matchPrefixes: ["/menu-norms", "/masters"],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  function isActive(item: (typeof NAV_ITEMS)[number]) {
    if (item.href === "/") return pathname === "/";
    if (item.matchPrefixes) {
      return item.matchPrefixes.some((p) => pathname.startsWith(p));
    }
    return pathname.startsWith(item.href);
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Crisp Minimal Desktop Sidebar */}
      <aside className="no-print hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 bg-white dark:bg-zinc-950 border-r border-zinc-200/80 dark:border-zinc-800/80">
        <div className="px-5 py-5 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white font-bold text-sm flex items-center justify-center shadow-xs">
            M
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight text-zinc-950 dark:text-zinc-50 truncate">
              MDM Ledger
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              Beldour • Khagaria
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-2 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-colors ${
                  active
                    ? "bg-zinc-100 dark:bg-zinc-900 text-zinc-950 dark:text-white font-semibold"
                    : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-900/50 hover:text-zinc-900 dark:hover:text-zinc-200"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-zinc-400 dark:text-zinc-500"
                  }`}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-3.5 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-2.5">
          <ThemeToggle />
          <div className="px-1 flex items-center justify-between text-[11px] text-zinc-400 dark:text-zinc-500">
            <span>PM POSHAN Bihar</span>
            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Sep 2026
            </span>
          </div>
        </div>
      </aside>

      {/* Clean Mobile Top Header */}
      <header className="no-print md:hidden sticky top-0 z-30 bg-white/90 dark:bg-zinc-950/90 backdrop-blur-md px-4 py-3 flex items-center justify-between border-b border-zinc-200/80 dark:border-zinc-800/80">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white font-bold text-xs flex items-center justify-center">
            M
          </div>
          <div>
            <div className="text-sm font-bold leading-none text-zinc-950 dark:text-zinc-50">
              MDM Ledger
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
              Beldour Block
            </div>
          </div>
        </Link>

        <ThemeToggle compact />
      </header>

      {/* Main Canvas */}
      <main className="flex-1 md:pl-60 pb-20 md:pb-10">
        <div className="max-w-4xl mx-auto px-4 py-5 md:px-8 md:py-7">
          {children}
        </div>
      </main>

      {/* Clean 4-Tab Mobile Bottom Bar */}
      <nav className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md border-t border-zinc-200/80 dark:border-zinc-800/80 grid grid-cols-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center py-2.5 px-1 text-[11px] transition-colors ${
                active
                  ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                  : "text-zinc-500 dark:text-zinc-400 font-medium"
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5" strokeWidth={active ? 2.2 : 1.8} />
              <span className="truncate max-w-full">{item.mobileLabel}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
