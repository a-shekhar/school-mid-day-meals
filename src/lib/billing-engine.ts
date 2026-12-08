import Decimal from "decimal.js";
import type {
  AttendanceLog,
  InvoiceLine,
  MdmItem,
  MenuNormRule,
  TaxSlabBreakup,
} from "@/types/mdm";

const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];

const TENS = [
  "",
  "",
  "Twenty",
  "Thirty",
  "Forty",
  "Fifty",
  "Sixty",
  "Seventy",
  "Eighty",
  "Ninety",
];

function twoDigitWords(n: number): string {
  if (n === 0) return "";
  if (n < 20) return ONES[n];
  const ten = Math.floor(n / 10);
  const one = n % 10;
  return one > 0 ? `${TENS[ten]} ${ONES[one]}` : TENS[ten];
}

function integerToIndianWords(num: number): string {
  if (num === 0) return "Zero";
  let n = Math.floor(Math.abs(num));
  const parts: string[] = [];

  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  if (crore > 0) parts.push(`${integerToIndianWords(crore)} Crore`);

  const lakh = Math.floor(n / 100000);
  n %= 100000;
  if (lakh > 0) parts.push(`${twoDigitWords(lakh)} Lakh`);

  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (thousand > 0) parts.push(`${twoDigitWords(thousand)} Thousand`);

  const hundred = Math.floor(n / 100);
  n %= 100;
  if (hundred > 0) parts.push(`${ONES[hundred]} Hundred`);

  if (n > 0) parts.push(twoDigitWords(n));

  return parts.join(" ").trim();
}

export function formatInrWords(amount: number): string {
  const fixed = new Decimal(amount).toFixed(2);
  const [rupeeStr, paiseStr] = fixed.split(".");
  const rupees = Number(rupeeStr);
  const paise = Number(paiseStr);

  const rupeeWords = `${integerToIndianWords(rupees)} Rupees`;
  if (paise > 0) {
    return `INR ${rupeeWords} and ${twoDigitWords(paise)} Paise Only`;
  }
  return `INR ${rupeeWords} Only`;
}

export function formatInrCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Computes monthly item quantities from daily attendance logs and govt menu norms.
 * Formula: sum over days of ((students_1_5 * norm_1_5) + (students_6_8 * norm_6_8)) / 1000 (for KGS)
 */
export function calculateLinesFromAttendance(
  logs: AttendanceLog[],
  norms: MenuNormRule[],
  items: MdmItem[],
  customRates?: Record<string, number>
): InvoiceLine[] {
  const activeLogs = logs.filter((l) => !l.isHoliday);

  return items.map((item) => {
    let totalQty = new Decimal(0);

    for (const log of activeLogs) {
      const matchingRules = norms.filter(
        (rule) =>
          rule.itemId === item.id &&
          (rule.weekday === "ALL" || rule.weekday === log.weekday)
      );

      for (const rule of matchingRules) {
        const q1 = new Decimal(log.students1To5).mul(rule.gramsOrQty1To5);
        const q2 = new Decimal(log.students6To8).mul(rule.gramsOrQty6To8);
        const dayTotal = q1.plus(q2);
        const converted =
          rule.unit === "G" ? dayTotal.div(1000) : dayTotal;
        totalQty = totalQty.plus(converted);
      }
    }

    const roundedQty = Number(totalQty.toFixed(item.unit === "KGS" ? 3 : 0));
    const rate = customRates?.[item.id] ?? item.defaultRate;
    const amount = Number(new Decimal(roundedQty).mul(rate).toFixed(2));

    return {
      slNo: item.slNo,
      itemId: item.id,
      description: item.name,
      hsnSac: item.hsnSac,
      gstRate: item.gstRate,
      qty: roundedQty,
      rate,
      unit: item.unit,
      amount,
    };
  });
}

export function calculateInvoiceSummary(lines: InvoiceLine[]) {
  const slabMap = new Map<number, Decimal>();

  let subtotal = new Decimal(0);
  for (const line of lines) {
    const lineAmt = new Decimal(line.amount);
    subtotal = subtotal.plus(lineAmt);
    const prev = slabMap.get(line.gstRate) ?? new Decimal(0);
    slabMap.set(line.gstRate, prev.plus(lineAmt));
  }

  const taxBreakup: TaxSlabBreakup[] = Array.from(slabMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([gstRate, taxable]) => {
      const halfRate = new Decimal(gstRate).div(2);
      const cgstAmount = taxable.mul(halfRate).div(100).toDecimalPlaces(2);
      const sgstAmount = taxable.mul(halfRate).div(100).toDecimalPlaces(2);
      const totalTax = cgstAmount.plus(sgstAmount);

      return {
        gstRate,
        taxableValue: Number(taxable.toFixed(2)),
        cgstRate: Number(halfRate.toFixed(2)),
        cgstAmount: Number(cgstAmount.toFixed(2)),
        sgstRate: Number(halfRate.toFixed(2)),
        sgstAmount: Number(sgstAmount.toFixed(2)),
        totalTax: Number(totalTax.toFixed(2)),
      };
    });

  const cgstTotal = taxBreakup.reduce(
    (acc, row) => acc.plus(row.cgstAmount),
    new Decimal(0)
  );
  const sgstTotal = taxBreakup.reduce(
    (acc, row) => acc.plus(row.sgstAmount),
    new Decimal(0)
  );
  const totalTax = cgstTotal.plus(sgstTotal);
  const grossTotal = subtotal.plus(totalTax);
  const grandTotal = grossTotal.toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
  const roundOff = grandTotal.minus(grossTotal);

  return {
    taxBreakup,
    subtotal: Number(subtotal.toFixed(2)),
    cgstTotal: Number(cgstTotal.toFixed(2)),
    sgstTotal: Number(sgstTotal.toFixed(2)),
    totalTax: Number(totalTax.toFixed(2)),
    roundOff: Number(roundOff.toFixed(2)),
    grandTotal: Number(grandTotal.toFixed(2)),
    taxAmountWords: formatInrWords(Number(totalTax.toFixed(2))),
    amountWords: formatInrWords(Number(grandTotal.toFixed(2))),
  };
}
