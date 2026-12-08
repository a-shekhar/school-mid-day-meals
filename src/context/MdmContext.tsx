"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  MOCK_ATTENDANCE_LOGS,
  MOCK_INVOICES,
  MOCK_ITEMS,
  MOCK_MENU_NORMS,
  MOCK_SCHOOLS,
  MOCK_VENDORS,
} from "@/data/mock-data";
import { calculateInvoiceSummary } from "@/lib/billing-engine";
import type {
  AttendanceLog,
  BillingCycle,
  Invoice,
  InvoiceLine,
  InvoiceStatus,
  MdmItem,
  MenuNormRule,
  School,
  Vendor,
} from "@/types/mdm";

interface MdmContextValue {
  vendors: Vendor[];
  schools: School[];
  items: MdmItem[];
  norms: MenuNormRule[];
  attendanceLogs: AttendanceLog[];
  invoices: Invoice[];
  updateAttendanceLog: (
    id: string,
    patch: Partial<Pick<AttendanceLog, "students1To5" | "students6To8" | "isHoliday">>
  ) => void;
  updateItemRate: (itemId: string, rate: number) => void;
  updateNormRule: (
    ruleId: string,
    gramsOrQty1To5: number,
    gramsOrQty6To8: number
  ) => void;
  resetDefaults: () => void;
  createInvoice: (params: {
    vendorId: string;
    schoolId: string;
    billingCycle: BillingCycle;
    billingMonth: string;
    periodLabel: string;
    lines: InvoiceLine[];
  }) => Invoice;
  updateInvoiceStatus: (invoiceId: string, status: InvoiceStatus) => void;
}

const MdmContext = createContext<MdmContextValue | null>(null);
const STORAGE_KEY = "mdm-demo-state-v1";

export function MdmProvider({ children }: { children: React.ReactNode }) {
  const [vendors] = useState<Vendor[]>(MOCK_VENDORS);
  const [schools] = useState<School[]>(MOCK_SCHOOLS);
  const [items, setItems] = useState<MdmItem[]>(MOCK_ITEMS);
  const [norms, setNorms] = useState<MenuNormRule[]>(MOCK_MENU_NORMS);
  const [attendanceLogs, setAttendanceLogs] =
    useState<AttendanceLog[]>(MOCK_ATTENDANCE_LOGS);
  const [invoices, setInvoices] = useState<Invoice[]>(MOCK_INVOICES);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.items)) setItems(parsed.items);
        if (Array.isArray(parsed.norms)) setNorms(parsed.norms);
        if (Array.isArray(parsed.attendanceLogs))
          setAttendanceLogs(parsed.attendanceLogs);
        if (Array.isArray(parsed.invoices)) setInvoices(parsed.invoices);
      }
    } catch {
      // Ignore corrupt storage and fall back to mock defaults
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ items, norms, attendanceLogs, invoices })
      );
    } catch {
      // Ignore quota errors
    }
  }, [hydrated, items, norms, attendanceLogs, invoices]);

  function updateAttendanceLog(
    id: string,
    patch: Partial<Pick<AttendanceLog, "students1To5" | "students6To8" | "isHoliday">>
  ) {
    setAttendanceLogs((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row))
    );
  }

  function updateItemRate(itemId: string, rate: number) {
    const safeRate = Math.max(0, Number.isFinite(rate) ? rate : 0);
    setItems((prev) =>
      prev.map((item) =>
        item.id === itemId ? { ...item, defaultRate: safeRate } : item
      )
    );
  }

  function updateNormRule(
    ruleId: string,
    gramsOrQty1To5: number,
    gramsOrQty6To8: number
  ) {
    setNorms((prev) =>
      prev.map((rule) =>
        rule.id === ruleId
          ? {
              ...rule,
              gramsOrQty1To5: Math.max(0, gramsOrQty1To5),
              gramsOrQty6To8: Math.max(0, gramsOrQty6To8),
            }
          : rule
      )
    );
  }

  function resetDefaults() {
    setItems(MOCK_ITEMS);
    setNorms(MOCK_MENU_NORMS);
    setAttendanceLogs(MOCK_ATTENDANCE_LOGS);
    setInvoices(MOCK_INVOICES);
    localStorage.removeItem(STORAGE_KEY);
  }

  function createInvoice(params: {
    vendorId: string;
    schoolId: string;
    billingCycle: BillingCycle;
    billingMonth: string;
    periodLabel: string;
    lines: InvoiceLine[];
  }): Invoice {
    const vendor =
      vendors.find((v) => v.id === params.vendorId) ?? vendors[0];
    const buyer =
      schools.find((s) => s.id === params.schoolId) ?? schools[0];
    const maxSl = invoices.reduce(
      (max, inv) =>
        inv.vendor.id === vendor.id ? Math.max(max, inv.slNo) : max,
      0
    );

    const newInvoice: Invoice = {
      id: `inv-${Date.now()}`,
      slNo: maxSl + 1,
      invoiceDate: new Date().toISOString().slice(0, 10),
      billingCycle: params.billingCycle,
      billingMonth: params.billingMonth,
      periodLabel: params.periodLabel,
      status: "ISSUED",
      vendor,
      buyer,
      lines: params.lines,
      ...calculateInvoiceSummary(params.lines),
    };

    setInvoices((prev) => [newInvoice, ...prev]);
    return newInvoice;
  }

  function updateInvoiceStatus(invoiceId: string, status: InvoiceStatus) {
    setInvoices((prev) =>
      prev.map((inv) => (inv.id === invoiceId ? { ...inv, status } : inv))
    );
  }

  return (
    <MdmContext.Provider
      value={{
        vendors,
        schools,
        items,
        norms,
        attendanceLogs,
        invoices,
        updateAttendanceLog,
        updateItemRate,
        updateNormRule,
        resetDefaults,
        createInvoice,
        updateInvoiceStatus,
      }}
    >
      {children}
    </MdmContext.Provider>
  );
}

export function useMdm() {
  const ctx = useContext(MdmContext);
  if (!ctx) {
    throw new Error("useMdm must be used inside MdmProvider");
  }
  return ctx;
}
