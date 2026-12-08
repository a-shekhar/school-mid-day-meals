# High-Level Design (HLD) — School Mid-Day Meal (MDM) Invoicing System

## 1. Overview & Purpose

A **mobile-first** web application designed for **School / Block Mid-Day Meal (PM POSHAN) Coordinators** to:
1. Maintain government-mandated weekly menu & per-student grammage norms (**Class 1–5** and **Class 6–8**).
2. Record daily or monthly weekday-aggregated student attendance per school.
3. Automatically compute exact ingredient quantities (`KGS` to 3 decimal places / `PCS`).
4. Generate **GST-compliant Tax Invoices** on a **Monthly (preferred/default)** or **Weekly** billing cycle (0% and 5% CGST/SGST slabs, Round Off, Amount in Words, Bank Details, Approval Stamp blocks) ready for A4 print or PDF download/sharing.

---

## 2. Technology Stack

| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| **Frontend Framework** | **Next.js (App Router) + TypeScript** | Fast mobile-first SSR/CSR, unified API/Server Actions, strong type safety. |
| **Styling & Print** | **Tailwind CSS v4** + `@media print` A4 styles | Rapid responsive UI (360px+ first) plus pixel-accurate A4 Tax Invoice printing. |
| **Backend / Database** | **Supabase (PostgreSQL + Auth + RLS)** | Managed Postgres with exact `NUMERIC` precision, multi-tenant RLS, and Auth. |
| **Precision Math** | `decimal.js` | Eliminates floating-point drift across 3-decimal KG quantities and GST slabs. |
| **Icons** | `lucide-react` | Lightweight, crisp mobile icons. |

---

## 3. System Architecture

```mermaid
flowchart TD
    UI["Mobile-First Next.js UI (Tailwind CSS)"] --> Calc["Shared Calculation Engine (Decimal.js)"]
    UI --> API["Next.js Server Actions / Route Handlers"]
    Calc --> API
    API --> Auth["Supabase Auth & RLS"]
    API --> DB[("Supabase PostgreSQL")]
    UI --> Print["A4 Tax Invoice View (@media print / PDF)"]
```

### Core Modules
1. **Master Data Management**
   - **Vendors (Suppliers):** Legal name, address, GSTIN, state & state code (e.g., `Bihar, Code: 10`), bank details (holder, bank, A/c no., branch & IFSC), invoice serial prefix.
   - **Schools / Buyers:** Individual schools (e.g., *MS Lalgol Basa*) or consolidated Block/Kitchen entities (e.g., *KMS Beldour*), UDISE code, block, district, Headmaster & Secretary details.
   - **Items Catalog:** Standard 11 MDM items (*Mix Pulses, Chana, Soyabean Chunks, Potato, Onion, Green Vegetable, Mustard Oil, Salt, Egg/Fruit, LPG/Log Wood, Spice*) with HSN/SAC, unit, and GST rate (`0%` or `5%`).
2. **Government Menu Norm Engine**
   - Supports **Class 1–5** and **Class 6–8** per-student quantities across **Monday–Saturday** (plus `ALL_DAYS` staples like Mustard Oil, Salt, Onion, Spice, and Fuel).
   - Versioned by `effective_from` / `effective_to` so government norm revisions do not alter historical invoices.
3. **Attendance & Consumption Calculator**
   - Supports two entry modes feeding the same engine:
     - **Daily Mode:** Attendance per school per calendar date (auto-mapped to weekday Mon–Sat).
     - **Weekday Summary Mode:** Total monthly student-days per weekday (`Mon`–`Sat`) for rapid entry from school registers.
   - Formula per item:
     $$\text{Total Qty (kg)} = \text{round}_3\left(\sum_{d} \frac{(\text{Students}_{1\text{–}5,d} \times \text{Gram}_{1\text{–}5,d}) + (\text{Students}_{6\text{–}8,d} \times \text{Gram}_{6\text{–}8,d})}{1000}\right)$$
   - **Billing Cycles:** Supports **Monthly (Default / Preferred)** and **Weekly** (`period_start` to `period_end`) aggregation over the exact attendance window.
4. **GST Billing & Snapshot Engine**
   - Computes line totals (`round_2(Qty × Rate)`), groups taxable values by GST slab (`0%` vs `5%`), splits `5%` into `CGST (2.5%)` + `SGST (2.5%)`, applies whole-rupee `Round Off`, and formats INR totals in Indian numbering words (`Lakhs` / `Crores`).
   - Saves **immutable JSONB snapshots** of vendor, buyer, norms, and tax breakup on invoice issuance.
   - Allocates sequential `Sl. No.` atomically per `(vendor_id, financial_year)`.

---

## 4. Database Schema (Supabase PostgreSQL)

- `vendors` — Supplier details, GSTIN, bank details, serial counters.
- `schools` — School / KMS buyer profiles (`INDIVIDUAL` | `KMS_BLOCK`).
- `items` — Item master (`name`, `hsn_sac`, `unit`, `gst_rate`, `sort_order`).
- `menu_norm_sets` & `menu_norms` — Versioned weekly menu matrix (`weekday`, `class_group`, `item_id`, `qty_per_student`, `qty_unit`).
- `vendor_item_rates` — Time-bound per-kg/unit prices per vendor and item.
- `attendance_logs` — Daily `students_1_5`, `students_6_8`, `is_holiday` unique on `(school_id, meal_date)`.
- `invoices` — Header with `sl_no`, `financial_year`, `invoice_date`, `billing_cycle` (`MONTHLY` | `WEEKLY`, default `MONTHLY`), `period_start`, `period_end`, `billing_month`, `status` (`DRAFT` | `ISSUED` | `PAID` | `CANCELLED`), `vendor_snapshot`, `buyer_snapshot`, `tax_breakup`, totals, and INR words.
- `invoice_lines` — Frozen line-item rows (`description`, `hsn_sac`, `gst_rate`, `qty`, `rate`, `unit`, `amount`).

---

## 5. Mobile-First Routes & Pages

| Route | Purpose |
| :--- | :--- |
| `/` | Block Coordinator Dashboard: monthly KPIs, quick actions, recent invoices, and school billing status. |
| `/attendance` | Mobile-first Attendance Entry (Daily & Weekday Summary modes) with live calculated KG preview. |
| `/menu-norms` | Government Weekly Menu & Per-Student Grammage Matrix (Class 1–5 vs Class 6–8, Mon–Sat) + Vendor Rate Card. |
| `/invoices` | Invoice List with status filters (`All`, `Draft`, `Issued`, `Paid`, `Cancelled`) & quick generator. |
| `/invoices/[id]` | Mobile summary view + **A4 Tax Invoice Print / PDF Layout** matching the official Tax Invoice format. |
| `/masters` | Vendors (Upasna Kirana, Royal Sindhu Traders) & Schools (MS Lalgol Basa, KMS Beldour) management. |

---

## 6. Security & Environment Configuration

- Secrets and Supabase keys are stored in `.env` and `.env.local` (both excluded via `.gitignore`).
- `.env.example` documents required environment variables without sensitive values:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY` (server-only)
  - `NEXT_PUBLIC_APP_NAME`
- Row-Level Security (RLS) policies in Supabase restrict access to authenticated coordinators within their assigned block/organization.
