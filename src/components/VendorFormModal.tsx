"use client";

import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import type { Vendor, VendorInput } from "@/types/mdm";

interface VendorFormModalProps {
  open: boolean;
  initialVendor: Vendor | null;
  onClose: () => void;
  onSubmit: (values: VendorInput) => Promise<void>;
}

const DEFAULT_STATE = process.env.NEXT_PUBLIC_DEFAULT_STATE || "Bihar";
const DEFAULT_STATE_CODE = process.env.NEXT_PUBLIC_DEFAULT_STATE_CODE || "10";

interface FormState {
  name: string;
  gstin: string;
  invoicePrefix: string;
  address: string;
  stateName: string;
  stateCode: string;
  mobile: string;
  bankAccountHolder: string;
  bankName: string;
  bankAccountNo: string;
  branchIfsc: string;
}

function getInitialFormState(vendor: Vendor | null): FormState {
  if (!vendor) {
    return {
      name: "",
      gstin: "",
      invoicePrefix: "",
      address: "",
      stateName: DEFAULT_STATE,
      stateCode: DEFAULT_STATE_CODE,
      mobile: "",
      bankAccountHolder: "",
      bankName: "",
      bankAccountNo: "",
      branchIfsc: "",
    };
  }

  return {
    name: vendor.name,
    gstin: vendor.gstin,
    invoicePrefix: vendor.invoicePrefix,
    address: vendor.address,
    stateName: vendor.stateName || DEFAULT_STATE,
    stateCode: vendor.stateCode || DEFAULT_STATE_CODE,
    mobile: vendor.mobile ?? "",
    bankAccountHolder: vendor.bankAccountHolder,
    bankName: vendor.bankName,
    bankAccountNo: vendor.bankAccountNo,
    branchIfsc: vendor.branchIfsc,
  };
}

function hasExtraVendorDetails(vendor: Vendor | null): boolean {
  if (!vendor) return false;
  return Boolean(
    vendor.bankAccountHolder.trim() ||
      vendor.bankName.trim() ||
      vendor.bankAccountNo.trim() ||
      vendor.branchIfsc.trim() ||
      vendor.invoicePrefix.trim()
  );
}

export function VendorFormModal({
  open,
  initialVendor,
  onClose,
  onSubmit,
}: VendorFormModalProps) {
  const { t, tb } = useLanguage();
  const [form, setForm] = useState<FormState>(() =>
    getInitialFormState(initialVendor)
  );
  const [showMore, setShowMore] = useState(() =>
    hasExtraVendorDetails(initialVendor)
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setForm(getInitialFormState(initialVendor));
    setShowMore(hasExtraVendorDetails(initialVendor));
    setError(null);
    setSubmitting(false);
  }, [open, initialVendor]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !submitting) {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const isEditing = Boolean(initialVendor);

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const name = form.name.trim();
    const gstin = form.gstin.trim().toUpperCase();

    if (name.length < 2) {
      setError(
        t(
          "Supplier name must be at least 2 characters.",
          "दुकान का नाम कम से कम 2 अक्षर का होना चाहिए।"
        )
      );
      return;
    }
    if (gstin.length > 0 && !/^[A-Za-z0-9]{3,20}$/.test(gstin)) {
      setError(
        t(
          "GSTIN must be 3–20 letters or digits if provided.",
          "GSTIN 3 से 20 अक्षर/अंक का होना चाहिए।"
        )
      );
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        name,
        gstin,
        invoicePrefix: form.invoicePrefix.trim(),
        address: form.address.trim(),
        stateName: form.stateName.trim() || DEFAULT_STATE,
        stateCode: form.stateCode.trim() || DEFAULT_STATE_CODE,
        mobile: form.mobile.trim(),
        bankAccountHolder: form.bankAccountHolder.trim(),
        bankName: form.bankName.trim(),
        bankAccountNo: form.bankAccountNo.trim(),
        branchIfsc: form.branchIfsc.trim().toUpperCase(),
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("Failed to save supplier details.", "दुकान सेव नहीं हो सकी।")
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[1px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vendor-modal-title"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="w-full sm:max-w-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-t-2xl sm:rounded-2xl shadow-xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-3">
          <div>
            <h2
              id="vendor-modal-title"
              className="text-base font-bold text-zinc-950 dark:text-zinc-50"
            >
              {isEditing
                ? tb("Edit Supplier", "दुकान बदलें")
                : tb("Add Ration Supplier", "नई राशन दुकान जोड़ें")}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {t(
                "Only the supplier shop name is required to start billing.",
                "बिल शुरू करने के लिए केवल दुकान का नाम भरना ज़रूरी है।"
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label={t("Close dialog", "बंद करें")}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="vendor-name"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
            >
              {t("Supplier / Shop Name", "दुकान / सप्लायर का नाम")}{" "}
              <span className="text-rose-500">*</span>
            </label>
            <input
              id="vendor-name"
              type="text"
              required
              autoFocus
              value={form.name}
              onChange={(e) => updateField("name", e.target.value)}
              placeholder={t(
                "e.g. UPASNA GENERAL & KIRANA STORE",
                "उदा. UPASNA GENERAL & KIRANA STORE"
              )}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="vendor-mobile"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
              >
                {t("Phone Number", "मोबाइल नंबर")}
              </label>
              <input
                id="vendor-mobile"
                type="tel"
                value={form.mobile}
                onChange={(e) => updateField("mobile", e.target.value)}
                placeholder={t("Optional", "वैकल्पिक")}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm font-mono-num text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            <div>
              <label
                htmlFor="vendor-gstin"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
              >
                {t("GST Number (GSTIN)", "GST नंबर (GSTIN)")}
              </label>
              <input
                id="vendor-gstin"
                type="text"
                value={form.gstin}
                onChange={(e) => updateField("gstin", e.target.value)}
                placeholder={t("Optional", "वैकल्पिक")}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm font-mono-num uppercase text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="vendor-address"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
            >
              {t("Shop Address", "दुकान का पता")}
            </label>
            <input
              id="vendor-address"
              type="text"
              value={form.address}
              onChange={(e) => updateField("address", e.target.value)}
              placeholder={t(
                "Optional village / market address",
                "गांव या बाजार का पता (वैकल्पिक)"
              )}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>

          {/* Optional Bank & Invoice Details Accordion */}
          <div className="border-t border-zinc-100 dark:border-zinc-800 pt-2">
            <button
              type="button"
              onClick={() => setShowMore((v) => !v)}
              className="w-full flex items-center justify-between py-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
            >
              <span>
                {t(
                  "Bank & Invoice Details (Optional)",
                  "बैंक और बिल विवरण (वैकल्पिक)"
                )}
              </span>
              {showMore ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>

            {showMore && (
              <div className="pt-3 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="vendor-holder"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      {t("A/c Holder Name", "खाताधारक का नाम")}
                    </label>
                    <input
                      id="vendor-holder"
                      type="text"
                      value={form.bankAccountHolder}
                      onChange={(e) =>
                        updateField("bankAccountHolder", e.target.value)
                      }
                      placeholder={t("Optional", "वैकल्पिक")}
                      className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="vendor-bank"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      {t("Bank Name", "बैंक का नाम")}
                    </label>
                    <input
                      id="vendor-bank"
                      type="text"
                      value={form.bankName}
                      onChange={(e) => updateField("bankName", e.target.value)}
                      placeholder={t("Optional", "वैकल्पिक")}
                      className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="vendor-ac-no"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      {t("Account Number", "खाता संख्या")}
                    </label>
                    <input
                      id="vendor-ac-no"
                      type="text"
                      value={form.bankAccountNo}
                      onChange={(e) =>
                        updateField("bankAccountNo", e.target.value)
                      }
                      placeholder={t("Optional", "वैकल्पिक")}
                      className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm font-mono-num text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="vendor-ifsc"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      {t("IFSC Code", "IFSC कोड")}
                    </label>
                    <input
                      id="vendor-ifsc"
                      type="text"
                      value={form.branchIfsc}
                      onChange={(e) => updateField("branchIfsc", e.target.value)}
                      placeholder={t("Optional", "वैकल्पिक")}
                      className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm font-mono-num uppercase text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label
                      htmlFor="vendor-prefix"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      {t("Bill Prefix", "बिल प्रीफिक्स")}
                    </label>
                    <input
                      id="vendor-prefix"
                      type="text"
                      value={form.invoicePrefix}
                      onChange={(e) =>
                        updateField("invoicePrefix", e.target.value)
                      }
                      placeholder={t("Optional", "वैकल्पिक")}
                      className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2.5 py-2 text-xs font-mono-num text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="vendor-state"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      {t("State", "राज्य")}
                    </label>
                    <input
                      id="vendor-state"
                      type="text"
                      value={form.stateName}
                      onChange={(e) => updateField("stateName", e.target.value)}
                      placeholder={DEFAULT_STATE}
                      className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2.5 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="vendor-state-code"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      {t("Code", "कोड")}
                    </label>
                    <input
                      id="vendor-state-code"
                      type="text"
                      value={form.stateCode}
                      onChange={(e) => updateField("stateCode", e.target.value)}
                      placeholder={DEFAULT_STATE_CODE}
                      className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2.5 py-2 text-xs font-mono-num text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-zinc-100 dark:border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-600 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition cursor-pointer disabled:opacity-50"
            >
              {t("Cancel", "रद्द करें")}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition cursor-pointer disabled:opacity-60"
            >
              {submitting
                ? isEditing
                  ? t("Saving...", "सेव हो रहा है...")
                  : t("Adding...", "जोड़ रहे हैं...")
                : isEditing
                ? t("Save Changes", "बदलाव सेव करें")
                : t("Save Supplier", "दुकान सेव करें")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
