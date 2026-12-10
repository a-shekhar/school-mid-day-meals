"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type {
  CreateInvoiceInput,
  Invoice,
  InvoiceStatus,
  ItemRateOverride,
  ItemRateOverrideEntryInput,
  MdmItem,
  MdmItemInput,
  MenuNormRule,
  MenuNormRuleInput,
  MonthlyAttendanceEntry,
  School,
  SchoolInput,
  Vendor,
  VendorInput,
} from "@/types/mdm";

interface ApiError extends Error {
  code?: string;
  status?: number;
}

async function requestJsonApi<T>(
  url: string,
  init?: RequestInit
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  let payload: Record<string, unknown> = {};
  try {
    payload = (await response.json()) as Record<string, unknown>;
  } catch {
    // Non-JSON response fallback
  }

  if (!response.ok) {
    const message =
      typeof payload.error === "string" && payload.error.trim()
        ? payload.error
        : `Request failed with status ${response.status}`;
    const err = new Error(message) as ApiError;
    if (typeof payload.code === "string") err.code = payload.code;
    err.status = response.status;
    throw err;
  }

  return payload as T;
}

interface MdmContextValue {
  authChecked: boolean;
  pinRequired: boolean;
  isAuthenticated: boolean;
  appEnvironment: string;
  dbSchema: string;
  unlockWithPin: (pin: string) => Promise<void>;
  lockApp: () => Promise<void>;
  vendors: Vendor[];
  archivedVendors: Vendor[];
  vendorsLoading: boolean;
  vendorsError: string | null;
  vendorsErrorCode: string | null;
  schools: School[];
  archivedSchools: School[];
  schoolsLoading: boolean;
  schoolsError: string | null;
  schoolsErrorCode: string | null;
  items: MdmItem[];
  archivedItems: MdmItem[];
  itemsLoading: boolean;
  itemsError: string | null;
  itemsErrorCode: string | null;
  rateOverrides: ItemRateOverride[];
  ratesLoading: boolean;
  ratesError: string | null;
  ratesErrorCode: string | null;
  norms: MenuNormRule[];
  normsLoading: boolean;
  normsError: string | null;
  normsErrorCode: string | null;
  monthlyAttendance: MonthlyAttendanceEntry[];
  attendanceLoading: boolean;
  attendanceError: string | null;
  attendanceErrorCode: string | null;
  invoices: Invoice[];
  invoicesLoading: boolean;
  invoicesError: string | null;
  invoicesErrorCode: string | null;
  refreshVendors: () => Promise<void>;
  createVendor: (input: VendorInput) => Promise<Vendor>;
  updateVendor: (id: string, patch: Partial<VendorInput>) => Promise<Vendor>;
  deleteVendor: (id: string) => Promise<Vendor>;
  restoreVendor: (id: string) => Promise<Vendor>;
  refreshSchools: () => Promise<void>;
  createSchool: (input: SchoolInput) => Promise<School>;
  updateSchool: (id: string, patch: Partial<SchoolInput>) => Promise<School>;
  deleteSchool: (id: string) => Promise<School>;
  restoreSchool: (id: string) => Promise<School>;
  refreshItemsAndRates: () => Promise<void>;
  createItem: (input: MdmItemInput) => Promise<MdmItem>;
  updateItem: (
    id: string,
    patch: Partial<MdmItemInput> & { isActive?: boolean }
  ) => Promise<MdmItem>;
  deleteItem: (id: string) => Promise<MdmItem>;
  restoreItem: (id: string) => Promise<MdmItem>;
  batchUpdateItems: (
    updates: ({ id: string } & Partial<MdmItemInput>)[]
  ) => Promise<void>;
  saveRateOverrides: (params: {
    vendorId: string | null;
    yearMonth: string;
    rates: ItemRateOverrideEntryInput[];
  }) => Promise<void>;
  clearRateScope: (params: {
    vendorId: string | null;
    yearMonth: string;
  }) => Promise<void>;
  refreshNorms: () => Promise<void>;
  createNormRule: (input: MenuNormRuleInput) => Promise<MenuNormRule>;
  updateNormRule: (
    ruleId: string,
    patch: { gramsOrQty1To5?: number; gramsOrQty6To8?: number; unit?: "G" | "PCS" }
  ) => Promise<MenuNormRule>;
  batchUpdateNormRules: (
    updates: {
      id: string;
      gramsOrQty1To5?: number;
      gramsOrQty6To8?: number;
    }[]
  ) => Promise<void>;
  deleteNormRule: (ruleId: string) => Promise<void>;
  refreshAttendance: () => Promise<void>;
  upsertMonthlyAttendance: (
    entry: MonthlyAttendanceEntry
  ) => Promise<MonthlyAttendanceEntry>;
  refreshInvoices: () => Promise<void>;
  fetchInvoiceById: (invoiceId: string) => Promise<Invoice | null>;
  createInvoice: (input: CreateInvoiceInput) => Promise<Invoice>;
  updateInvoice: (
    invoiceId: string,
    patch: { status?: InvoiceStatus; passedAmountNote?: string | null }
  ) => Promise<Invoice>;
  updateInvoiceStatus: (
    invoiceId: string,
    status: InvoiceStatus
  ) => Promise<Invoice>;
  deleteInvoice: (invoiceId: string) => Promise<void>;
}

const MdmContext = createContext<MdmContextValue | null>(null);

export function MdmProvider({ children }: { children: React.ReactNode }) {
  const [authChecked, setAuthChecked] = useState(false);
  const [pinRequired, setPinRequired] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(true);
  const [appEnvironment, setAppEnvironment] = useState("development");
  const [dbSchema, setDbSchema] = useState("school");

  const [allVendors, setAllVendors] = useState<Vendor[]>([]);
  const [vendorsLoading, setVendorsLoading] = useState(true);
  const [vendorsError, setVendorsError] = useState<string | null>(null);
  const [vendorsErrorCode, setVendorsErrorCode] = useState<string | null>(null);

  const [allSchools, setAllSchools] = useState<School[]>([]);
  const [schoolsLoading, setSchoolsLoading] = useState(true);
  const [schoolsError, setSchoolsError] = useState<string | null>(null);
  const [schoolsErrorCode, setSchoolsErrorCode] = useState<string | null>(null);

  const [allItems, setAllItems] = useState<MdmItem[]>([]);
  const [itemsLoading, setItemsLoading] = useState(true);
  const [itemsError, setItemsError] = useState<string | null>(null);
  const [itemsErrorCode, setItemsErrorCode] = useState<string | null>(null);

  const [rateOverrides, setRateOverrides] = useState<ItemRateOverride[]>([]);
  const [ratesLoading, setRatesLoading] = useState(true);
  const [ratesError, setRatesError] = useState<string | null>(null);
  const [ratesErrorCode, setRatesErrorCode] = useState<string | null>(null);

  const [norms, setNorms] = useState<MenuNormRule[]>([]);
  const [normsLoading, setNormsLoading] = useState(true);
  const [normsError, setNormsError] = useState<string | null>(null);
  const [normsErrorCode, setNormsErrorCode] = useState<string | null>(null);

  const [monthlyAttendance, setMonthlyAttendance] = useState<
    MonthlyAttendanceEntry[]
  >([]);
  const [attendanceLoading, setAttendanceLoading] = useState(true);
  const [attendanceError, setAttendanceError] = useState<string | null>(null);
  const [attendanceErrorCode, setAttendanceErrorCode] = useState<string | null>(
    null
  );

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [invoicesLoading, setInvoicesLoading] = useState(true);
  const [invoicesError, setInvoicesError] = useState<string | null>(null);
  const [invoicesErrorCode, setInvoicesErrorCode] = useState<string | null>(
    null
  );

  const handleRefreshError = useCallback(
    (
      err: unknown,
      setError: (msg: string | null) => void,
      setCode: (code: string | null) => void,
      fallback: string
    ) => {
      const apiErr = err as ApiError;
      if (apiErr.status === 401) {
        setPinRequired(true);
        setIsAuthenticated(false);
        return;
      }
      setError(apiErr.message || fallback);
      setCode(apiErr.code ?? null);
    },
    []
  );

  const refreshVendors = useCallback(async () => {
    setVendorsLoading(true);
    setVendorsError(null);
    setVendorsErrorCode(null);

    try {
      const data = await requestJsonApi<{ vendors: Vendor[] }>(
        "/api/vendors?status=all",
        { cache: "no-store" }
      );
      setAllVendors(Array.isArray(data.vendors) ? data.vendors : []);
    } catch (err) {
      handleRefreshError(
        err,
        setVendorsError,
        setVendorsErrorCode,
        "Failed to load vendors."
      );
    } finally {
      setVendorsLoading(false);
    }
  }, [handleRefreshError]);

  const refreshSchools = useCallback(async () => {
    setSchoolsLoading(true);
    setSchoolsError(null);
    setSchoolsErrorCode(null);

    try {
      const data = await requestJsonApi<{ schools: School[] }>(
        "/api/schools?status=all",
        { cache: "no-store" }
      );
      setAllSchools(Array.isArray(data.schools) ? data.schools : []);
    } catch (err) {
      handleRefreshError(
        err,
        setSchoolsError,
        setSchoolsErrorCode,
        "Failed to load schools."
      );
    } finally {
      setSchoolsLoading(false);
    }
  }, [handleRefreshError]);

  const refreshItemsAndRates = useCallback(async () => {
    setItemsLoading(true);
    setItemsError(null);
    setItemsErrorCode(null);
    setRatesLoading(true);
    setRatesError(null);
    setRatesErrorCode(null);

    const [itemsResult, ratesResult] = await Promise.allSettled([
      requestJsonApi<{ items: MdmItem[] }>("/api/items?status=all", {
        cache: "no-store",
      }),
      requestJsonApi<{ rates: ItemRateOverride[] }>("/api/item-rates", {
        cache: "no-store",
      }),
    ]);

    if (itemsResult.status === "fulfilled") {
      setAllItems(
        Array.isArray(itemsResult.value.items) ? itemsResult.value.items : []
      );
    } else {
      handleRefreshError(
        itemsResult.reason,
        setItemsError,
        setItemsErrorCode,
        "Failed to load items."
      );
    }
    setItemsLoading(false);

    if (ratesResult.status === "fulfilled") {
      setRateOverrides(
        Array.isArray(ratesResult.value.rates) ? ratesResult.value.rates : []
      );
    } else {
      handleRefreshError(
        ratesResult.reason,
        setRatesError,
        setRatesErrorCode,
        "Failed to load dynamic item rates."
      );
    }
    setRatesLoading(false);
  }, [handleRefreshError]);

  const refreshNorms = useCallback(async () => {
    setNormsLoading(true);
    setNormsError(null);
    setNormsErrorCode(null);

    try {
      const data = await requestJsonApi<{ norms: MenuNormRule[] }>(
        "/api/menu-norms",
        { cache: "no-store" }
      );
      setNorms(Array.isArray(data.norms) ? data.norms : []);
    } catch (err) {
      handleRefreshError(
        err,
        setNormsError,
        setNormsErrorCode,
        "Failed to load menu norms."
      );
    } finally {
      setNormsLoading(false);
    }
  }, [handleRefreshError]);

  const refreshAttendance = useCallback(async () => {
    setAttendanceLoading(true);
    setAttendanceError(null);
    setAttendanceErrorCode(null);

    try {
      const data = await requestJsonApi<{
        attendance: MonthlyAttendanceEntry[];
      }>("/api/attendance", { cache: "no-store" });
      setMonthlyAttendance(
        Array.isArray(data.attendance) ? data.attendance : []
      );
    } catch (err) {
      handleRefreshError(
        err,
        setAttendanceError,
        setAttendanceErrorCode,
        "Failed to load monthly attendance."
      );
    } finally {
      setAttendanceLoading(false);
    }
  }, [handleRefreshError]);

  const refreshInvoices = useCallback(async () => {
    setInvoicesLoading(true);
    setInvoicesError(null);
    setInvoicesErrorCode(null);

    try {
      const data = await requestJsonApi<{ invoices: Invoice[] }>(
        "/api/invoices",
        { cache: "no-store" }
      );
      setInvoices(Array.isArray(data.invoices) ? data.invoices : []);
    } catch (err) {
      handleRefreshError(
        err,
        setInvoicesError,
        setInvoicesErrorCode,
        "Failed to load invoices."
      );
    } finally {
      setInvoicesLoading(false);
    }
  }, [handleRefreshError]);

  const loadAllData = useCallback(() => {
    void refreshVendors();
    void refreshSchools();
    void refreshItemsAndRates();
    void refreshNorms();
    void refreshAttendance();
    void refreshInvoices();
  }, [
    refreshVendors,
    refreshSchools,
    refreshItemsAndRates,
    refreshNorms,
    refreshAttendance,
    refreshInvoices,
  ]);

  useEffect(() => {
    let active = true;
    void fetch("/api/auth/session", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as {
          pinRequired?: boolean;
          authenticated?: boolean;
          environment?: string;
          schema?: string;
        };
      })
      .then((session) => {
        if (!active) return;
        const requiresPin = Boolean(session?.pinRequired);
        const authed = requiresPin ? Boolean(session?.authenticated) : true;
        setPinRequired(requiresPin);
        setIsAuthenticated(authed);
        if (session?.environment) setAppEnvironment(session.environment);
        if (session?.schema) setDbSchema(session.schema);
        setAuthChecked(true);
        if (authed) {
          loadAllData();
        } else {
          setVendorsLoading(false);
          setSchoolsLoading(false);
          setItemsLoading(false);
          setRatesLoading(false);
          setNormsLoading(false);
          setAttendanceLoading(false);
          setInvoicesLoading(false);
        }
      })
      .catch(() => {
        if (!active) return;
        setAuthChecked(true);
        loadAllData();
      });
    return () => {
      active = false;
    };
  }, [loadAllData]);

  const unlockWithPin = useCallback(
    async (pin: string) => {
      await requestJsonApi<{ authenticated: boolean }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ pin }),
      });
      setIsAuthenticated(true);
      loadAllData();
    },
    [loadAllData]
  );

  const lockApp = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    if (pinRequired) {
      setIsAuthenticated(false);
    }
  }, [pinRequired]);

  const vendors = useMemo(
    () => allVendors.filter((v) => v.isActive !== false),
    [allVendors]
  );

  const archivedVendors = useMemo(
    () => allVendors.filter((v) => v.isActive === false),
    [allVendors]
  );

  const schools = useMemo(
    () => allSchools.filter((s) => s.isActive !== false),
    [allSchools]
  );

  const archivedSchools = useMemo(
    () => allSchools.filter((s) => s.isActive === false),
    [allSchools]
  );

  const items = useMemo(
    () =>
      allItems
        .filter((i) => i.isActive !== false)
        .sort((a, b) => a.slNo - b.slNo || a.name.localeCompare(b.name)),
    [allItems]
  );

  const archivedItems = useMemo(
    () =>
      allItems
        .filter((i) => i.isActive === false)
        .sort((a, b) => a.slNo - b.slNo || a.name.localeCompare(b.name)),
    [allItems]
  );

  const createVendor = useCallback(
    async (input: VendorInput): Promise<Vendor> => {
      const { vendor } = await requestJsonApi<{ vendor: Vendor }>(
        "/api/vendors",
        {
          method: "POST",
          body: JSON.stringify(input),
        }
      );
      setAllVendors((prev) => [vendor, ...prev]);
      setVendorsError(null);
      setVendorsErrorCode(null);
      return vendor;
    },
    []
  );

  const updateVendor = useCallback(
    async (id: string, patch: Partial<VendorInput>): Promise<Vendor> => {
      const { vendor } = await requestJsonApi<{ vendor: Vendor }>(
        `/api/vendors/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          body: JSON.stringify(patch),
        }
      );
      setAllVendors((prev) =>
        prev.map((v) => (v.id === vendor.id ? vendor : v))
      );
      return vendor;
    },
    []
  );

  const deleteVendor = useCallback(async (id: string): Promise<Vendor> => {
    const { vendor } = await requestJsonApi<{ vendor: Vendor }>(
      `/api/vendors/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
      }
    );
    setAllVendors((prev) =>
      prev.map((v) => (v.id === vendor.id ? vendor : v))
    );
    return vendor;
  }, []);

  const restoreVendor = useCallback(async (id: string): Promise<Vendor> => {
    const { vendor } = await requestJsonApi<{ vendor: Vendor }>(
      `/api/vendors/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify({ isActive: true }),
      }
    );
    setAllVendors((prev) =>
      prev.map((v) => (v.id === vendor.id ? vendor : v))
    );
    return vendor;
  }, []);

  const createSchool = useCallback(
    async (input: SchoolInput): Promise<School> => {
      const { school } = await requestJsonApi<{ school: School }>(
        "/api/schools",
        {
          method: "POST",
          body: JSON.stringify(input),
        }
      );
      setAllSchools((prev) => [school, ...prev]);
      setSchoolsError(null);
      setSchoolsErrorCode(null);
      return school;
    },
    []
  );

  const updateSchool = useCallback(
    async (id: string, patch: Partial<SchoolInput>): Promise<School> => {
      const { school } = await requestJsonApi<{ school: School }>(
        `/api/schools/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          body: JSON.stringify(patch),
        }
      );
      setAllSchools((prev) =>
        prev.map((s) => (s.id === school.id ? school : s))
      );
      return school;
    },
    []
  );

  const deleteSchool = useCallback(async (id: string): Promise<School> => {
    const { school } = await requestJsonApi<{ school: School }>(
      `/api/schools/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
      }
    );
    setAllSchools((prev) =>
      prev.map((s) => (s.id === school.id ? school : s))
    );
    return school;
  }, []);

  const restoreSchool = useCallback(async (id: string): Promise<School> => {
    const { school } = await requestJsonApi<{ school: School }>(
      `/api/schools/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify({ isActive: true }),
      }
    );
    setAllSchools((prev) =>
      prev.map((s) => (s.id === school.id ? school : s))
    );
    return school;
  }, []);

  const createItem = useCallback(async (input: MdmItemInput): Promise<MdmItem> => {
    const { item } = await requestJsonApi<{ item: MdmItem }>("/api/items", {
      method: "POST",
      body: JSON.stringify(input),
    });
    setAllItems((prev) => [...prev, item]);
    setItemsError(null);
    setItemsErrorCode(null);
    return item;
  }, []);

  const updateItem = useCallback(
    async (
      id: string,
      patch: Partial<MdmItemInput> & { isActive?: boolean }
    ): Promise<MdmItem> => {
      const { item } = await requestJsonApi<{ item: MdmItem }>(
        `/api/items/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          body: JSON.stringify(patch),
        }
      );
      setAllItems((prev) =>
        prev.map((existing) => (existing.id === item.id ? item : existing))
      );
      return item;
    },
    []
  );

  const deleteItem = useCallback(async (id: string): Promise<MdmItem> => {
    const { item } = await requestJsonApi<{ item: MdmItem }>(
      `/api/items/${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
    setAllItems((prev) =>
      prev.map((existing) => (existing.id === item.id ? item : existing))
    );
    return item;
  }, []);

  const restoreItem = useCallback(
    async (id: string): Promise<MdmItem> => updateItem(id, { isActive: true }),
    [updateItem]
  );

  const batchUpdateItems = useCallback(
    async (
      updates: ({ id: string } & Partial<MdmItemInput>)[]
    ): Promise<void> => {
      if (updates.length === 0) return;

      const { items: refreshed } = await requestJsonApi<{ items: MdmItem[] }>(
        "/api/items",
        {
          method: "PATCH",
          body: JSON.stringify({ updates }),
        }
      );
      setAllItems(Array.isArray(refreshed) ? refreshed : []);
    },
    []
  );

  const saveRateOverrides = useCallback(
    async (params: {
      vendorId: string | null;
      yearMonth: string;
      rates: ItemRateOverrideEntryInput[];
    }): Promise<void> => {
      if (params.rates.length === 0) return;

      const { rates } = await requestJsonApi<{ rates: ItemRateOverride[] }>(
        "/api/item-rates",
        {
          method: "PUT",
          body: JSON.stringify(params),
        }
      );
      setRateOverrides(Array.isArray(rates) ? rates : []);
      setRatesError(null);
      setRatesErrorCode(null);
    },
    []
  );

  const clearRateScope = useCallback(
    async (params: {
      vendorId: string | null;
      yearMonth: string;
    }): Promise<void> => {
      const qs = new URLSearchParams();
      qs.set("vendorId", params.vendorId ?? "global");
      qs.set("yearMonth", params.yearMonth);
      const { rates } = await requestJsonApi<{ rates: ItemRateOverride[] }>(
        `/api/item-rates?${qs.toString()}`,
        { method: "DELETE" }
      );
      setRateOverrides(Array.isArray(rates) ? rates : []);
    },
    []
  );

  const createNormRule = useCallback(
    async (input: MenuNormRuleInput): Promise<MenuNormRule> => {
      const { norm } = await requestJsonApi<{ norm: MenuNormRule }>(
        "/api/menu-norms",
        {
          method: "POST",
          body: JSON.stringify(input),
        }
      );
      setNorms((prev) => [...prev, norm]);
      setNormsError(null);
      setNormsErrorCode(null);
      return norm;
    },
    []
  );

  const updateNormRule = useCallback(
    async (
      ruleId: string,
      patch: {
        gramsOrQty1To5?: number;
        gramsOrQty6To8?: number;
        unit?: "G" | "PCS";
      }
    ): Promise<MenuNormRule> => {
      const { norm } = await requestJsonApi<{ norm: MenuNormRule }>(
        `/api/menu-norms/${encodeURIComponent(ruleId)}`,
        {
          method: "PATCH",
          body: JSON.stringify(patch),
        }
      );
      setNorms((prev) =>
        prev.map((rule) => (rule.id === norm.id ? norm : rule))
      );
      return norm;
    },
    []
  );

  const batchUpdateNormRules = useCallback(
    async (
      updates: {
        id: string;
        gramsOrQty1To5?: number;
        gramsOrQty6To8?: number;
      }[]
    ): Promise<void> => {
      if (updates.length === 0) return;

      const { norms: refreshed } = await requestJsonApi<{
        norms: MenuNormRule[];
      }>("/api/menu-norms", {
        method: "PATCH",
        body: JSON.stringify({ updates }),
      });
      setNorms(Array.isArray(refreshed) ? refreshed : []);
    },
    []
  );

  const deleteNormRule = useCallback(async (ruleId: string): Promise<void> => {
    await requestJsonApi<{ norm: MenuNormRule }>(
      `/api/menu-norms/${encodeURIComponent(ruleId)}`,
      { method: "DELETE" }
    );
    setNorms((prev) => prev.filter((rule) => rule.id !== ruleId));
  }, []);

  const upsertMonthlyAttendance = useCallback(
    async (entry: MonthlyAttendanceEntry): Promise<MonthlyAttendanceEntry> => {
      const { entry: saved } = await requestJsonApi<{
        entry: MonthlyAttendanceEntry;
      }>("/api/attendance", {
        method: "PUT",
        body: JSON.stringify(entry),
      });

      setMonthlyAttendance((prev) => {
        const idx = prev.findIndex(
          (r) =>
            r.schoolId === saved.schoolId && r.yearMonth === saved.yearMonth
        );
        if (idx >= 0) {
          return prev.map((r, i) => (i === idx ? saved : r));
        }
        return [saved, ...prev];
      });
      setAttendanceError(null);
      setAttendanceErrorCode(null);
      return saved;
    },
    []
  );

  const fetchInvoiceById = useCallback(
    async (invoiceId: string): Promise<Invoice | null> => {
      try {
        const { invoice } = await requestJsonApi<{ invoice: Invoice }>(
          `/api/invoices/${encodeURIComponent(invoiceId)}`,
          { cache: "no-store" }
        );
        setInvoices((prev) => {
          const exists = prev.some((i) => i.id === invoice.id);
          return exists
            ? prev.map((i) => (i.id === invoice.id ? invoice : i))
            : [invoice, ...prev];
        });
        return invoice;
      } catch (err) {
        const apiErr = err as ApiError;
        if (apiErr.status === 404) return null;
        throw err;
      }
    },
    []
  );

  const createInvoice = useCallback(
    async (input: CreateInvoiceInput): Promise<Invoice> => {
      const { invoice } = await requestJsonApi<{ invoice: Invoice }>(
        "/api/invoices",
        {
          method: "POST",
          body: JSON.stringify(input),
        }
      );
      setInvoices((prev) => [invoice, ...prev]);
      setInvoicesError(null);
      setInvoicesErrorCode(null);
      return invoice;
    },
    []
  );

  const updateInvoice = useCallback(
    async (
      invoiceId: string,
      patch: { status?: InvoiceStatus; passedAmountNote?: string | null }
    ): Promise<Invoice> => {
      const { invoice } = await requestJsonApi<{ invoice: Invoice }>(
        `/api/invoices/${encodeURIComponent(invoiceId)}`,
        {
          method: "PATCH",
          body: JSON.stringify(patch),
        }
      );
      setInvoices((prev) =>
        prev.map((inv) => (inv.id === invoice.id ? invoice : inv))
      );
      return invoice;
    },
    []
  );

  const updateInvoiceStatus = useCallback(
    async (invoiceId: string, status: InvoiceStatus): Promise<Invoice> => {
      return updateInvoice(invoiceId, { status });
    },
    [updateInvoice]
  );

  const deleteInvoice = useCallback(async (invoiceId: string): Promise<void> => {
    await requestJsonApi<{ deletedId: string }>(
      `/api/invoices/${encodeURIComponent(invoiceId)}`,
      { method: "DELETE" }
    );
    setInvoices((prev) => prev.filter((inv) => inv.id !== invoiceId));
  }, []);

  return (
    <MdmContext.Provider
      value={{
        authChecked,
        pinRequired,
        isAuthenticated,
        appEnvironment,
        dbSchema,
        unlockWithPin,
        lockApp,
        vendors,
        archivedVendors,
        vendorsLoading,
        vendorsError,
        vendorsErrorCode,
        schools,
        archivedSchools,
        schoolsLoading,
        schoolsError,
        schoolsErrorCode,
        items,
        archivedItems,
        itemsLoading,
        itemsError,
        itemsErrorCode,
        rateOverrides,
        ratesLoading,
        ratesError,
        ratesErrorCode,
        norms,
        normsLoading,
        normsError,
        normsErrorCode,
        monthlyAttendance,
        attendanceLoading,
        attendanceError,
        attendanceErrorCode,
        invoices,
        invoicesLoading,
        invoicesError,
        invoicesErrorCode,
        refreshVendors,
        createVendor,
        updateVendor,
        deleteVendor,
        restoreVendor,
        refreshSchools,
        createSchool,
        updateSchool,
        deleteSchool,
        restoreSchool,
        refreshItemsAndRates,
        createItem,
        updateItem,
        deleteItem,
        restoreItem,
        batchUpdateItems,
        saveRateOverrides,
        clearRateScope,
        refreshNorms,
        createNormRule,
        updateNormRule,
        batchUpdateNormRules,
        deleteNormRule,
        refreshAttendance,
        upsertMonthlyAttendance,
        refreshInvoices,
        fetchInvoiceById,
        createInvoice,
        updateInvoice,
        updateInvoiceStatus,
        deleteInvoice,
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
