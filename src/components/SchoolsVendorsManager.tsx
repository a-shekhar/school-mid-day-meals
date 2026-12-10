"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Archive,
  ArrowUpRight,
  Building2,
  Pencil,
  Plus,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Search,
  Store,
} from "lucide-react";
import { SchoolFormModal } from "@/components/SchoolFormModal";
import { VendorFormModal } from "@/components/VendorFormModal";
import { useLanguage } from "@/context/LanguageContext";
import { useMdm } from "@/context/MdmContext";
import type { School, SchoolInput, Vendor, VendorInput } from "@/types/mdm";

export function SchoolsVendorsManager() {
  const { t, tb } = useLanguage();
  const {
    invoices,
    vendors,
    archivedVendors,
    vendorsLoading,
    vendorsError,
    vendorsErrorCode,
    refreshVendors,
    createVendor,
    updateVendor,
    deleteVendor,
    restoreVendor,
    schools,
    archivedSchools,
    schoolsLoading,
    schoolsError,
    schoolsErrorCode,
    refreshSchools,
    createSchool,
    updateSchool,
    deleteSchool,
    restoreSchool,
  } = useMdm();

  // Schools UI state
  const [schoolViewMode, setSchoolViewMode] = useState<"active" | "archived">(
    "active"
  );
  const [schoolQuery, setSchoolQuery] = useState("");
  const [schoolModalOpen, setSchoolModalOpen] = useState(false);
  const [editingSchool, setEditingSchool] = useState<School | null>(null);
  const [confirmArchiveSchoolId, setConfirmArchiveSchoolId] = useState<
    string | null
  >(null);
  const [busySchoolId, setBusySchoolId] = useState<string | null>(null);
  const [schoolActionError, setSchoolActionError] = useState<string | null>(
    null
  );

  // Vendors UI state
  const [vendorViewMode, setVendorViewMode] = useState<"active" | "archived">(
    "active"
  );
  const [vendorQuery, setVendorQuery] = useState("");
  const [vendorModalOpen, setVendorModalOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState<Vendor | null>(null);
  const [confirmArchiveVendorId, setConfirmArchiveVendorId] = useState<
    string | null
  >(null);
  const [busyVendorId, setBusyVendorId] = useState<string | null>(null);
  const [vendorActionError, setVendorActionError] = useState<string | null>(
    null
  );

  const visibleSchools =
    schoolViewMode === "active" ? schools : archivedSchools;
  const visibleVendors =
    vendorViewMode === "active" ? vendors : archivedVendors;

  const billCountBySchool = useMemo(() => {
    const map = new Map<string, number>();
    for (const inv of invoices) {
      map.set(inv.buyer.id, (map.get(inv.buyer.id) ?? 0) + 1);
    }
    return map;
  }, [invoices]);

  const filteredSchools = useMemo(() => {
    const q = schoolQuery.trim().toLowerCase();
    if (!q) return visibleSchools;
    return visibleSchools.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.udiseCode.toLowerCase().includes(q) ||
        s.blockName.toLowerCase().includes(q) ||
        s.district.toLowerCase().includes(q) ||
        s.headmasterName.toLowerCase().includes(q)
    );
  }, [visibleSchools, schoolQuery]);

  const filteredVendors = useMemo(() => {
    const q = vendorQuery.trim().toLowerCase();
    if (!q) return visibleVendors;
    return visibleVendors.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        v.gstin.toLowerCase().includes(q) ||
        v.address.toLowerCase().includes(q) ||
        v.bankName.toLowerCase().includes(q) ||
        (v.mobile ?? "").toLowerCase().includes(q)
    );
  }, [visibleVendors, vendorQuery]);

  function openCreateSchoolModal() {
    setEditingSchool(null);
    setSchoolActionError(null);
    setSchoolModalOpen(true);
  }

  function openEditSchoolModal(school: School) {
    setEditingSchool(school);
    setSchoolActionError(null);
    setSchoolModalOpen(true);
  }

  async function handleSaveSchool(values: SchoolInput) {
    if (editingSchool) {
      await updateSchool(editingSchool.id, values);
    } else {
      await createSchool(values);
      setSchoolViewMode("active");
    }
  }

  async function handleArchiveSchool(schoolId: string) {
    setSchoolActionError(null);
    setBusySchoolId(schoolId);
    try {
      await deleteSchool(schoolId);
      setConfirmArchiveSchoolId(null);
    } catch (err) {
      setSchoolActionError(
        err instanceof Error
          ? err.message
          : t("Failed to remove school.", "विद्यालय हटाया नहीं जा सका।")
      );
    } finally {
      setBusySchoolId(null);
    }
  }

  async function handleRestoreSchool(schoolId: string) {
    setSchoolActionError(null);
    setBusySchoolId(schoolId);
    try {
      await restoreSchool(schoolId);
    } catch (err) {
      setSchoolActionError(
        err instanceof Error
          ? err.message
          : t("Failed to restore school.", "विद्यालय वापस नहीं जुड़ सका।")
      );
    } finally {
      setBusySchoolId(null);
    }
  }

  function openCreateVendorModal() {
    setEditingVendor(null);
    setVendorActionError(null);
    setVendorModalOpen(true);
  }

  function openEditVendorModal(vendor: Vendor) {
    setEditingVendor(vendor);
    setVendorActionError(null);
    setVendorModalOpen(true);
  }

  async function handleSaveVendor(values: VendorInput) {
    if (editingVendor) {
      await updateVendor(editingVendor.id, values);
    } else {
      await createVendor(values);
      setVendorViewMode("active");
    }
  }

  async function handleArchiveVendor(vendorId: string) {
    setVendorActionError(null);
    setBusyVendorId(vendorId);
    try {
      await deleteVendor(vendorId);
      setConfirmArchiveVendorId(null);
    } catch (err) {
      setVendorActionError(
        err instanceof Error
          ? err.message
          : t("Failed to remove supplier.", "दुकान हटाई नहीं जा सकी।")
      );
    } finally {
      setBusyVendorId(null);
    }
  }

  async function handleRestoreVendor(vendorId: string) {
    setVendorActionError(null);
    setBusyVendorId(vendorId);
    try {
      await restoreVendor(vendorId);
    } catch (err) {
      setVendorActionError(
        err instanceof Error
          ? err.message
          : t("Failed to restore supplier.", "दुकान वापस नहीं जुड़ सकी।")
      );
    } finally {
      setBusyVendorId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Sync Error Banners */}
      {schoolsError && (
        <div className="rounded-2xl border border-amber-300/80 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div className="space-y-1">
              <div className="font-semibold">
                {schoolsErrorCode === "SUPABASE_NOT_CONFIGURED"
                  ? tb("Database connection needed", "डेटाबेस कनेक्शन आवश्यक")
                  : tb("Could not load schools", "विद्यालय लोड नहीं हो सके")}
              </div>
              <p className="text-amber-800 dark:text-amber-300">
                {schoolsError}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void refreshSchools()}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-100 hover:bg-amber-200 dark:hover:bg-amber-800/70 transition self-start sm:self-center shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {t("Retry", "पुनः प्रयास करें")}
          </button>
        </div>
      )}

      {vendorsError && (
        <div className="rounded-2xl border border-amber-300/80 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div className="space-y-1">
              <div className="font-semibold">
                {vendorsErrorCode === "SUPABASE_NOT_CONFIGURED"
                  ? tb("Database connection needed", "डेटाबेस कनेक्शन आवश्यक")
                  : tb("Could not load suppliers", "दुकान लोड नहीं हो सकी")}
              </div>
              <p className="text-amber-800 dark:text-amber-300">
                {vendorsError}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void refreshVendors()}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-100 hover:bg-amber-200 dark:hover:bg-amber-800/70 transition self-start sm:self-center shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {t("Retry", "पुनः प्रयास करें")}
          </button>
        </div>
      )}

      {schoolActionError && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300">
          {schoolActionError}
        </div>
      )}

      {vendorActionError && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-300">
          {vendorActionError}
        </div>
      )}

      {/* Schools Section */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
                {tb("Your Schools", "आपके विद्यालय")} ({schools.length})
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {t(
                  "Schools or kitchens you prepare monthly bills for",
                  "विद्यालय या रसोई जिनके लिए आप मासिक बिल बनाते हैं"
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {archivedSchools.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSchoolViewMode((m) =>
                    m === "active" ? "archived" : "active"
                  );
                  setConfirmArchiveSchoolId(null);
                }}
                className="text-xs font-medium text-zinc-600 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 px-3 py-2 rounded-xl transition cursor-pointer"
              >
                {schoolViewMode === "active"
                  ? `${t("Archived", "आर्काइव")} (${archivedSchools.length})`
                  : t("Show Active", "सक्रिय दिखाएं")}
              </button>
            )}
            <button
              type="button"
              onClick={openCreateSchoolModal}
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-xs font-semibold px-3.5 py-2 rounded-xl shadow-xs transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {t("Add School", "विद्यालय जोड़ें")}
            </button>
          </div>
        </div>

        {visibleSchools.length > 3 && (
          <div className="px-5 py-2.5 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/30">
            <div className="relative max-w-xs">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={schoolQuery}
                onChange={(e) => setSchoolQuery(e.target.value)}
                placeholder={t(
                  "Search school or block...",
                  "विद्यालय या प्रखंड खोजें..."
                )}
                className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>
          </div>
        )}

        {schoolsLoading && visibleSchools.length === 0 ? (
          <div className="p-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
            {t("Loading schools...", "विद्यालय लोड हो रहे हैं...")}
          </div>
        ) : filteredSchools.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <div className="space-y-1">
              <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {schoolQuery.trim()
                  ? t("No matching schools found", "कोई विद्यालय नहीं मिला")
                  : schoolViewMode === "active"
                  ? t("No schools added yet", "अभी कोई विद्यालय नहीं जोड़ा गया")
                  : t("No archived schools", "कोई आर्काइव विद्यालय नहीं")}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
                {schoolQuery.trim()
                  ? t("Try a different search word.", "कोई दूसरा शब्द खोजें।")
                  : schoolViewMode === "active"
                  ? t(
                      "Add your school with its Class 1–5 and 6–8 student counts to start creating bills.",
                      "बिल बनाना शुरू करने के लिए अपने विद्यालय और कक्षा 1–5 व 6–8 के बच्चों की संख्या जोड़ें।"
                    )
                  : t(
                      "Removed schools can be restored here anytime.",
                      "हटाए गए विद्यालय यहां से कभी भी वापस जोड़े जा सकते हैं।"
                    )}
              </p>
            </div>
            {schoolViewMode === "active" && !schoolQuery.trim() && (
              <button
                type="button"
                onClick={openCreateSchoolModal}
                className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-2 rounded-xl transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {t("Add First School", "पहला विद्यालय जोड़ें")}
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
            {filteredSchools.map((school) => {
              const isBusy = busySchoolId === school.id;
              const isConfirming = confirmArchiveSchoolId === school.id;
              const totalEnrolled = school.enrolled1To5 + school.enrolled6To8;
              const billCount = billCountBySchool.get(school.id) ?? 0;

              return (
                <div
                  key={school.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-sm text-zinc-950 dark:text-zinc-50">
                        {school.name}
                      </h3>
                      {school.schoolType === "KMS_BLOCK" && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300">
                          {t("KMS Kitchen", "KMS रसोई")}
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-zinc-500 dark:text-zinc-400">
                      {school.blockName}, {school.district} •{" "}
                      <span className="font-mono-num font-medium text-zinc-700 dark:text-zinc-300">
                        {totalEnrolled} {t("students", "बच्चे")}
                      </span>{" "}
                      (1–5: {school.enrolled1To5}, 6–8: {school.enrolled6To8})
                    </div>
                  </div>

                  {schoolViewMode === "active" ? (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {billCount > 0 && (
                        <Link
                          href={`/invoices?school=${school.id}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 px-3 py-1.5 rounded-xl transition"
                        >
                          <ReceiptText className="w-3.5 h-3.5" />
                          {t(`Bills (${billCount})`, `बिल (${billCount})`)}
                        </Link>
                      )}

                      <Link
                        href={`/attendance?school=${school.id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 px-3 py-1.5 rounded-xl transition"
                      >
                        {t("Create Bill", "बिल बनाएं")}
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>

                      <button
                        type="button"
                        onClick={() => openEditSchoolModal(school)}
                        disabled={isBusy}
                        className="inline-flex items-center gap-1 text-xs font-medium text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 px-3 py-1.5 rounded-xl transition cursor-pointer disabled:opacity-50"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        {t("Edit", "बदलें")}
                      </button>

                      {isConfirming ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleArchiveSchool(school.id)}
                            disabled={isBusy}
                            className="text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 px-3 py-1.5 rounded-xl transition cursor-pointer disabled:opacity-50"
                          >
                            {isBusy
                              ? t("Removing...", "हटा रहे हैं...")
                              : t("Confirm", "पक्का हटाएं")}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmArchiveSchoolId(null)}
                            disabled={isBusy}
                            className="text-xs font-medium text-zinc-600 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 px-2.5 py-1.5 rounded-xl cursor-pointer"
                          >
                            {t("Cancel", "रद्द")}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmArchiveSchoolId(school.id)}
                          disabled={isBusy}
                          aria-label={`${t("Archive", "आर्काइव")} ${school.name}`}
                          className="p-1.5 rounded-xl text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer disabled:opacity-50"
                        >
                          <Archive className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleRestoreSchool(school.id)}
                      disabled={isBusy}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 px-3 py-1.5 rounded-xl transition self-start sm:self-center shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {isBusy
                        ? t("Restoring...", "वापस जोड़ रहे हैं...")
                        : t("Restore", "वापस लाएं")}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Vendors / Suppliers Section */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/90 dark:border-zinc-800 overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-400 flex items-center justify-center shrink-0">
              <Store className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-zinc-950 dark:text-zinc-50">
                {tb("Ration Suppliers / Shops", "राशन दुकान / सप्लायर")} (
                {vendors.length})
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {t(
                  "Kirana stores whose name and bank details print on invoices",
                  "किराना दुकानें जिनका नाम और बैंक खाता बिल पर छपता है"
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {archivedVendors.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setVendorViewMode((m) =>
                    m === "active" ? "archived" : "active"
                  );
                  setConfirmArchiveVendorId(null);
                }}
                className="text-xs font-medium text-zinc-600 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 px-3 py-2 rounded-xl transition cursor-pointer"
              >
                {vendorViewMode === "active"
                  ? `${t("Archived", "आर्काइव")} (${archivedVendors.length})`
                  : t("Show Active", "सक्रिय दिखाएं")}
              </button>
            )}
            <button
              type="button"
              onClick={openCreateVendorModal}
              className="inline-flex items-center gap-1.5 bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-xs font-semibold px-3.5 py-2 rounded-xl shadow-xs transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {t("Add Supplier", "दुकान जोड़ें")}
            </button>
          </div>
        </div>

        {visibleVendors.length > 3 && (
          <div className="px-5 py-2.5 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/30">
            <div className="relative max-w-xs">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={vendorQuery}
                onChange={(e) => setVendorQuery(e.target.value)}
                placeholder={t(
                  "Search supplier, GSTIN, mobile...",
                  "दुकान, GSTIN, मोबाइल खोजें..."
                )}
                className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              />
            </div>
          </div>
        )}

        {vendorsLoading && visibleVendors.length === 0 ? (
          <div className="p-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
            {t("Loading suppliers...", "दुकानें लोड हो रही हैं...")}
          </div>
        ) : filteredVendors.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <div className="space-y-1">
              <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {vendorQuery.trim()
                  ? t("No matching suppliers found", "कोई दुकान नहीं मिली")
                  : vendorViewMode === "active"
                  ? t("No suppliers added yet", "अभी कोई दुकान नहीं जोड़ी गई")
                  : t("No archived suppliers", "कोई आर्काइव दुकान नहीं")}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
                {vendorQuery.trim()
                  ? t("Try a different search word.", "कोई दूसरा शब्द खोजें।")
                  : vendorViewMode === "active"
                  ? t(
                      "Add your kirana shop or ration supplier so bills have seller details.",
                      "किराना दुकान जोड़ें ताकि बिल पर विक्रेता का नाम छप सके।"
                    )
                  : t(
                      "Removed suppliers can be restored here anytime.",
                      "हटाई गई दुकानें यहां से कभी भी वापस जोड़ी जा सकती हैं।"
                    )}
              </p>
            </div>
            {vendorViewMode === "active" && !vendorQuery.trim() && (
              <button
                type="button"
                onClick={openCreateVendorModal}
                className="inline-flex items-center gap-1.5 bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-xs font-semibold px-4 py-2 rounded-xl transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {t("Add First Supplier", "पहली दुकान जोड़ें")}
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
            {filteredVendors.map((vendor) => {
              const isBusy = busyVendorId === vendor.id;
              const isConfirming = confirmArchiveVendorId === vendor.id;

              return (
                <div
                  key={vendor.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-sm text-zinc-950 dark:text-zinc-50">
                        {vendor.name}
                      </h3>
                      {vendor.gstin && (
                        <span className="text-[11px] text-zinc-400 font-mono-num">
                          GSTIN {vendor.gstin}
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-zinc-500 dark:text-zinc-400 flex flex-wrap gap-x-2 gap-y-0.5">
                      {vendor.address && <span>{vendor.address}</span>}
                      {vendor.mobile && (
                        <span className="font-mono-num">
                          • {t("Mob:", "मोबाइल:")} {vendor.mobile}
                        </span>
                      )}
                      {vendor.bankName && (
                        <span>
                          • {vendor.bankName}
                          {vendor.bankAccountNo
                            ? ` (${vendor.bankAccountNo})`
                            : ""}
                        </span>
                      )}
                    </div>
                  </div>

                  {vendorViewMode === "active" ? (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditVendorModal(vendor)}
                        disabled={isBusy}
                        className="inline-flex items-center gap-1 text-xs font-medium text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 px-3 py-1.5 rounded-xl transition cursor-pointer disabled:opacity-50"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        {t("Edit", "बदलें")}
                      </button>

                      {isConfirming ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleArchiveVendor(vendor.id)}
                            disabled={isBusy}
                            className="text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 px-3 py-1.5 rounded-xl transition cursor-pointer disabled:opacity-50"
                          >
                            {isBusy
                              ? t("Removing...", "हटा रहे हैं...")
                              : t("Confirm", "पक्का हटाएं")}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmArchiveVendorId(null)}
                            disabled={isBusy}
                            className="text-xs font-medium text-zinc-600 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 px-2.5 py-1.5 rounded-xl cursor-pointer"
                          >
                            {t("Cancel", "रद्द")}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmArchiveVendorId(vendor.id)}
                          disabled={isBusy}
                          aria-label={`${t("Archive", "आर्काइव")} ${vendor.name}`}
                          className="p-1.5 rounded-xl text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer disabled:opacity-50"
                        >
                          <Archive className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleRestoreVendor(vendor.id)}
                      disabled={isBusy}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 px-3 py-1.5 rounded-xl transition self-start sm:self-center shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {isBusy
                        ? t("Restoring...", "वापस जोड़ रहे हैं...")
                        : t("Restore", "वापस लाएं")}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <SchoolFormModal
        open={schoolModalOpen}
        initialSchool={editingSchool}
        onClose={() => setSchoolModalOpen(false)}
        onSubmit={handleSaveSchool}
      />

      <VendorFormModal
        open={vendorModalOpen}
        initialVendor={editingVendor}
        onClose={() => setVendorModalOpen(false)}
        onSubmit={handleSaveVendor}
      />
    </div>
  );
}
