import type { Invoice } from "@/types/mdm";

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? "");
  // Prevent CSV spreadsheet formula injection on untrusted text fields
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function downloadInvoicesCsv(
  invoices: Invoice[],
  filenamePrefix = "mdm-bills-register"
): void {
  if (invoices.length === 0) return;

  const headers = [
    "Bill No",
    "Bill Date",
    "Billing Month",
    "School",
    "Block",
    "Supplier",
    "Mode",
    "Class 1-5 Meals",
    "Class 6-8 Meals",
    "Rice (kg)",
    "Subtotal (INR)",
    "GST (INR)",
    "Total (INR)",
    "Status",
    "Payment Note",
  ];

  let totalC15 = 0;
  let totalC68 = 0;
  let totalRice = 0;
  let totalSub = 0;
  let totalTax = 0;
  let totalGrand = 0;

  const rows = invoices.map((inv) => {
    const activeFactor = inv.status === "CANCELLED" ? 0 : 1;
    const c15 = inv.totalStudents1To5 ?? 0;
    const c68 = inv.totalStudents6To8 ?? 0;
    const rice = inv.riceQtyKg ?? 0;

    totalC15 += c15 * activeFactor;
    totalC68 += c68 * activeFactor;
    totalRice += rice * activeFactor;
    totalSub += inv.subtotal * activeFactor;
    totalTax += inv.totalTax * activeFactor;
    totalGrand += inv.grandTotal * activeFactor;

    return [
      inv.slNo,
      inv.invoiceDate,
      inv.billingMonth,
      inv.buyer.name,
      inv.buyer.blockName,
      inv.vendor.name,
      inv.calculationMode === "BUDGET_TO_ATTENDANCE"
        ? "Fund (0 Balance)"
        : "Attendance",
      c15,
      c68,
      rice.toFixed(3),
      inv.subtotal.toFixed(2),
      inv.totalTax.toFixed(2),
      inv.grandTotal.toFixed(2),
      inv.status,
      inv.passedAmountNote ?? "",
    ];
  });

  const totalsRow = [
    "TOTAL",
    "",
    "",
    `${invoices.length} bills`,
    "",
    "",
    "",
    totalC15,
    totalC68,
    totalRice.toFixed(3),
    totalSub.toFixed(2),
    totalTax.toFixed(2),
    totalGrand.toFixed(2),
    "",
    "",
  ];

  const csvContent =
    "\uFEFF" +
    [headers, ...rows, totalsRow]
      .map((row) => row.map(escapeCsvCell).join(","))
      .join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const safePrefix = filenamePrefix
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-|-$/g, "");
  link.href = url;
  link.download = `${safePrefix || "mdm-bills"}-${new Date()
    .toISOString()
    .slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
