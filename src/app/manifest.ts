import type { MetadataRoute } from "next";

const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || "MDM Ledger";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${APP_NAME} — Mid-Day Meal Billing`,
    short_name: APP_NAME,
    description:
      "Mobile-first School Mid-Day Meal (PM POSHAN) register and GST Tax Invoice system in English & Hindi.",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f8f7",
    theme_color: "#059669",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
