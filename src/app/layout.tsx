import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppShell } from "@/components/AppShell";
import { LanguageProvider } from "@/context/LanguageContext";
import { MdmProvider } from "@/context/MdmContext";

export const metadata: Metadata = {
  title: "MDM Ledger | School Mid-Day Meal Billing",
  description:
    "Clean, mobile-first School Mid-Day Meal (PM POSHAN) register and GST Tax Invoice system in English & Hindi.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "MDM Ledger",
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#059669" },
    { media: "(prefers-color-scheme: dark)", color: "#080b0a" },
  ],
};

const THEME_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem('mdm-theme');var d=s==='dark'||((!s||s==='system')&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="antialiased min-h-screen bg-[#f6f8f7] text-zinc-950 dark:bg-[#080b0a] dark:text-zinc-50 selection:bg-emerald-500/20">
        <LanguageProvider>
          <MdmProvider>
            <AppShell>{children}</AppShell>
          </MdmProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
