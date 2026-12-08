import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "@/components/AppShell";
import { MdmProvider } from "@/context/MdmContext";

export const metadata: Metadata = {
  title: "MDM Ledger | School Mid-Day Meal Billing",
  description:
    "Clean, mobile-first School Mid-Day Meal (PM POSHAN) register and GST Tax Invoice system.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased min-h-screen bg-[#f7f8fa] text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50 selection:bg-emerald-500/20">
        <MdmProvider>
          <AppShell>{children}</AppShell>
        </MdmProvider>
      </body>
    </html>
  );
}
