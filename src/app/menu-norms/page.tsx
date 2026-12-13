"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  IndianRupee,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { ItemFormModal } from "@/components/ItemFormModal";
import { SchoolsVendorsManager } from "@/components/SchoolsVendorsManager";
import { useLanguage } from "@/context/LanguageContext";
import { useMdm } from "@/context/MdmContext";
import {
  formatBillingMonthLabel,
  getCurrentYearMonth,
  resolveItemRates,
} from "@/lib/billing-engine";
import { formatItemTitle, formatMonthLocalized } from "@/lib/i18n";
import type {
  ItemRateOverrideEntryInput,
  MdmItem,
  MdmItemInput,
  NormWeekday,
  RateSource,
} from "@/types/mdm";

const DAY_ORDER: { key: NormWeekday; label: string; hindi: string }[] = [
  { key: "MON", label: "Monday", hindi: "सोमवार" },
  { key: "TUE", label: "Tuesday", hindi: "मंगलवार" },
  { key: "WED", label: "Wednesday", hindi: "बुधवार" },
  { key: "THU", label: "Thursday", hindi: "गुरूवार" },
  { key: "FRI", label: "Friday", hindi: "शुक्रवार" },
  { key: "SAT", label: "Saturday", hindi: "शनिवार" },
  { key: "ALL", label: "Daily Common (Incl. Chawal)", hindi: "दैनिक + चावल" },
];

const RATE_SOURCE_SHORT: Record<
  Exclude<RateSource, "CUSTOM_BILL">,
  { en: string; hi: string }
> = {
  VENDOR_MONTH: { en: "Vendor Month", hi: "दुकान-माह" },
  VENDOR_DEFAULT: { en: "Vendor Base", hi: "दुकान आधार" },
  GLOBAL_MONTH: { en: "Month Global", hi: "मासिक दर" },
  GLOBAL_DEFAULT: { en: "Default", hi: "सामान्य" },
};

export default function SetupPage() {
  const { lang, t, tb } = useLanguage();
  const {
    items,
    archivedItems,
    itemsLoading,
    itemsError,
    itemsErrorCode,
    rateOverrides,
    ratesError,
    ratesErrorCode,
    norms,
    normsLoading,
    normsError,
    normsErrorCode,
    vendors,
    schools,
    refreshItemsAndRates,
    refreshNorms,
    createItem,
    updateItem,
    deleteItem,
    restoreItem,
    batchUpdateItems,
    saveRateOverrides,
    clearRateScope,
    createNormRule,
    batchUpdateNormRules,
    deleteNormRule,
  } = useMdm();

  const [tab, setTab] = useState<"masters" | "rates" | "menu">("masters");

  // Menu norms edit lock + state
  const [editingMenu, setEditingMenu] = useState(false);
  const [normDrafts, setNormDrafts] = useState<
    Record<string, { g15?: string; g68?: string }>
  >({});
  const [normsSaving, setNormsSaving] = useState(false);
  const [normActionError, setNormActionError] = useState<string | null>(null);
  const [normSavedNotice, setNormSavedNotice] = useState<string | null>(null);
  const [showAddNormForm, setShowAddNormForm] = useState(false);
  const [newNormWeekday, setNewNormWeekday] = useState<NormWeekday>("MON");
  const [newNormItemId, setNewNormItemId] = useState<string>("");
  const [newNormG15, setNewNormG15] = useState<string>("20");
  const [newNormG68, setNewNormG68] = useState<string>("30");
  const [addingNorm, setAddingNorm] = useState(false);
  const [deletingNormId, setDeletingNormId] = useState<string | null>(null);

  // Item prices & optional scope overrides state
  const [showCustomPriceScopes, setShowCustomPriceScopes] = useState(false);
  const [scopeVendorId, setScopeVendorId] = useState<string>(""); // "" = Global
  const [scopeMonthEnabled, setScopeMonthEnabled] = useState<boolean>(false);
  const [scopeYearMonth, setScopeYearMonth] = useState<string>(() =>
    getCurrentYearMonth()
  );
  const [draftInputs, setDraftInputs] = useState<Record<string, string>>({});
  const [rateSaving, setRateSaving] = useState(false);
  const [rateError, setRateError] = useState<string | null>(null);
  const [rateSavedNotice, setRateSavedNotice] = useState<string | null>(null);

  // Item add/edit modal & view state
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MdmItem | null>(null);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);

  const allMasterItems = useMemo(
    () =>
      [...items, ...archivedItems].sort(
        (a, b) => a.slNo - b.slNo || a.name.localeCompare(b.name)
      ),
    [items, archivedItems]
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab");
    const vendorParam = params.get("vendor");
    const monthParam = params.get("month");

    if (tabParam === "rates" || tabParam === "masters" || tabParam === "menu") {
      setTab(tabParam);
    }
    if (vendorParam && vendors.some((v) => v.id === vendorParam)) {
      setScopeVendorId(vendorParam);
      setShowCustomPriceScopes(true);
    }
    if (monthParam && /^\d{4}-\d{2}$/.test(monthParam)) {
      setScopeYearMonth(monthParam);
      setScopeMonthEnabled(true);
      setShowCustomPriceScopes(true);
    }
  }, [vendors]);

  const availableItemsForWeekday = useMemo(() => {
    const usedIds = new Set(
      norms.filter((n) => n.weekday === newNormWeekday).map((n) => n.itemId)
    );
    return items.filter((item) => !usedIds.has(item.id));
  }, [items, norms, newNormWeekday]);

  useEffect(() => {
    if (
      availableItemsForWeekday.length > 0 &&
      !availableItemsForWeekday.some((i) => i.id === newNormItemId)
    ) {
      setNewNormItemId(availableItemsForWeekday[0].id);
    } else if (availableItemsForWeekday.length === 0 && newNormItemId !== "") {
      setNewNormItemId("");
    }
  }, [availableItemsForWeekday, newNormItemId]);

  const normDirtySummary = useMemo(() => {
    const updates: {
      id: string;
      gramsOrQty1To5?: number;
      gramsOrQty6To8?: number;
    }[] = [];
    const invalidIds: string[] = [];

    for (const rule of norms) {
      const draft = normDrafts[rule.id];
      if (!draft) continue;

      const raw15 =
        draft.g15 !== undefined ? draft.g15.trim() : String(rule.gramsOrQty1To5);
      const raw68 =
        draft.g68 !== undefined ? draft.g68.trim() : String(rule.gramsOrQty6To8);

      if (raw15 === "" || raw68 === "") {
        invalidIds.push(rule.id);
        continue;
      }

      const n15 = Number(raw15);
      const n68 = Number(raw68);
      if (!Number.isFinite(n15) || n15 < 0 || !Number.isFinite(n68) || n68 < 0) {
        invalidIds.push(rule.id);
        continue;
      }

      const r15 = Math.round(n15 * 1000) / 1000;
      const r68 = Math.round(n68 * 1000) / 1000;
      if (r15 !== rule.gramsOrQty1To5 || r68 !== rule.gramsOrQty6To8) {
        updates.push({
          id: rule.id,
          gramsOrQty1To5: r15,
          gramsOrQty6To8: r68,
        });
      }
    }

    return { updates, invalidIds, dirtyCount: updates.length };
  }, [norms, normDrafts]);

  async function handleSaveNormChanges() {
    setNormActionError(null);
    setNormSavedNotice(null);
    if (normDirtySummary.invalidIds.length > 0) {
      setNormActionError(
        t(
          "Enter valid numbers (0 or higher) for all rows.",
          "सभी खानों में 0 या उससे बड़ी सही संख्या भरें।"
        )
      );
      return;
    }
    if (normDirtySummary.dirtyCount === 0) return;

    setNormsSaving(true);
    try {
      await batchUpdateNormRules(normDirtySummary.updates);
      setNormDrafts({});
      setNormSavedNotice(t("Menu rules saved", "मेनू नियम सेव हो गए"));
    } catch (err) {
      setNormActionError(
        err instanceof Error
          ? err.message
          : t("Failed to save menu norms.", "मेनू नियम सेव नहीं हो सके।")
      );
    } finally {
      setNormsSaving(false);
    }
  }

  async function handleAddNormRule(e: React.FormEvent) {
    e.preventDefault();
    if (!newNormItemId) return;
    setNormActionError(null);
    setNormSavedNotice(null);

    const g15 = Number(newNormG15);
    const g68 = Number(newNormG68);
    if (!Number.isFinite(g15) || g15 < 0 || !Number.isFinite(g68) || g68 < 0) {
      setNormActionError(
        t("Quantities must be 0 or higher.", "मात्रा 0 या उससे अधिक होनी चाहिए।")
      );
      return;
    }

    const item = items.find((i) => i.id === newNormItemId);
    const unit = item?.unit === "PCS" ? "PCS" : "G";

    setAddingNorm(true);
    try {
      await createNormRule({
        weekday: newNormWeekday,
        itemId: newNormItemId,
        gramsOrQty1To5: Math.round(g15 * 1000) / 1000,
        gramsOrQty6To8: Math.round(g68 * 1000) / 1000,
        unit,
      });
      setShowAddNormForm(false);
      setNormSavedNotice(t("Rule added", "नियम जोड़ा गया"));
    } catch (err) {
      setNormActionError(
        err instanceof Error
          ? err.message
          : t("Failed to add menu rule.", "नियम जोड़ा नहीं जा सका।")
      );
    } finally {
      setAddingNorm(false);
    }
  }

  async function handleDeleteNormRule(ruleId: string) {
    setNormActionError(null);
    setNormSavedNotice(null);
    setDeletingNormId(ruleId);
    try {
      await deleteNormRule(ruleId);
      setNormDrafts((prev) => {
        const next = { ...prev };
        delete next[ruleId];
        return next;
      });
      setNormSavedNotice(t("Rule removed", "नियम हटाया गया"));
    } catch (err) {
      setNormActionError(
        err instanceof Error
          ? err.message
          : t("Failed to remove menu rule.", "नियम हटाया नहीं जा सका।")
      );
    } finally {
      setDeletingNormId(null);
    }
  }

  const activeVendorId = showCustomPriceScopes ? scopeVendorId || null : null;
  const activeYearMonth =
    showCustomPriceScopes && scopeMonthEnabled ? scopeYearMonth : "";
  const isGlobalMasterScope = activeVendorId === null && activeYearMonth === "";

  // Clear pending drafts whenever scope changes
  useEffect(() => {
    setDraftInputs({});
    setRateError(null);
    setRateSavedNotice(null);
  }, [activeVendorId, activeYearMonth]);

  const exactScopeOverrides = useMemo(
    () =>
      rateOverrides.filter(
        (r) => r.vendorId === activeVendorId && r.yearMonth === activeYearMonth
      ),
    [rateOverrides, activeVendorId, activeYearMonth]
  );

  const exactScopeMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const ov of exactScopeOverrides) {
      m.set(ov.itemId, ov.rate);
    }
    return m;
  }, [exactScopeOverrides]);

  const parentResolved = useMemo(() => {
    const otherOverrides = rateOverrides.filter(
      (r) => !(r.vendorId === activeVendorId && r.yearMonth === activeYearMonth)
    );
    return resolveItemRates(allMasterItems, otherOverrides, {
      vendorId: activeVendorId,
      yearMonth: activeYearMonth,
    }).resolvedByItem;
  }, [allMasterItems, rateOverrides, activeVendorId, activeYearMonth]);

  const dirtySummary = useMemo(() => {
    const globalUpdates: { id: string; defaultRate: number }[] = [];
    const overrideUpdates: ItemRateOverrideEntryInput[] = [];
    const invalidIds: string[] = [];

    for (const item of allMasterItems) {
      if (!Object.prototype.hasOwnProperty.call(draftInputs, item.id)) {
        continue;
      }
      const raw = draftInputs[item.id].trim();

      if (isGlobalMasterScope) {
        if (raw === "") {
          invalidIds.push(item.id);
          continue;
        }
        const parsed = Number(raw);
        if (!Number.isFinite(parsed) || parsed < 0) {
          invalidIds.push(item.id);
          continue;
        }
        const rounded = Math.round(parsed * 100) / 100;
        if (rounded !== item.defaultRate) {
          globalUpdates.push({ id: item.id, defaultRate: rounded });
        }
        continue;
      }

      const existingRate = exactScopeMap.get(item.id);
      if (raw === "") {
        if (existingRate !== undefined) {
          overrideUpdates.push({ itemId: item.id, rate: null });
        }
        continue;
      }

      const parsed = Number(raw);
      if (!Number.isFinite(parsed) || parsed < 0) {
        invalidIds.push(item.id);
        continue;
      }
      const rounded = Math.round(parsed * 100) / 100;
      if (existingRate === undefined || rounded !== existingRate) {
        overrideUpdates.push({ itemId: item.id, rate: rounded });
      }
    }

    return {
      globalUpdates,
      overrideUpdates,
      invalidIds,
      dirtyCount: isGlobalMasterScope
        ? globalUpdates.length
        : overrideUpdates.length,
    };
  }, [allMasterItems, draftInputs, isGlobalMasterScope, exactScopeMap]);

  const selectedVendor = vendors.find((v) => v.id === activeVendorId) ?? null;

  const scopeDescription = useMemo(() => {
    const monthText = activeYearMonth
      ? formatMonthLocalized(
          activeYearMonth,
          formatBillingMonthLabel(activeYearMonth),
          lang
        )
      : "";
    if (isGlobalMasterScope) {
      return t(
        "Standard item prices used across all schools and bills.",
        "सभी विद्यालयों और बिलों के लिए सामान्य दर सूची।"
      );
    }
    if (activeVendorId && activeYearMonth) {
      return t(
        `Custom prices only for ${
          selectedVendor?.name ?? "selected supplier"
        } in ${monthText}.`,
        `केवल ${selectedVendor?.name ?? "चुनी दुकान"} के लिए ${monthText} के विशेष दाम।`
      );
    }
    if (activeVendorId) {
      return t(
        `Standing prices for ${
          selectedVendor?.name ?? "selected supplier"
        } across all months.`,
        `${selectedVendor?.name ?? "चुनी दुकान"} के लिए सभी महीनों के दाम।`
      );
    }
    return t(
      `Monthly prices for ${monthText} across all suppliers.`,
      `${monthText} के लिए सभी दुकानों के विशेष दाम।`
    );
  }, [isGlobalMasterScope, activeVendorId, activeYearMonth, selectedVendor, lang, t]);

  async function handleSaveRateCard() {
    setRateError(null);
    setRateSavedNotice(null);

    if (dirtySummary.invalidIds.length > 0) {
      setRateError(
        t(
          "Enter valid numbers (0 or higher) for all prices.",
          "सभी दामों के लिए 0 या उससे बड़ी सही संख्या भरें।"
        )
      );
      return;
    }

    if (dirtySummary.dirtyCount === 0) return;

    setRateSaving(true);
    try {
      if (isGlobalMasterScope) {
        await batchUpdateItems(dirtySummary.globalUpdates);
      } else {
        await saveRateOverrides({
          vendorId: activeVendorId,
          yearMonth: activeYearMonth,
          rates: dirtySummary.overrideUpdates,
        });
      }
      setDraftInputs({});
      setRateSavedNotice(t("Prices saved", "दाम सेव हो गए"));
    } catch (err) {
      setRateError(
        err instanceof Error
          ? err.message
          : t("Failed to save prices.", "दाम सेव नहीं हो सके।")
      );
    } finally {
      setRateSaving(false);
    }
  }

  async function handleClearScope() {
    if (isGlobalMasterScope || exactScopeOverrides.length === 0) return;
    setRateError(null);
    setRateSavedNotice(null);
    setRateSaving(true);
    try {
      await clearRateScope({
        vendorId: activeVendorId,
        yearMonth: activeYearMonth,
      });
      setDraftInputs({});
      setRateSavedNotice(t("Custom prices cleared", "विशेष दाम हटाए गए"));
    } catch (err) {
      setRateError(
        err instanceof Error
          ? err.message
          : t("Failed to clear custom prices.", "विशेष दाम नहीं हट सके।")
      );
    } finally {
      setRateSaving(false);
    }
  }

  async function handleSaveItemModal(values: MdmItemInput) {
    if (editingItem) {
      await updateItem(editingItem.id, values);
    } else {
      await createItem(values);
    }
  }

  async function handleToggleItemActive(
    item: MdmItem,
    sourceTab: "rates" | "menu" = "rates"
  ) {
    const currentlyOn = item.isActive !== false;
    setRateError(null);
    setNormActionError(null);
    setBusyItemId(item.id);
    try {
      if (currentlyOn) {
        await deleteItem(item.id);
      } else {
        await restoreItem(item.id);
      }
      const msg = currentlyOn
        ? t(`${item.name} turned OFF`, `${item.name} बंद किया गया`)
        : t(`${item.name} turned ON`, `${item.name} चालू किया गया`);
      if (sourceTab === "rates") {
        setRateSavedNotice(msg);
      } else {
        setNormSavedNotice(msg);
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : t(
              "Failed to update item status.",
              "सामान की स्थिति बदली नहीं जा सकी।"
            );
      if (sourceTab === "rates") {
        setRateError(msg);
      } else {
        setNormActionError(msg);
      }
    } finally {
      setBusyItemId(null);
    }
  }

  const itemMap = new Map(
    [...items, ...archivedItems].map((item) => [item.id, item])
  );
  const combinedSyncError = itemsError || ratesError;
  const combinedErrorCode = itemsErrorCode || ratesErrorCode;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
          {tb("Setup & Masters", "सेटिंग्स और मास्टर")}
        </h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
          {t(
            "Manage your schools, kirana shops, ration item prices, and daily menu chart.",
            "अपने विद्यालय, राशन दुकान, सामान के दाम और सरकारी मेनू चार्ट संभालें।"
          )}
        </p>
      </div>

      {/* Clear 3-Card Segmented Navigation inside Setup */}
      <div className="grid grid-cols-3 gap-2 bg-zinc-200/70 dark:bg-zinc-900 p-1 rounded-2xl border border-zinc-200/60 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => setTab("masters")}
          className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
            tab === "masters"
              ? "bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-xs"
              : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
          }`}
        >
          <Building2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span className="truncate">
            {t("Schools & Shops", "विद्यालय / दुकान")} (
            {schools.length + vendors.length})
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTab("rates")}
          className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
            tab === "rates"
              ? "bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-xs"
              : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
          }`}
        >
          <IndianRupee className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span className="truncate">
            {t("Item Prices", "दाम सूची")} (
            {archivedItems.length > 0
              ? `${items.length}/${allMasterItems.length}`
              : items.length}
            )
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTab("menu")}
          className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
            tab === "menu"
              ? "bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-xs"
              : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
          }`}
        >
          <UtensilsCrossed className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span className="truncate">
            {t("Govt. Menu", "मेनू चार्ट")}
          </span>
        </button>
      </div>

      {/* Tab 1: Schools & Suppliers */}
      {tab === "masters" && <SchoolsVendorsManager />}

      {/* Tab 2: Item Prices */}
      {tab === "rates" && (
        <div className="space-y-3">
          {combinedSyncError && (
            <div className="rounded-2xl border border-amber-300/80 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <div className="space-y-0.5">
                  <div className="font-semibold">
                    {combinedErrorCode === "TABLE_MISSING"
                      ? tb("Database setup required", "डेटाबेस सेटअप आवश्यक")
                      : tb("Could not load item prices", "दाम लोड नहीं हो सके")}
                  </div>
                  <p className="text-amber-800 dark:text-amber-300">
                    {combinedSyncError}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void refreshItemsAndRates()}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-100 hover:bg-amber-200 dark:hover:bg-amber-800/70 transition self-start sm:self-center shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {t("Retry", "पुनः प्रयास करें")}
              </button>
            </div>
          )}

          {/* Header Bar + Optional Scope Accordion */}
          <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 p-4 space-y-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
                  {tb("Ration Item Prices", "राशन सामान के दाम")}
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {scopeDescription}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {archivedItems.length > 0 && (
                  <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                    {items.length}/{allMasterItems.length}{" "}
                    {t("on", "चालू")}
                  </span>
                )}
                {isGlobalMasterScope && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingItem(null);
                      setItemModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 rounded-xl transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {t("Add Item", "नया सामान")}
                  </button>
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowCustomPriceScopes((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-emerald-700 dark:hover:text-emerald-400 cursor-pointer"
              >
                {showCustomPriceScopes
                  ? t(
                      "Hide vendor / month custom prices",
                      "दुकान / महीने के विशेष दाम छुपाएं"
                    )
                  : t(
                      "Different price for a vendor or month?",
                      "किसी दुकान या महीने का अलग दाम रखें?"
                    )}
                {showCustomPriceScopes ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              {!isGlobalMasterScope && exactScopeOverrides.length > 0 && (
                <button
                  type="button"
                  disabled={rateSaving}
                  onClick={() => void handleClearScope()}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 px-2.5 py-1 rounded-lg transition cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3 h-3" />
                  {t(
                    `Clear ${exactScopeOverrides.length} Custom Price${
                      exactScopeOverrides.length === 1 ? "" : "s"
                    }`,
                    `${exactScopeOverrides.length} विशेष दाम हटाएं`
                  )}
                </button>
              )}
            </div>

            {showCustomPriceScopes && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label
                    htmlFor="rate-scope-vendor"
                    className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1"
                  >
                    {t("Supplier / Vendor", "दुकान चुनें")}
                  </label>
                  <select
                    id="rate-scope-vendor"
                    value={scopeVendorId}
                    onChange={(e) => setScopeVendorId(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  >
                    <option value="">
                      {t("All Suppliers (Standard)", "सभी दुकानें (सामान्य)")}
                    </option>
                    {vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      {t("Month", "महीना")}
                    </span>
                    <div className="inline-flex bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-lg text-[11px]">
                      <button
                        type="button"
                        onClick={() => setScopeMonthEnabled(false)}
                        className={`px-2 py-0.5 rounded-md font-semibold transition cursor-pointer ${
                          !scopeMonthEnabled
                            ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs"
                            : "text-zinc-500 dark:text-zinc-400"
                        }`}
                      >
                        {t("All Months", "सभी महीने")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setScopeMonthEnabled(true)}
                        className={`px-2 py-0.5 rounded-md font-semibold transition cursor-pointer ${
                          scopeMonthEnabled
                            ? "bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs"
                            : "text-zinc-500 dark:text-zinc-400"
                        }`}
                      >
                        {t("Specific Month", "तय महीना")}
                      </button>
                    </div>
                  </div>

                  {scopeMonthEnabled ? (
                    <input
                      type="month"
                      value={scopeYearMonth}
                      onChange={(e) => {
                        if (e.target.value) setScopeYearMonth(e.target.value);
                      }}
                      className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                  ) : (
                    <div className="rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/40 px-3 py-2 text-xs text-zinc-500 dark:text-zinc-400">
                      {t("Applies to every month", "हर महीने पर लागू होगा")}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>

          {rateError && (
            <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
              {rateError}
            </div>
          )}

          {/* Save / Dirty Action Bar */}
          {(dirtySummary.dirtyCount > 0 ||
            dirtySummary.invalidIds.length > 0 ||
            rateSavedNotice) && (
            <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/80 dark:bg-emerald-950/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                {dirtySummary.dirtyCount > 0 ||
                dirtySummary.invalidIds.length > 0 ? (
                  <span>
                    {t(
                      `${dirtySummary.dirtyCount} unsaved price change${
                        dirtySummary.dirtyCount === 1 ? "" : "s"
                      }`,
                      `${dirtySummary.dirtyCount} दाम बदलाव सेव बाकी`
                    )}
                    {dirtySummary.invalidIds.length > 0
                      ? ` (${dirtySummary.invalidIds.length} ${t(
                          "invalid",
                          "अमान्य"
                        )})`
                      : ""}
                  </span>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>{rateSavedNotice}</span>
                  </>
                )}
              </div>

              {(dirtySummary.dirtyCount > 0 ||
                dirtySummary.invalidIds.length > 0) && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={rateSaving}
                    onClick={() => {
                      setDraftInputs({});
                      setRateError(null);
                    }}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold text-zinc-700 dark:text-zinc-300 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer disabled:opacity-50"
                  >
                    {t("Discard", "हटाएं")}
                  </button>
                  <button
                    type="button"
                    disabled={rateSaving || dirtySummary.invalidIds.length > 0}
                    onClick={() => void handleSaveRateCard()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {rateSaving
                      ? t("Saving...", "सेव हो रहा है...")
                      : t("Save Prices", "दाम सेव करें")}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Items & Prices Table */}
          <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            {itemsLoading && allMasterItems.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                {t("Loading item prices...", "दाम लोड हो रहे हैं...")}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-zinc-50 dark:bg-zinc-900/60 text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-800">
                    <tr>
                      <th className="py-2.5 pl-4 pr-2 font-semibold">
                        {t("On/Off • Item", "चालू/बंद • सामान")}
                      </th>
                      {isGlobalMasterScope ? (
                        <th className="py-2.5 px-2 font-semibold text-right">
                          GST
                        </th>
                      ) : (
                        <th className="py-2.5 px-2 font-semibold text-right">
                          {t("Standard", "सामान्य")}
                        </th>
                      )}
                      <th className="py-2.5 pl-2 pr-4 font-semibold text-right">
                        {isGlobalMasterScope
                          ? t("Price (₹)", "दाम (₹)")
                          : t("Custom Price (₹)", "विशेष दाम (₹)")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                    {allMasterItems.map((item) => {
                      const isOn = item.isActive !== false;
                      const isBusy = busyItemId === item.id;
                      const hasDraft = Object.prototype.hasOwnProperty.call(
                        draftInputs,
                        item.id
                      );
                      const parentInfo = parentResolved[item.id];
                      const existingOverride = exactScopeMap.get(item.id);
                      const title = formatItemTitle(item, lang);

                      const inputValue = hasDraft
                        ? draftInputs[item.id]
                        : isGlobalMasterScope
                        ? String(item.defaultRate)
                        : existingOverride !== undefined
                        ? String(existingOverride)
                        : "";

                      const isOverridden =
                        !isGlobalMasterScope &&
                        (hasDraft
                          ? draftInputs[item.id].trim() !== ""
                          : existingOverride !== undefined);

                      const sourceMeta =
                        RATE_SOURCE_SHORT[
                          parentInfo?.baseSource ?? "GLOBAL_DEFAULT"
                        ];

                      return (
                        <tr
                          key={item.id}
                          className={
                            isOn
                              ? ""
                              : "bg-zinc-50/60 dark:bg-zinc-950/30 opacity-65"
                          }
                        >
                          <td className="py-2.5 pl-4 pr-2">
                            <div className="flex items-start gap-2.5 min-w-[165px]">
                              <button
                                type="button"
                                role="switch"
                                aria-checked={isOn}
                                disabled={isBusy}
                                aria-label={
                                  isOn
                                    ? `${t("Turn off", "बंद करें")}: ${title.primary}`
                                    : `${t("Turn on", "चालू करें")}: ${title.primary}`
                                }
                                onClick={() =>
                                  void handleToggleItemActive(item, "rates")
                                }
                                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer mt-0.5 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 disabled:opacity-50 ${
                                  isOn
                                    ? "bg-emerald-600"
                                    : "bg-zinc-300 dark:bg-zinc-700"
                                }`}
                              >
                                <span
                                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                                    isOn
                                      ? "translate-x-[18px]"
                                      : "translate-x-[3px]"
                                  }`}
                                />
                              </button>

                              <div className="min-w-0">
                                <div className="font-semibold text-zinc-900 dark:text-zinc-100 flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={
                                      isOn
                                        ? ""
                                        : "line-through text-zinc-500 dark:text-zinc-400"
                                    }
                                  >
                                    {item.slNo}. {title.primary}
                                  </span>
                                  {item.isGovtSupplied && (
                                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                                      {t("Govt Free", "सरकारी निःशुल्क")}
                                    </span>
                                  )}
                                  {!isOn && (
                                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                                      {t("Off", "बंद")}
                                    </span>
                                  )}
                                  {isGlobalMasterScope && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingItem(item);
                                        setItemModalOpen(true);
                                      }}
                                      title={`${t("Edit", "बदलें")} ${item.name}`}
                                      className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                                    >
                                      <Pencil className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                                {title.secondary && (
                                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                    {title.secondary}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>

                          {isGlobalMasterScope ? (
                            <td className="py-2.5 px-2 text-right font-mono-num text-zinc-500 dark:text-zinc-400">
                              {item.gstRate}%
                            </td>
                          ) : (
                            <td className="py-2.5 px-2 text-right font-mono-num">
                              <div className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                                ₹{parentInfo?.rate ?? item.defaultRate}
                              </div>
                              <div className="text-[10px] text-zinc-400">
                                {t(sourceMeta.en, sourceMeta.hi)}
                              </div>
                            </td>
                          )}

                          <td className="py-2.5 pl-2 pr-4 text-right">
                            <div className="inline-flex items-center gap-1 font-mono-num">
                              <span className="text-zinc-400">₹</span>
                              <input
                                type="number"
                                inputMode="decimal"
                                min={0}
                                step="0.01"
                                placeholder={
                                  isGlobalMasterScope
                                    ? "0"
                                    : String(
                                        parentInfo?.rate ?? item.defaultRate
                                      )
                                }
                                value={inputValue}
                                onChange={(e) => {
                                  setRateSavedNotice(null);
                                  setRateError(null);
                                  setDraftInputs((prev) => ({
                                    ...prev,
                                    [item.id]: e.target.value,
                                  }));
                                }}
                                aria-label={`${t("Price for", "दाम:")} ${
                                  item.name
                                }`}
                                className={`w-20 text-right rounded-lg border px-2 py-1 text-xs font-semibold transition ${
                                  hasDraft
                                    ? "border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/30 text-emerald-950 dark:text-emerald-100"
                                    : isOverridden
                                    ? "border-sky-400 dark:border-sky-700 bg-sky-50/50 dark:bg-sky-950/30 text-zinc-900 dark:text-zinc-100"
                                    : "border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100"
                                }`}
                              />
                              <span className="text-[11px] text-zinc-400">
                                /{item.unit}
                              </span>
                              {!isGlobalMasterScope &&
                                (existingOverride !== undefined ||
                                  (hasDraft && inputValue !== "")) && (
                                  <button
                                    type="button"
                                    title={t(
                                      "Use standard price",
                                      "सामान्य दाम इस्तेमाल करें"
                                    )}
                                    onClick={() => {
                                      setRateSavedNotice(null);
                                      setDraftInputs((prev) => {
                                        if (existingOverride !== undefined) {
                                          return { ...prev, [item.id]: "" };
                                        }
                                        const next = { ...prev };
                                        delete next[item.id];
                                        return next;
                                      });
                                    }}
                                    className="p-1 rounded-md text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

        </div>
      )}

      {/* Tab 3: Govt Menu Register */}
      {tab === "menu" && (
        <div className="space-y-3">
          {normsError && (
            <div className="rounded-2xl border border-amber-300/80 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <div className="space-y-0.5">
                  <div className="font-semibold">
                    {normsErrorCode === "TABLE_MISSING"
                      ? tb(
                          "Menu database setup required",
                          "मेनू डेटाबेस सेटअप आवश्यक"
                        )
                      : tb("Could not load menu rules", "मेनू नियम लोड नहीं हो सके")}
                  </div>
                  <p className="text-amber-800 dark:text-amber-300">
                    {normsError}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void refreshNorms()}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-100 hover:bg-amber-200 dark:hover:bg-amber-800/70 transition self-start sm:self-center shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {t("Retry", "पुनः प्रयास करें")}
              </button>
            </div>
          )}

          {/* Menu Header & Edit Lock Toggle */}
          <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 p-4 flex flex-wrap items-center justify-between gap-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div>
              <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
                {tb("PM POSHAN Daily Menu Norms", "PM POSHAN दैनिक मेनू मानक")}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {editingMenu
                  ? t(
                      "Editing unlocked — change quantities per student or add new rules.",
                      "संपादन खुला है — प्रति छात्र ग्राम बदलें या नया नियम जोड़ें।"
                    )
                  : t(
                      "Pre-set government grams per child. Locked to prevent accidental edits.",
                      "सरकार द्वारा तय प्रति बच्चा मात्रा। गलती से बदलाव रोकने के लिए लॉक है।"
                    )}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {editingMenu && (
                <button
                  type="button"
                  onClick={() => {
                    setNormActionError(null);
                    setShowAddNormForm((v) => !v);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 px-3 py-1.5 rounded-xl transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {showAddNormForm
                    ? t("Close Form", "फॉर्म बंद करें")
                    : t("Add Rule", "नियम जोड़ें")}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setEditingMenu((v) => !v);
                  setShowAddNormForm(false);
                  setNormDrafts({});
                  setNormActionError(null);
                }}
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl transition cursor-pointer ${
                  editingMenu
                    ? "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950"
                    : "bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700"
                }`}
              >
                {editingMenu ? (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    {t("Done Editing", "लॉक करें")}
                  </>
                ) : (
                  <>
                    <Pencil className="w-3.5 h-3.5" />
                    {t("Edit Menu", "मेनू बदलें")}
                  </>
                )}
              </button>
            </div>
          </section>

          {normActionError && (
            <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
              {normActionError}
            </div>
          )}

          {(normDirtySummary.dirtyCount > 0 ||
            normDirtySummary.invalidIds.length > 0 ||
            normSavedNotice) && (
            <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/80 dark:bg-emerald-950/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                {normDirtySummary.dirtyCount > 0 ||
                normDirtySummary.invalidIds.length > 0 ? (
                  <span>
                    {t(
                      `${normDirtySummary.dirtyCount} unsaved change${
                        normDirtySummary.dirtyCount === 1 ? "" : "s"
                      }`,
                      `${normDirtySummary.dirtyCount} बदलाव सेव बाकी`
                    )}
                    {normDirtySummary.invalidIds.length > 0
                      ? ` (${normDirtySummary.invalidIds.length} ${t(
                          "invalid",
                          "अमान्य"
                        )})`
                      : ""}
                  </span>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>{normSavedNotice}</span>
                  </>
                )}
              </div>

              {(normDirtySummary.dirtyCount > 0 ||
                normDirtySummary.invalidIds.length > 0) && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={normsSaving}
                    onClick={() => {
                      setNormDrafts({});
                      setNormActionError(null);
                    }}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold text-zinc-700 dark:text-zinc-300 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer disabled:opacity-50"
                  >
                    {t("Discard", "हटाएं")}
                  </button>
                  <button
                    type="button"
                    disabled={
                      normsSaving || normDirtySummary.invalidIds.length > 0
                    }
                    onClick={() => void handleSaveNormChanges()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {normsSaving
                      ? t("Saving...", "सेव हो रहा है...")
                      : t("Save Menu", "मेनू सेव करें")}
                  </button>
                </div>
              )}
            </div>
          )}

          {editingMenu && showAddNormForm && (
            <form
              onSubmit={(e) => void handleAddNormRule(e)}
              className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
            >
              <div>
                <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  {t("Day", "दिन")}
                </label>
                <select
                  value={newNormWeekday}
                  onChange={(e) =>
                    setNewNormWeekday(e.target.value as NormWeekday)
                  }
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2.5 py-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100"
                >
                  {DAY_ORDER.map((d) => (
                    <option key={d.key} value={d.key}>
                      {lang === "hi" ? d.hindi : d.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  {t("Item", "सामान")}
                </label>
                <select
                  value={newNormItemId}
                  onChange={(e) => setNewNormItemId(e.target.value)}
                  disabled={availableItemsForWeekday.length === 0}
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2.5 py-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100 disabled:opacity-50"
                >
                  {availableItemsForWeekday.length === 0 ? (
                    <option value="">
                      {t("All items already added", "सभी सामान जुड़े हैं")}
                    </option>
                  ) : (
                    availableItemsForWeekday.map((item) => (
                      <option key={item.id} value={item.id}>
                        {formatItemTitle(item, lang).primary} (
                        {item.unit === "PCS" ? "PCS" : "g"})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    {t("Class 1–5", "कक्षा 1–5")}
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.25"
                    min={0}
                    value={newNormG15}
                    onChange={(e) => setNewNormG15(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2.5 py-2 text-xs font-semibold font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                    {t("Class 6–8", "कक्षा 6–8")}
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.25"
                    min={0}
                    value={newNormG68}
                    onChange={(e) => setNewNormG68(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2.5 py-2 text-xs font-semibold font-mono-num"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={addingNorm || !newNormItemId}
                className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3 py-2 transition cursor-pointer disabled:opacity-50"
              >
                {addingNorm
                  ? t("Adding...", "जोड़ रहे हैं...")
                  : t("Add Rule", "नियम जोड़ें")}
              </button>
            </form>
          )}

          <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            {normsLoading && norms.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                {t("Loading menu chart...", "मेनू चार्ट लोड हो रहा है...")}
              </div>
            ) : (
              <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {DAY_ORDER.map((day) => {
                  const rules = norms.filter((r) => r.weekday === day.key);
                  return (
                    <div key={day.key} className="p-4 space-y-2.5">
                      <div className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                        {lang === "hi" ? day.hindi : day.label}{" "}
                        <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400">
                          • {lang === "hi" ? day.label : day.hindi}
                        </span>
                      </div>

                      {rules.length === 0 ? (
                        <div className="text-xs text-zinc-400 dark:text-zinc-500">
                          {t(
                            `No extra items mapped for ${day.label}.`,
                            `${day.hindi} के लिए कोई अतिरिक्त सामान नहीं है।`
                          )}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {rules.map((rule) => {
                            const item = itemMap.get(rule.itemId);
                            const title = item
                              ? formatItemTitle(item, lang)
                              : { primary: rule.itemId, secondary: null };
                            const suffix = rule.unit === "G" ? "g" : "pc";
                            const draft = normDrafts[rule.id];
                            const val15 =
                              draft?.g15 !== undefined
                                ? draft.g15
                                : String(rule.gramsOrQty1To5);
                            const val68 =
                              draft?.g68 !== undefined
                                ? draft.g68
                                : String(rule.gramsOrQty6To8);

                            const isItemOn = item ? item.isActive !== false : true;
                            const isBusyItem = item ? busyItemId === item.id : false;

                            return (
                              <div
                                key={rule.id}
                                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-xs transition ${
                                  isItemOn
                                    ? "bg-zinc-50 dark:bg-zinc-950/60 border-zinc-200/70 dark:border-zinc-800"
                                    : "bg-zinc-100/70 dark:bg-zinc-950/30 border-zinc-200/50 dark:border-zinc-800/60 opacity-65"
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  {item && (
                                    <button
                                      type="button"
                                      role="switch"
                                      aria-checked={isItemOn}
                                      disabled={isBusyItem}
                                      aria-label={
                                        isItemOn
                                          ? `${t("Turn off", "बंद करें")}: ${title.primary}`
                                          : `${t("Turn on", "चालू करें")}: ${title.primary}`
                                      }
                                      onClick={() =>
                                        void handleToggleItemActive(item, "menu")
                                      }
                                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500/40 disabled:opacity-50 ${
                                        isItemOn
                                          ? "bg-emerald-600"
                                          : "bg-zinc-300 dark:bg-zinc-700"
                                      }`}
                                    >
                                      <span
                                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                                          isItemOn
                                            ? "translate-x-[18px]"
                                            : "translate-x-[3px]"
                                        }`}
                                      />
                                    </button>
                                  )}
                                  <div className="min-w-0">
                                    <div
                                      className={`font-semibold truncate ${
                                        isItemOn
                                          ? "text-zinc-900 dark:text-zinc-100"
                                          : "text-zinc-500 dark:text-zinc-400 line-through"
                                      }`}
                                    >
                                      {title.primary}
                                    </div>
                                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                      {!isItemOn ? (
                                        <span className="text-rose-600 dark:text-rose-400 font-medium">
                                          {t("Off • Not in bills", "बंद • बिल में नहीं")}
                                        </span>
                                      ) : (
                                        title.secondary
                                      )}
                                    </div>
                                  </div>
                                </div>

                                {editingMenu ? (
                                  <div className="flex items-center gap-1.5 shrink-0 font-mono-num">
                                    <label className="flex items-center gap-1 text-zinc-600 dark:text-zinc-400">
                                      <span>1–5:</span>
                                      <input
                                        type="number"
                                        inputMode="decimal"
                                        step="0.25"
                                        min={0}
                                        value={val15}
                                        onChange={(e) => {
                                          setNormSavedNotice(null);
                                          setNormActionError(null);
                                          setNormDrafts((prev) => ({
                                            ...prev,
                                            [rule.id]: {
                                              ...prev[rule.id],
                                              g15: e.target.value,
                                            },
                                          }));
                                        }}
                                        className="w-12 text-center rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-1 py-0.5 font-semibold text-zinc-900 dark:text-zinc-100"
                                      />
                                      <span>{suffix}</span>
                                    </label>
                                    <label className="flex items-center gap-1 text-zinc-600 dark:text-zinc-400">
                                      <span>6–8:</span>
                                      <input
                                        type="number"
                                        inputMode="decimal"
                                        step="0.25"
                                        min={0}
                                        value={val68}
                                        onChange={(e) => {
                                          setNormSavedNotice(null);
                                          setNormActionError(null);
                                          setNormDrafts((prev) => ({
                                            ...prev,
                                            [rule.id]: {
                                              ...prev[rule.id],
                                              g68: e.target.value,
                                            },
                                          }));
                                        }}
                                        className="w-12 text-center rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-1 py-0.5 font-semibold text-zinc-900 dark:text-zinc-100"
                                      />
                                      <span>{suffix}</span>
                                    </label>
                                    <button
                                      type="button"
                                      disabled={
                                        deletingNormId === rule.id ||
                                        normsSaving
                                      }
                                      onClick={() =>
                                        void handleDeleteNormRule(rule.id)
                                      }
                                      title={t("Remove rule", "नियम हटाएं")}
                                      className="p-1 text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer disabled:opacity-50"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-1.5 shrink-0 font-mono-num">
                                    <span className="px-2 py-0.5 rounded-md bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 font-semibold">
                                      1–5: {rule.gramsOrQty1To5}
                                      {suffix}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-md bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 font-semibold">
                                      6–8: {rule.gramsOrQty6To8}
                                      {suffix}
                                    </span>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      <ItemFormModal
        open={itemModalOpen}
        initialItem={editingItem}
        onClose={() => setItemModalOpen(false)}
        onSubmit={handleSaveItemModal}
      />
    </div>
  );
}
