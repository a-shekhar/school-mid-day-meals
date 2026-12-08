export type Weekday = "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT";
export type NormWeekday = Weekday | "ALL";
export type ClassGroup = "1_5" | "6_8";
export type BillingCycle = "MONTHLY" | "WEEKLY";
export type InvoiceStatus = "DRAFT" | "ISSUED" | "PAID" | "CANCELLED";

export interface Vendor {
  id: string;
  name: string;
  address: string;
  gstin: string;
  stateName: string;
  stateCode: string;
  bankAccountHolder: string;
  bankName: string;
  bankAccountNo: string;
  branchIfsc: string;
  mobile?: string;
  invoicePrefix: string;
}

export interface School {
  id: string;
  name: string;
  udiseCode: string;
  blockName: string;
  district: string;
  schoolType: "INDIVIDUAL" | "KMS_BLOCK";
  headmasterName: string;
  secretaryName: string;
  enrolled1To5: number;
  enrolled6To8: number;
}

export interface MdmItem {
  id: string;
  slNo: number;
  name: string;
  hindiName: string;
  hsnSac: string;
  unit: "KGS" | "PCS";
  gstRate: number; // 0 or 5
  defaultRate: number;
}

export interface MenuNormRule {
  id: string;
  weekday: NormWeekday;
  itemId: string;
  gramsOrQty1To5: number; // grams per student (or pcs if unit is PCS)
  gramsOrQty6To8: number;
  unit: "G" | "PCS";
}

export interface AttendanceLog {
  id: string;
  schoolId: string;
  date: string; // YYYY-MM-DD
  weekday: Weekday;
  students1To5: number;
  students6To8: number;
  isHoliday: boolean;
}

export interface InvoiceLine {
  slNo: number;
  itemId: string;
  description: string;
  hsnSac: string;
  gstRate: number;
  qty: number; // 3 decimals for KGS
  rate: number;
  unit: string;
  amount: number; // qty * rate rounded to 2 decimals
}

export interface TaxSlabBreakup {
  gstRate: number;
  taxableValue: number;
  cgstRate: number;
  cgstAmount: number;
  sgstRate: number;
  sgstAmount: number;
  totalTax: number;
}

export interface Invoice {
  id: string;
  slNo: number;
  invoiceDate: string;
  billingCycle: BillingCycle;
  billingMonth: string; // e.g., "September 2026"
  periodLabel: string; // e.g., "01–30 Sep 2026" or "Week 1 (01–05 Sep 2026)"
  status: InvoiceStatus;
  vendor: Vendor;
  buyer: School;
  lines: InvoiceLine[];
  taxBreakup: TaxSlabBreakup[];
  subtotal: number;
  cgstTotal: number;
  sgstTotal: number;
  totalTax: number;
  roundOff: number;
  grandTotal: number;
  taxAmountWords: string;
  amountWords: string;
  passedAmountNote?: string;
}
