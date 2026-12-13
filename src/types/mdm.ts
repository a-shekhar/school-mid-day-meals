export type Weekday = "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT";
export type NormWeekday = Weekday | "ALL";
export type ClassGroup = "1_5" | "6_8";
export type CalculationMode = "ATTENDANCE_TO_BILL" | "BUDGET_TO_ATTENDANCE";
export type BudgetAllocationMode = "COMBINED" | "SEPARATE";
export type SeparateBudgetBillPreference = "COMBINED_BILL" | "TWO_BILLS";
export type WeekdayDistributionMode = "CALENDAR" | "EQUAL";
export type InvoiceStatus = "DRAFT" | "ISSUED" | "PAID" | "CANCELLED";

export type WeekdayAttendanceMap = Record<
  Weekday,
  { c15: number; c68: number }
>;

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
  isActive?: boolean;
  deletedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface VendorInput {
  name: string;
  address?: string;
  gstin?: string;
  stateName?: string;
  stateCode?: string;
  bankAccountHolder?: string;
  bankName?: string;
  bankAccountNo?: string;
  branchIfsc?: string;
  mobile?: string;
  invoicePrefix?: string;
}

export type SchoolType = "INDIVIDUAL" | "KMS_BLOCK";

export interface School {
  id: string;
  name: string;
  udiseCode: string;
  blockName: string;
  district: string;
  schoolType: SchoolType;
  headmasterName: string;
  secretaryName: string;
  enrolled1To5: number;
  enrolled6To8: number;
  isActive?: boolean;
  deletedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface SchoolInput {
  name: string;
  udiseCode?: string;
  blockName: string;
  district: string;
  schoolType: SchoolType;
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
  isGovtSupplied?: boolean;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface MdmItemInput {
  id?: string;
  slNo?: number;
  name: string;
  hindiName?: string;
  hsnSac?: string;
  unit: "KGS" | "PCS";
  gstRate: number;
  defaultRate: number;
  isGovtSupplied?: boolean;
}

export type RateSource =
  | "CUSTOM_BILL"
  | "VENDOR_MONTH"
  | "VENDOR_DEFAULT"
  | "GLOBAL_MONTH"
  | "GLOBAL_DEFAULT";

export interface ItemRateOverride {
  id: string;
  vendorId: string | null;
  itemId: string;
  yearMonth: string; // "" for standing vendor default, or YYYY-MM
  rate: number;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ItemRateOverrideEntryInput {
  itemId: string;
  rate: number | null; // null deletes override at that scope
  notes?: string;
}

export interface ResolvedItemRate {
  itemId: string;
  rate: number;
  source: RateSource;
  baseRate: number;
  baseSource: Exclude<RateSource, "CUSTOM_BILL">;
}

export interface MenuNormRule {
  id: string;
  weekday: NormWeekday;
  itemId: string;
  gramsOrQty1To5: number; // grams per student (or pcs if unit is PCS)
  gramsOrQty6To8: number;
  unit: "G" | "PCS";
  createdAt?: string;
  updatedAt?: string;
}

export interface MenuNormRuleInput {
  id?: string;
  weekday: NormWeekday;
  itemId: string;
  gramsOrQty1To5: number;
  gramsOrQty6To8: number;
  unit: "G" | "PCS";
}

export interface MonthlyAttendanceEntry {
  id?: string;
  schoolId: string;
  yearMonth: string; // YYYY-MM
  students1To5: number;
  students6To8: number;
  createdAt?: string;
  updatedAt?: string;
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
  yearMonth?: string; // YYYY-MM
  billingMonth: string; // e.g., "September 2026"
  periodLabel: string; // e.g., "Monthly • 01–30 Sep 2026"
  status: InvoiceStatus;
  calculationMode?: CalculationMode;
  targetBudget?: number;
  remainingBalance?: number;
  totalStudents1To5?: number;
  totalStudents6To8?: number;
  riceQtyKg?: number;
  includeRiceInBill?: boolean;
  weekdaySplit?: WeekdayAttendanceMap;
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
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateInvoiceInput {
  vendorId: string;
  schoolId: string;
  yearMonth?: string;
  invoiceDate?: string;
  billingMonth: string;
  periodLabel: string;
  status?: Extract<InvoiceStatus, "DRAFT" | "ISSUED">;
  lines: InvoiceLine[];
  calculationMode?: CalculationMode;
  targetBudget?: number;
  remainingBalance?: number;
  totalStudents1To5?: number;
  totalStudents6To8?: number;
  riceQtyKg?: number;
  includeRiceInBill?: boolean;
  weekdaySplit?: WeekdayAttendanceMap;
  passedAmountNote?: string;
}
