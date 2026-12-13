import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { Invoice } from "@/types/mdm";

type DocWithAutoTable = jsPDF & {
  lastAutoTable?: { finalY: number };
};

function formatInrPlain(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function buildInvoicePdfDoc(invoice: Invoice): {
  doc: jsPDF;
  filename: string;
} {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  }) as DocWithAutoTable;

  const pageWidth = 210;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2; // 182mm

  // Outer document frame matching reference A4 invoice
  doc.setDrawColor(30, 30, 30);
  doc.setLineWidth(0.5);
  doc.rect(10, 10, 190, 277);

  let y = 18;

  // Title & Seller Name
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("TAX INVOICE", pageWidth / 2, y, { align: "center" });

  y += 6;
  doc.setFontSize(13);
  doc.text(invoice.vendor.name.toUpperCase(), pageWidth / 2, y, {
    align: "center",
  });

  y += 3;
  doc.setLineWidth(0.6);
  doc.line(margin, y, pageWidth - margin, y);

  // Seller details (left) & Sl. No. / Date (right)
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  const addressLines = invoice.vendor.address
    ? doc.splitTextToSize(invoice.vendor.address, 118)
    : [];
  if (addressLines.length > 0) {
    doc.text(addressLines, margin, y);
  }

  doc.text("Sl. No.-", 150, y);
  doc.setFont("helvetica", "bold");
  doc.text(String(invoice.slNo), pageWidth - margin, y, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.text("Date", 150, y + 5);
  doc.text(invoice.invoiceDate, pageWidth - margin, y + 5, {
    align: "right",
  });

  y += (addressLines.length > 0 ? Math.max(addressLines.length * 4, 4) : 0) + 1;
  if (invoice.vendor.gstin) {
    doc.text(`GSTIN/UIN: ${invoice.vendor.gstin}`, margin, y);
    y += 4.2;
  }
  doc.text(
    `State Name : ${invoice.vendor.stateName}, Code : ${invoice.vendor.stateCode}`,
    margin,
    y
  );

  y += 3.5;
  doc.setLineWidth(0.35);
  doc.line(margin, y, pageWidth - margin, y);

  // Buyer Block
  y += 4.5;
  doc.setFontSize(8);
  doc.setTextColor(90, 90, 90);
  doc.text("BUYER (BILL TO)", margin, y);
  doc.text("BILLING PERIOD", pageWidth - margin, y, { align: "right" });

  y += 4.8;
  doc.setTextColor(0, 0, 0);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  const buyerLines = doc.splitTextToSize(invoice.buyer.name.toUpperCase(), 112);
  doc.text(buyerLines, margin, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(invoice.periodLabel, pageWidth - margin, y, { align: "right" });

  y += Math.max(buyerLines.length * 4.4, 4.4);
  doc.setFontSize(8);
  doc.setTextColor(70, 70, 70);
  doc.text(
    `Block: ${invoice.buyer.blockName}, District: ${invoice.buyer.district}`,
    margin,
    y
  );
  doc.setTextColor(0, 0, 0);

  y += 3;
  doc.line(margin, y, pageWidth - margin, y);

  // ITEMS Heading
  y += 5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("ITEMS", margin, y);

  autoTable(doc, {
    startY: y + 2,
    margin: { left: margin, right: margin },
    theme: "plain",
    styles: {
      font: "helvetica",
      fontSize: 8.2,
      textColor: [15, 15, 15],
      cellPadding: { top: 1.5, bottom: 1.5, left: 1.5, right: 1.5 },
      lineColor: [210, 210, 210],
      lineWidth: 0.15,
    },
    headStyles: {
      fontStyle: "bold",
      fontSize: 7.5,
      fillColor: [243, 244, 246],
      textColor: [20, 20, 20],
      lineColor: [0, 0, 0],
      lineWidth: { top: 0.35, bottom: 0.35, left: 0, right: 0 },
    },
    columnStyles: {
      0: { cellWidth: 8, halign: "left" },
      1: { cellWidth: 60, halign: "left" },
      2: { cellWidth: 20, halign: "left" },
      3: { cellWidth: 16, halign: "right" },
      4: { cellWidth: 22, halign: "right" },
      5: { cellWidth: 16, halign: "right" },
      6: { cellWidth: 14, halign: "center" },
      7: { cellWidth: 26, halign: "right" },
    },
    head: [
      [
        "SL",
        "DESCRIPTION OF GOODS",
        "HSN/SAC",
        "GST",
        "QTY",
        "RATE",
        "PER",
        "AMOUNT",
      ],
    ],
    body: invoice.lines.map((line) => [
      String(line.slNo),
      line.description,
      line.hsnSac,
      `${line.gstRate}%`,
      line.qty > 0
        ? line.unit === "KGS"
          ? line.qty.toFixed(3)
          : String(line.qty)
        : "",
      line.rate > 0 ? String(line.rate) : "",
      line.unit,
      line.amount.toFixed(2),
    ]),
  });

  y = (doc.lastAutoTable?.finalY ?? y + 60) + 6;

  // TAX BREAKUP Heading
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("TAX BREAKUP", margin, y);

  autoTable(doc, {
    startY: y + 2,
    margin: { left: margin, right: margin },
    theme: "plain",
    styles: {
      font: "helvetica",
      fontSize: 8,
      textColor: [15, 15, 15],
      cellPadding: { top: 1.5, bottom: 1.5, left: 1.5, right: 1.5 },
      lineColor: [210, 210, 210],
      lineWidth: 0.15,
    },
    headStyles: {
      fontStyle: "bold",
      fontSize: 7.5,
      fillColor: [243, 244, 246],
      textColor: [20, 20, 20],
      lineColor: [0, 0, 0],
      lineWidth: { top: 0.35, bottom: 0.35, left: 0, right: 0 },
    },
    columnStyles: {
      0: { halign: "left" },
      1: { halign: "right" },
      2: { halign: "right" },
      3: { halign: "right" },
      4: { halign: "right" },
      5: { halign: "right" },
    },
    head: [
      [
        "Taxable Value",
        "CGST Rate",
        "Amount",
        "SGST Rate",
        "Amount",
        "Total Tax",
      ],
    ],
    body: [
      ...invoice.taxBreakup.map((slab) => [
        slab.taxableValue.toFixed(2),
        `${slab.cgstRate.toFixed(2)}%`,
        slab.cgstAmount.toFixed(2),
        `${slab.sgstRate.toFixed(2)}%`,
        slab.sgstAmount.toFixed(2),
        slab.totalTax.toFixed(2),
      ]),
      [
        {
          content: invoice.subtotal.toFixed(2),
          styles: { fontStyle: "bold" },
        },
        "",
        {
          content: invoice.cgstTotal.toFixed(2),
          styles: { fontStyle: "bold" },
        },
        "",
        {
          content: invoice.sgstTotal.toFixed(2),
          styles: { fontStyle: "bold" },
        },
        {
          content: invoice.totalTax.toFixed(2),
          styles: { fontStyle: "bold" },
        },
      ],
    ],
  });

  y = (doc.lastAutoTable?.finalY ?? y + 30) + 5;

  // Tax Amount in words
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(1);
  doc.line(margin, y - 3, margin, y + 2);
  doc.setFont("helvetica", "italic");
  doc.setFontSize(8);
  doc.text(`Tax Amount (in words): ${invoice.taxAmountWords}`, margin + 3, y);

  // Totals Summary Box (right aligned)
  y += 7;
  const labelX = 132;
  const valueX = pageWidth - margin;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);

  doc.text("Subtotal", labelX, y);
  doc.text(invoice.subtotal.toFixed(2), valueX, y, { align: "right" });
  y += 5;

  doc.text("CGST", labelX, y);
  doc.text(invoice.cgstTotal.toFixed(2), valueX, y, { align: "right" });
  y += 5;

  doc.text("SGST", labelX, y);
  doc.text(invoice.sgstTotal.toFixed(2), valueX, y, { align: "right" });
  y += 5;

  doc.text("Round Off", labelX, y);
  doc.text(invoice.roundOff.toFixed(2), valueX, y, { align: "right" });
  y += 2;

  doc.setLineWidth(0.35);
  doc.line(labelX, y, valueX, y);
  y += 5;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text("Total", labelX, y);
  doc.text(`Rs. ${formatInrPlain(invoice.grandTotal)}`, valueX, y, {
    align: "right",
  });

  // Amount Chargeable in words
  y += 8;
  doc.setLineWidth(1);
  doc.line(margin, y - 3.5, margin, y + 2);
  doc.setFont("helvetica", "italic");
  doc.setFontSize(8.2);
  const amtWordsLines = doc.splitTextToSize(
    `Amount Chargeable (in words): ${invoice.amountWords}`,
    contentWidth - 5
  );
  doc.text(amtWordsLines, margin + 3, y);

  y += amtWordsLines.length * 4 + 6;
  doc.setLineWidth(0.2);
  doc.setDrawColor(190, 190, 190);
  doc.line(margin, y, pageWidth - margin, y);

  // Bank Details & Signatory
  y += 5;
  if (
    invoice.vendor.bankAccountHolder ||
    invoice.vendor.bankName ||
    invoice.vendor.bankAccountNo ||
    invoice.vendor.branchIfsc
  ) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.2);
    doc.text("COMPANY'S BANK DETAILS", margin, y);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    let bankY = y + 4.5;
    if (invoice.vendor.bankAccountHolder) {
      doc.text(
        `A/c Holder's Name : ${invoice.vendor.bankAccountHolder}`,
        margin,
        bankY
      );
      bankY += 4.5;
    }
    if (invoice.vendor.bankName) {
      doc.text(`Bank Name : ${invoice.vendor.bankName}`, margin, bankY);
      bankY += 4.5;
    }
    if (invoice.vendor.bankAccountNo) {
      doc.text(`A/c No. : ${invoice.vendor.bankAccountNo}`, margin, bankY);
      bankY += 4.5;
    }
    if (invoice.vendor.branchIfsc) {
      doc.text(`Branch & IFSC : ${invoice.vendor.branchIfsc}`, margin, bankY);
    }
  }

  doc.setFontSize(7.5);
  doc.setTextColor(100, 100, 100);
  doc.text(
    "School Verification (HM / Secretary)",
    pageWidth - margin,
    y + 2,
    { align: "right" }
  );
  doc.setTextColor(0, 0, 0);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text(
    `For ${invoice.vendor.name.toUpperCase()}`,
    pageWidth - margin,
    y + 18,
    { align: "right" }
  );

  // Footer
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 100, 100);
  doc.text("This is a computer generated invoice.", pageWidth / 2, 281, {
    align: "center",
  });

  const safeBuyer = invoice.buyer.name
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const filename = `Tax-Invoice-${invoice.slNo}-${safeBuyer}-${invoice.invoiceDate}.pdf`;

  return { doc, filename };
}

export function downloadInvoicePdf(invoice: Invoice): void {
  const { doc, filename } = buildInvoicePdfDoc(invoice);
  doc.save(filename);
}

export function downloadMonthlySummaryPdf(
  invoices: Invoice[],
  subtitle = "All Monthly Bills Register"
): void {
  if (invoices.length === 0) return;

  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  }) as DocWithAutoTable;

  const pageWidth = 297;
  const margin = 12;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("PM POSHAN / MID-DAY MEAL — BILLS SUMMARY REGISTER", pageWidth / 2, 16, {
    align: "center",
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(
    `${subtitle}  •  Generated on ${new Date().toISOString().slice(0, 10)}`,
    pageWidth / 2,
    22,
    { align: "center" }
  );

  let totalC15 = 0;
  let totalC68 = 0;
  let totalRice = 0;
  let totalAmount = 0;

  const bodyRows = invoices.map((inv) => {
    const activeFactor = inv.status === "CANCELLED" ? 0 : 1;
    const c15 = inv.totalStudents1To5 ?? 0;
    const c68 = inv.totalStudents6To8 ?? 0;
    const rice = inv.riceQtyKg ?? 0;

    totalC15 += c15 * activeFactor;
    totalC68 += c68 * activeFactor;
    totalRice += rice * activeFactor;
    totalAmount += inv.grandTotal * activeFactor;

    return [
      `#${inv.slNo}`,
      inv.invoiceDate,
      inv.billingMonth,
      inv.buyer.name,
      inv.vendor.name,
      c15.toLocaleString("en-IN"),
      c68.toLocaleString("en-IN"),
      rice.toFixed(3),
      formatInrPlain(inv.grandTotal),
      inv.status,
      inv.passedAmountNote ?? "",
    ];
  });

  autoTable(doc, {
    startY: 27,
    margin: { left: margin, right: margin },
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 8,
      textColor: [20, 20, 20],
      cellPadding: 1.8,
    },
    headStyles: {
      fillColor: [5, 150, 105],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7.5,
    },
    columnStyles: {
      0: { cellWidth: 14 },
      1: { cellWidth: 21 },
      2: { cellWidth: 26 },
      3: { cellWidth: 46 },
      4: { cellWidth: 42 },
      5: { cellWidth: 17, halign: "right" },
      6: { cellWidth: 17, halign: "right" },
      7: { cellWidth: 18, halign: "right" },
      8: { cellWidth: 24, halign: "right" },
      9: { cellWidth: 18, halign: "center" },
      10: { cellWidth: 30 },
    },
    head: [
      [
        "Bill #",
        "Date",
        "Month",
        "School",
        "Supplier",
        "1-5 Meals",
        "6-8 Meals",
        "Rice (kg)",
        "Amount (Rs.)",
        "Status",
        "Note",
      ],
    ],
    body: [
      ...bodyRows,
      [
        { content: "TOTAL", styles: { fontStyle: "bold" } },
        "",
        `${invoices.length} bills`,
        "",
        "",
        {
          content: totalC15.toLocaleString("en-IN"),
          styles: { fontStyle: "bold", halign: "right" },
        },
        {
          content: totalC68.toLocaleString("en-IN"),
          styles: { fontStyle: "bold", halign: "right" },
        },
        {
          content: totalRice.toFixed(3),
          styles: { fontStyle: "bold", halign: "right" },
        },
        {
          content: `Rs. ${formatInrPlain(totalAmount)}`,
          styles: { fontStyle: "bold", halign: "right" },
        },
        "",
        "",
      ],
    ],
  });

  doc.save(`MDM-Bills-Summary-${new Date().toISOString().slice(0, 10)}.pdf`);
}

export async function shareInvoiceOnWhatsApp(
  invoice: Invoice
): Promise<"shared" | "whatsapp" | "cancelled"> {
  const summaryLines = [
    `*PM POSHAN / MDM Tax Bill #${invoice.slNo}*`,
    `School: ${invoice.buyer.name}`,
    `Month: ${invoice.billingMonth} (${invoice.periodLabel})`,
    `Supplier: ${invoice.vendor.name}`,
    `Total Amount: Rs. ${formatInrPlain(invoice.grandTotal)}`,
    `Status: ${invoice.status}`,
  ];
  const shareText = summaryLines.join("\n");

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      const { doc, filename } = buildInvoicePdfDoc(invoice);
      const pdfBlob = doc.output("blob");
      const pdfFile = new File([pdfBlob], filename, {
        type: "application/pdf",
      });

      if (
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [pdfFile] })
      ) {
        await navigator.share({
          title: `MDM Bill #${invoice.slNo} - ${invoice.buyer.name}`,
          text: shareText,
          files: [pdfFile],
        });
        return "shared";
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return "cancelled";
      }
      // Fall through to WhatsApp deep-link below
    }
  }

  if (typeof window !== "undefined") {
    const waUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  }
  return "whatsapp";
}
