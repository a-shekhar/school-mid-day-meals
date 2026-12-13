# High-Level Design (HLD) — School Mid-Day Meal (MDM) Invoicing System

## 1. Overview & Purpose

A **mobile-first** web application designed for **School / Block Mid-Day Meal (PM POSHAN) Coordinators** to:
1. Maintain government-mandated **Class 1–5** and **Class 6–8** daily menu & per-student grammage norms (Monday–Saturday + common daily staples & govt-supplied **Rice / Chawal**).
2. Calculate **Monthly** item quantities (`KGS` to 3 decimal places / `PCS`) and GST invoices in two modes:
   - **Case 1 (Monthly Attendance → Amount ₹):** Enter monthly notebook totals (`Class 1–5` and `Class 6–8`), apportion across Monday–Saturday norms, and compute total item KGs and ₹ payable using resolved item rates (+ GST).
   - **Case 2 (Government Fund ₹ → Zero-Balance Attendance & KGs):** Enter sanctioned government budget (₹) and class split ratio; the reverse solver computes balanced Mon–Sat student-days and exact item KGs so the bill total matches the fund and remaining balance hits **₹0**.
3. Track **Rice (Chawal)** consumption (`100g` for Class 1–5, `150g` for Class 6–8) separately as a government-supplied grain (`₹0` vendor cost by default, with an optional bill-inclusion toggle).
4. Generate **GST-compliant Monthly Tax Invoices** (`0%` and `5%` CGST/SGST slabs, Round Off, Amount in Words, Bank Details) ready for A4 print or PDF download.

---

## 2. Technology Stack

| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| **Frontend Framework** | **Next.js (App Router) + TypeScript** | Fast mobile-first SSR/CSR, unified API routes, strong type safety. |
| **Styling & Print** | **Tailwind CSS v4** + `@media print` A4 styles | Rapid responsive UI plus pixel-accurate A4 Tax Invoice printing. |
| **Backend / Database** | **Supabase (PostgreSQL)** | Persistent schools, vendors, item master & vendor/month rate cards via API routes. |
| **Precision Math** | `decimal.js` | Eliminates floating-point drift across 3-decimal KG quantities, GST slabs, and zero-balance distribution. |
| **PDF Export & Icons** | `jspdf` + `jspdf-autotable` + `lucide-react` | Client-side A4 PDF invoice export and crisp icons. |

---

## 3. Core Calculation Engines

### Case 1: Monthly Attendance → Quantities & Bill (₹)
1. Coordinator enters `Class 1–5 Total` and `Class 6–8 Total` for a selected month (`YYYY-MM`).
2. Totals are integer-apportioned across Monday–Saturday using largest-remainder apportionment weighted by the month's calendar weekdays (or equal 6-day cycle).
3. Formula per item:
   $$\text{Total Qty (kg)} = \text{round}_3\left(\sum_{w \in \{\text{MON..SAT}\}} \frac{(\text{Students}_{1\text{–}5,w} \times \text{Gram}_{1\text{–}5,w}) + (\text{Students}_{6\text{–}8,w} \times \text{Gram}_{6\text{–}8,w})}{1000}\right)$$
4. Resolved item rates (`Custom Bill > Vendor Month > Vendor Default > Global Month > Global Master`) + CGST/SGST (`0%` or `5%`) + whole-rupee Round Off yield the exact monthly bill.

### Case 2: Government Fund (₹) → Balanced Attendance & ₹0 Remainder
1. Coordinator enters either a **Single Combined Fund (₹)** with an optional **Class 1–5 / 6–8 Share %**, OR **Separate Class 1–5 & Class 6–8 Funds (₹)** with a choice of **1 Combined Bill** or **2 Separate Bills**.
2. The solver estimates dynamic per-student costs from current norms and item rates, initializes balanced Mon–Sat counts, and runs multi-scale coordinate & weekday-swap search (including joint refinement for separate budgets) until `Grand Total === round(Target Amount)` (`Remaining Balance = ₹0.00`).

---

## 4. Routes & Pages

| Route | Purpose |
| :--- | :--- |
| `/` | Block Coordinator Dashboard: monthly totals, schools ledger, quick links to Case 1 & Case 2 billing. |
| `/attendance` | Monthly Bill Calculator supporting **Case 1 (Attendance → ₹)**, **Case 2 (Govt Fund → ₹0)**, and **Rice (Chawal)** tracking. |
| `/menu-norms` | Govt. Class 1–5 & 6–8 Mon–Sat grammage norms, dynamic global & vendor/month item rate cards (`₹/KGS` & `₹/PCS` + Rice), and masters summary. |
| `/invoices` | Monthly Bills ledger with search, status filters, and instant A4 PDF export. |
| `/invoices/[id]` | Mobile receipt summary (with attendance, rice, and Case 2 balance badges) + A4 print view. |
| `/masters` | Vendors & Supabase-backed Schools CRUD management. |
