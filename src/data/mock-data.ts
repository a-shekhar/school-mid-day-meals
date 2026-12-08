import type {
  AttendanceLog,
  Invoice,
  MdmItem,
  MenuNormRule,
  School,
  Vendor,
} from "@/types/mdm";
import {
  calculateInvoiceSummary,
  calculateLinesFromAttendance,
} from "@/lib/billing-engine";

export const MOCK_VENDORS: Vendor[] = [
  {
    id: "v-upasna",
    name: "UPASNA GENERAL & KIRANA STORE",
    address: "KANGAALI MADAL, BLDAUR, BELDOUR, Khagaria, Bihar, 852161",
    gstin: "10BYXPK8798K1ZD",
    stateName: "Bihar",
    stateCode: "10",
    bankAccountHolder: "UPASNA GENERAL AND KIRANA STORE",
    bankName: "State Bank of India",
    bankAccountNo: "45525658299",
    branchIfsc: "SBIN0017134",
    mobile: "9835012345",
    invoicePrefix: "UGK/26-27/",
  },
  {
    id: "v-sindhu",
    name: "ROYAL SINDHU TRADERS",
    address: "Rupni, Karuamor, Chautham, Khagaria (Bihar) 851201",
    gstin: "10DVSPK9986D1Z1",
    stateName: "Bihar",
    stateCode: "10",
    bankAccountHolder: "Royal Sindhu Traders",
    bankName: "Axis Bank Khagaria",
    bankAccountNo: "923020008613583",
    branchIfsc: "UTIB0002844",
    mobile: "9709440471",
    invoicePrefix: "RST/26-27/",
  },
];

export const MOCK_SCHOOLS: School[] = [
  {
    id: "s-kms-beldour",
    name: "KMS BELDOUR",
    udiseCode: "10210400001",
    blockName: "Beldour",
    district: "Khagaria",
    schoolType: "KMS_BLOCK",
    headmasterName: "Block MDM Coordinator",
    secretaryName: "KMS Monitoring Committee",
    enrolled1To5: 380,
    enrolled6To8: 260,
  },
  {
    id: "s-lalgol-basa",
    name: "MS LALGOL BASA",
    udiseCode: "10210401802",
    blockName: "Beldour",
    district: "Khagaria",
    schoolType: "INDIVIDUAL",
    headmasterName: "प्रधानाध्यापक, म.वि. लालगोलबासा",
    secretaryName: "उषा कुमारी (सचिव, वि.शि.स.)",
    enrolled1To5: 142,
    enrolled6To8: 98,
  },
  {
    id: "s-kangaali-madal",
    name: "PS KANGAALI MADAL",
    udiseCode: "10210402105",
    blockName: "Beldour",
    district: "Khagaria",
    schoolType: "INDIVIDUAL",
    headmasterName: "रमेश कुमार यादव",
    secretaryName: "सुनीता देवी",
    enrolled1To5: 165,
    enrolled6To8: 0,
  },
  {
    id: "s-chautham",
    name: "UMS CHAUTHAM",
    udiseCode: "10210500904",
    blockName: "Chautham",
    district: "Khagaria",
    schoolType: "INDIVIDUAL",
    headmasterName: "संजय कुमार सिंह",
    secretaryName: "मीना कुमारी",
    enrolled1To5: 210,
    enrolled6To8: 145,
  },
];

export const MOCK_ITEMS: MdmItem[] = [
  { id: "i-pulses", slNo: 1, name: "MIX PULSES", hindiName: "दाल (मिक्स)", hsnSac: "0713", unit: "KGS", gstRate: 0, defaultRate: 120 },
  { id: "i-chana", slNo: 2, name: "CHANA", hindiName: "लाल चना", hsnSac: "0713", unit: "KGS", gstRate: 0, defaultRate: 70 },
  { id: "i-soya", slNo: 3, name: "SOYABEAN CHUNKS", hindiName: "सोयाबीन बड़ी", hsnSac: "2106100", unit: "KGS", gstRate: 5, defaultRate: 105 },
  { id: "i-potato", slNo: 4, name: "POTATO", hindiName: "आलू", hsnSac: "0701", unit: "KGS", gstRate: 0, defaultRate: 20 },
  { id: "i-onion", slNo: 5, name: "ONION", hindiName: "प्याज", hsnSac: "704", unit: "KGS", gstRate: 0, defaultRate: 20 },
  { id: "i-veg", slNo: 6, name: "GREEN VEGETABLE", hindiName: "हरी मौसमी सब्जी", hsnSac: "0704", unit: "KGS", gstRate: 0, defaultRate: 25 },
  { id: "i-oil", slNo: 7, name: "MUSTARD OIL", hindiName: "सरसों तेल", hsnSac: "1514912", unit: "KGS", gstRate: 5, defaultRate: 152 },
  { id: "i-salt", slNo: 8, name: "SALT", hindiName: "नमक", hsnSac: "910", unit: "KGS", gstRate: 0, defaultRate: 20 },
  { id: "i-egg", slNo: 9, name: "EGG/FRUIT", hindiName: "अंडा / मौसमी फल", hsnSac: "0704", unit: "PCS", gstRate: 0, defaultRate: 6 },
  { id: "i-fuel", slNo: 10, name: "LPG/LOG WOOD", hindiName: "रसोई गैस / जलावन", hsnSac: "4401", unit: "KGS", gstRate: 0, defaultRate: 15 },
  { id: "i-spice", slNo: 11, name: "SPICE", hindiName: "मसाला", hsnSac: "0910", unit: "KGS", gstRate: 0, defaultRate: 200 },
];

/**
 * Bihar Government PM POSHAN Weekly Menu Norms (per student per day)
 * Directly matches the wall chart: Class 1-5 vs Class 6-8 (Mon-Sat) + Daily Staples
 */
export const MOCK_MENU_NORMS: MenuNormRule[] = [
  // MONDAY: Dal (20g / 30g), Green Veg (50g / 75g)
  { id: "n-mon-dal", weekday: "MON", itemId: "i-pulses", gramsOrQty1To5: 20, gramsOrQty6To8: 30, unit: "G" },
  { id: "n-mon-veg", weekday: "MON", itemId: "i-veg", gramsOrQty1To5: 50, gramsOrQty6To8: 75, unit: "G" },

  // TUESDAY: Soyabean (30g / 50g), Potato (10g / 25g)
  { id: "n-tue-soya", weekday: "TUE", itemId: "i-soya", gramsOrQty1To5: 30, gramsOrQty6To8: 50, unit: "G" },
  { id: "n-tue-pot", weekday: "TUE", itemId: "i-potato", gramsOrQty1To5: 10, gramsOrQty6To8: 25, unit: "G" },

  // WEDNESDAY: Lal Chana (40g / 60g), Potato (10g / 15g)
  { id: "n-wed-chana", weekday: "WED", itemId: "i-chana", gramsOrQty1To5: 40, gramsOrQty6To8: 60, unit: "G" },
  { id: "n-wed-pot", weekday: "WED", itemId: "i-potato", gramsOrQty1To5: 10, gramsOrQty6To8: 15, unit: "G" },

  // THURSDAY: Dal (20g / 30g), Green Veg (50g / 75g)
  { id: "n-thu-dal", weekday: "THU", itemId: "i-pulses", gramsOrQty1To5: 20, gramsOrQty6To8: 30, unit: "G" },
  { id: "n-thu-veg", weekday: "THU", itemId: "i-veg", gramsOrQty1To5: 50, gramsOrQty6To8: 75, unit: "G" },

  // FRIDAY: Lal Chana (40g / 60g), Potato (10g / 15g), Egg/Fruit (1 / 1)
  { id: "n-fri-chana", weekday: "FRI", itemId: "i-chana", gramsOrQty1To5: 40, gramsOrQty6To8: 60, unit: "G" },
  { id: "n-fri-pot", weekday: "FRI", itemId: "i-potato", gramsOrQty1To5: 10, gramsOrQty6To8: 15, unit: "G" },
  { id: "n-fri-egg", weekday: "FRI", itemId: "i-egg", gramsOrQty1To5: 1, gramsOrQty6To8: 1, unit: "PCS" },

  // SATURDAY: Green Veg (20g / 30g), Potato (50g / 75g)
  { id: "n-sat-veg", weekday: "SAT", itemId: "i-veg", gramsOrQty1To5: 20, gramsOrQty6To8: 30, unit: "G" },
  { id: "n-sat-pot", weekday: "SAT", itemId: "i-potato", gramsOrQty1To5: 50, gramsOrQty6To8: 75, unit: "G" },

  // DAILY STAPLES (Every active school day)
  { id: "n-all-onion", weekday: "ALL", itemId: "i-onion", gramsOrQty1To5: 5, gramsOrQty6To8: 7.5, unit: "G" },
  { id: "n-all-oil", weekday: "ALL", itemId: "i-oil", gramsOrQty1To5: 5, gramsOrQty6To8: 7.5, unit: "G" },
  { id: "n-all-salt", weekday: "ALL", itemId: "i-salt", gramsOrQty1To5: 3, gramsOrQty6To8: 4.5, unit: "G" },
  { id: "n-all-fuel", weekday: "ALL", itemId: "i-fuel", gramsOrQty1To5: 80, gramsOrQty6To8: 120, unit: "G" },
  { id: "n-all-spice", weekday: "ALL", itemId: "i-spice", gramsOrQty1To5: 2.5, gramsOrQty6To8: 3.75, unit: "G" },
];

export const MOCK_ATTENDANCE_LOGS: AttendanceLog[] = [
  { id: "a-1", schoolId: "s-lalgol-basa", date: "2026-09-01", weekday: "TUE", students1To5: 118, students6To8: 82, isHoliday: false },
  { id: "a-2", schoolId: "s-lalgol-basa", date: "2026-09-02", weekday: "WED", students1To5: 121, students6To8: 84, isHoliday: false },
  { id: "a-3", schoolId: "s-lalgol-basa", date: "2026-09-03", weekday: "THU", students1To5: 115, students6To8: 79, isHoliday: false },
  { id: "a-4", schoolId: "s-lalgol-basa", date: "2026-09-04", weekday: "FRI", students1To5: 128, students6To8: 88, isHoliday: false },
  { id: "a-5", schoolId: "s-lalgol-basa", date: "2026-09-05", weekday: "SAT", students1To5: 110, students6To8: 75, isHoliday: false },
  { id: "a-6", schoolId: "s-lalgol-basa", date: "2026-09-07", weekday: "MON", students1To5: 124, students6To8: 85, isHoliday: false },
  { id: "a-7", schoolId: "s-lalgol-basa", date: "2026-09-08", weekday: "TUE", students1To5: 119, students6To8: 81, isHoliday: false },
  { id: "a-8", schoolId: "s-lalgol-basa", date: "2026-09-09", weekday: "WED", students1To5: 122, students6To8: 86, isHoliday: false },
  { id: "a-9", schoolId: "s-lalgol-basa", date: "2026-09-10", weekday: "THU", students1To5: 120, students6To8: 83, isHoliday: false },
  { id: "a-10", schoolId: "s-lalgol-basa", date: "2026-09-11", weekday: "FRI", students1To5: 131, students6To8: 90, isHoliday: false },
  { id: "a-11", schoolId: "s-lalgol-basa", date: "2026-09-12", weekday: "SAT", students1To5: 112, students6To8: 74, isHoliday: false },
  { id: "a-12", schoolId: "s-lalgol-basa", date: "2026-09-14", weekday: "MON", students1To5: 125, students6To8: 87, isHoliday: false },
];

const kmsLines = [
  { slNo: 1, itemId: "i-pulses", description: "MIX PULSES", hsnSac: "0713", gstRate: 0, qty: 180.627, rate: 120, unit: "KGS", amount: 21675.24 },
  { slNo: 2, itemId: "i-chana", description: "CHANA", hsnSac: "0713", gstRate: 0, qty: 84.504, rate: 70, unit: "KGS", amount: 5915.28 },
  { slNo: 3, itemId: "i-soya", description: "SOYABEAN CHUNKS", hsnSac: "2106100", gstRate: 5, qty: 56.336, rate: 105, unit: "KGS", amount: 5915.28 },
  { slNo: 4, itemId: "i-potato", description: "POTATO", hsnSac: "0701", gstRate: 0, qty: 352.1, rate: 20, unit: "KGS", amount: 7042.0 },
  { slNo: 5, itemId: "i-onion", description: "ONION", hsnSac: "704", gstRate: 0, qty: 70.42, rate: 20, unit: "KGS", amount: 1408.4 },
  { slNo: 6, itemId: "i-veg", description: "GREEN VEGETABLE", hsnSac: "0704", gstRate: 0, qty: 450.688, rate: 25, unit: "KGS", amount: 11267.2 },
  { slNo: 7, itemId: "i-oil", description: "MUSTARD OIL", hsnSac: "1514912", gstRate: 5, qty: 70.596, rate: 152, unit: "KGS", amount: 10730.59 },
  { slNo: 8, itemId: "i-salt", description: "SALT", hsnSac: "910", gstRate: 0, qty: 39.71, rate: 20, unit: "KGS", amount: 794.2 },
  { slNo: 9, itemId: "i-egg", description: "EGG/FRUIT", hsnSac: "0704", gstRate: 0, qty: 0, rate: 0, unit: "", amount: 5375.0 },
  { slNo: 10, itemId: "i-fuel", description: "LPG/LOG WOOD", hsnSac: "4401", gstRate: 0, qty: 1408.4, rate: 15, unit: "KGS", amount: 21126.0 },
  { slNo: 11, itemId: "i-spice", description: "SPICE", hsnSac: "0910", gstRate: 0, qty: 43.915, rate: 200, unit: "KGS", amount: 8783.0 },
];

const lalgolLines = [
  { slNo: 1, itemId: "i-pulses", description: "MIX PULSES", hsnSac: "0713", gstRate: 0, qty: 2.206, rate: 120, unit: "KGS", amount: 264.72 },
  { slNo: 2, itemId: "i-chana", description: "CHANA", hsnSac: "0713", gstRate: 0, qty: 1.032, rate: 70, unit: "KGS", amount: 72.24 },
  { slNo: 3, itemId: "i-soya", description: "SOYABEAN CHUNKS", hsnSac: "2106100", gstRate: 5, qty: 0.688, rate: 105, unit: "KGS", amount: 72.24 },
  { slNo: 4, itemId: "i-potato", description: "POTATO", hsnSac: "0701", gstRate: 0, qty: 4.3, rate: 20, unit: "KGS", amount: 86.0 },
  { slNo: 5, itemId: "i-onion", description: "ONION", hsnSac: "704", gstRate: 0, qty: 0.86, rate: 20, unit: "KGS", amount: 17.2 },
  { slNo: 6, itemId: "i-veg", description: "GREEN VEGETABLE", hsnSac: "0704", gstRate: 0, qty: 5.504, rate: 25, unit: "KGS", amount: 137.6 },
  { slNo: 7, itemId: "i-oil", description: "MUSTARD OIL", hsnSac: "1514912", gstRate: 5, qty: 0.862, rate: 152, unit: "KGS", amount: 131.02 },
  { slNo: 8, itemId: "i-salt", description: "SALT", hsnSac: "910", gstRate: 0, qty: 0.495, rate: 20, unit: "KGS", amount: 9.9 },
  { slNo: 9, itemId: "i-egg", description: "EGG/FRUIT", hsnSac: "0704", gstRate: 0, qty: 0, rate: 0, unit: "", amount: 0.0 },
  { slNo: 10, itemId: "i-fuel", description: "LPG/LOG WOOD", hsnSac: "4401", gstRate: 0, qty: 17.2, rate: 15, unit: "KGS", amount: 258.0 },
  { slNo: 11, itemId: "i-spice", description: "SPICE", hsnSac: "0910", gstRate: 0, qty: 0.535, rate: 200, unit: "KGS", amount: 107.0 },
];

const chauthamLines = [
  { slNo: 1, itemId: "i-pulses", description: "MIX PULSES", hsnSac: "0713", gstRate: 0, qty: 42.15, rate: 120, unit: "KGS", amount: 5058.0 },
  { slNo: 2, itemId: "i-chana", description: "CHANA", hsnSac: "0713", gstRate: 0, qty: 24.4, rate: 70, unit: "KGS", amount: 1708.0 },
  { slNo: 3, itemId: "i-soya", description: "SOYABEAN CHUNKS", hsnSac: "2106100", gstRate: 5, qty: 18.2, rate: 105, unit: "KGS", amount: 1911.0 },
  { slNo: 4, itemId: "i-potato", description: "POTATO", hsnSac: "0701", gstRate: 0, qty: 92.5, rate: 20, unit: "KGS", amount: 1850.0 },
  { slNo: 5, itemId: "i-onion", description: "ONION", hsnSac: "704", gstRate: 0, qty: 16.5, rate: 20, unit: "KGS", amount: 330.0 },
  { slNo: 6, itemId: "i-veg", description: "GREEN VEGETABLE", hsnSac: "0704", gstRate: 0, qty: 112.0, rate: 25, unit: "KGS", amount: 2800.0 },
  { slNo: 7, itemId: "i-oil", description: "MUSTARD OIL", hsnSac: "1514912", gstRate: 5, qty: 16.5, rate: 152, unit: "KGS", amount: 2508.0 },
  { slNo: 8, itemId: "i-salt", description: "SALT", hsnSac: "910", gstRate: 0, qty: 9.8, rate: 20, unit: "KGS", amount: 196.0 },
  { slNo: 9, itemId: "i-egg", description: "EGG/FRUIT", hsnSac: "0704", gstRate: 0, qty: 210, rate: 6, unit: "PCS", amount: 1260.0 },
  { slNo: 10, itemId: "i-fuel", description: "LPG/LOG WOOD", hsnSac: "4401", gstRate: 0, qty: 320.0, rate: 15, unit: "KGS", amount: 4800.0 },
  { slNo: 11, itemId: "i-spice", description: "SPICE", hsnSac: "0910", gstRate: 0, qty: 8.2, rate: 200, unit: "KGS", amount: 1640.0 },
];

const lalgolWeek1Lines = calculateLinesFromAttendance(
  MOCK_ATTENDANCE_LOGS.slice(0, 5),
  MOCK_MENU_NORMS,
  MOCK_ITEMS
);

export const MOCK_INVOICES: Invoice[] = [
  {
    id: "inv-kms-sep-2026",
    slNo: 1,
    invoiceDate: "2026-09-30",
    billingCycle: "MONTHLY",
    billingMonth: "September 2026",
    periodLabel: "Monthly • 01–30 Sep 2026",
    status: "ISSUED",
    vendor: MOCK_VENDORS[0],
    buyer: MOCK_SCHOOLS[0],
    lines: kmsLines,
    ...calculateInvoiceSummary(kmsLines),
  },
  {
    id: "inv-lalgol-jun-2026",
    slNo: 10,
    invoiceDate: "2026-06-30",
    billingCycle: "MONTHLY",
    billingMonth: "June 2026",
    periodLabel: "Monthly • 01–30 Jun 2026",
    status: "PAID",
    vendor: MOCK_VENDORS[0],
    buyer: MOCK_SCHOOLS[1],
    lines: lalgolLines,
    ...calculateInvoiceSummary(lalgolLines),
    passedAmountNote: "Passed for Rs. 1166=00 (Paid & Cancelled)",
  },
  {
    id: "inv-lalgol-sep-w1-2026",
    slNo: 11,
    invoiceDate: "2026-09-05",
    billingCycle: "WEEKLY",
    billingMonth: "September 2026",
    periodLabel: "Weekly (W1) • 01–05 Sep 2026",
    status: "ISSUED",
    vendor: MOCK_VENDORS[0],
    buyer: MOCK_SCHOOLS[1],
    lines: lalgolWeek1Lines,
    ...calculateInvoiceSummary(lalgolWeek1Lines),
  },
  {
    id: "inv-chautham-sep-2026",
    slNo: 371,
    invoiceDate: "2026-09-30",
    billingCycle: "MONTHLY",
    billingMonth: "September 2026",
    periodLabel: "Monthly • 01–30 Sep 2026",
    status: "DRAFT",
    vendor: MOCK_VENDORS[1],
    buyer: MOCK_SCHOOLS[3],
    lines: chauthamLines,
    ...calculateInvoiceSummary(chauthamLines),
  },
];
