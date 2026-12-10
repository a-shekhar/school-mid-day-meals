# Deployment & Separate-Database Setup Guide

This guide explains how to deploy **MDM Ledger** (for example on Vercel) while keeping your **Production (`main` branch)** database completely separate from your **Development / Preview** database.

---

## 1. Database Separation Strategy (Recommended: Two Supabase Projects)

Using **two separate Supabase projects** (e.g., `mdm-dev` and `mdm-prod`) keeps data, backups, and serial numbers isolated between branches:

1. Create a **Production Supabase project** (for `main`).
2. Run all migrations in `supabase/migrations/` in numeric order (`001` through `006`) against the Production project:
   * `001_create_schools.sql`
   * `002_create_vendors.sql`
   * `003_create_item_rates.sql`
   * `004_create_menu_norms.sql`
   * `005_create_monthly_attendance.sql`
   * `006_create_invoices.sql`

> **Tip:** In Supabase Dashboard → **Settings → API → Exposed schemas**, ensure `school` is listed if needed, and always provide `SUPABASE_SERVICE_ROLE_KEY` on the server so Next.js API routes can read/write RLS-protected tables in the `school` schema.

---

## 2. Environment Variables (Vercel: Production vs Preview)

Configure separate environment variable scopes in your hosting dashboard:

| Variable | Production (`main`) | Preview / Local Dev |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_APP_NAME` | `MDM Ledger` | `MDM Ledger` |
| `NEXT_PUBLIC_APP_ENV` | `production` | `preview` (shows a small `PREVIEW` badge) |
| `NEXT_PUBLIC_SUPABASE_URL` | Prod Supabase URL | Dev Supabase URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Prod Anon Key | Dev Anon Key |
| `NEXT_PUBLIC_SUPABASE_SCHEMA` | `school` | `school` |
| `SUPABASE_SERVICE_ROLE_KEY` | **Prod Service Role Key** | **Dev Service Role Key** |
| `MDM_ACCESS_PIN` | e.g. `4829` (enables PIN lock!) | Optional / empty locally |
| `MDM_AUTH_SECRET` | Random 32+ char secret | Random secret (or empty) |

---

## 3. Verifying Deployment & Security

1. **Health & DB Check:** Visit `/api/health` on your deployed URL.
   * Confirm `"ok": true`, `"database": "connected"`, `"environment": "production"`, and `"pinProtected": true`.
2. **PIN Lock:** When `MDM_ACCESS_PIN` is set, `src/middleware.ts` blocks all `/api/*` data endpoints (`401 AUTH_REQUIRED`) until unlocked via the PIN screen (`/api/auth/login`), using a signed `HttpOnly` cookie valid for 30 days.
3. **Install as Mobile App (PWA):** Open the deployed HTTPS URL in Chrome on Android (or Safari on iOS) and tap **Install App** / **Add to Home Screen** (`src/app/manifest.ts` + `public/icon-*.png`).
