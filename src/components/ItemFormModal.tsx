"use client";

import { useEffect, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { suggestHindiItemName } from "@/lib/hindi-item-names";
import type { MdmItem, MdmItemInput } from "@/types/mdm";

interface ItemFormModalProps {
  open: boolean;
  initialItem: MdmItem | null;
  onClose: () => void;
  onSubmit: (values: MdmItemInput) => Promise<void>;
}

interface FormState {
  name: string;
  hindiName: string;
  hsnSac: string;
  unit: "KGS" | "PCS";
  gstRate: string;
  defaultRate: string;
  isGovtSupplied: boolean;
}

function getInitialFormState(item: MdmItem | null): FormState {
  if (!item) {
    return {
      name: "",
      hindiName: "",
      hsnSac: "",
      unit: "KGS",
      gstRate: "0",
      defaultRate: "0",
      isGovtSupplied: false,
    };
  }
  return {
    name: item.name,
    hindiName: item.hindiName,
    hsnSac: item.hsnSac,
    unit: item.unit,
    gstRate: String(item.gstRate),
    defaultRate: String(item.defaultRate),
    isGovtSupplied: Boolean(item.isGovtSupplied),
  };
}

export function ItemFormModal({
  open,
  initialItem,
  onClose,
  onSubmit,
}: ItemFormModalProps) {
  const { t, tb } = useLanguage();
  const [form, setForm] = useState<FormState>(() =>
    getInitialFormState(initialItem)
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hindiManuallyEdited, setHindiManuallyEdited] = useState(() =>
    Boolean(initialItem?.hindiName?.trim())
  );

  useEffect(() => {
    if (!open) return;
    const nextState = getInitialFormState(initialItem);
    const hasExistingHindi = Boolean(initialItem?.hindiName?.trim());
    if (!hasExistingHindi && nextState.name.trim()) {
      nextState.hindiName = suggestHindiItemName(nextState.name);
    }
    setForm(nextState);
    setHindiManuallyEdited(hasExistingHindi);
    setError(null);
    setSubmitting(false);
  }, [open, initialItem]);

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

  const isEditing = Boolean(initialItem);

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "name" && !hindiManuallyEdited) {
        next.hindiName = suggestHindiItemName(String(value));
      }
      return next;
    });
  }

  function handleHindiChange(value: string) {
    setForm((prev) => ({ ...prev, hindiName: value }));
    setHindiManuallyEdited(value.trim().length > 0);
  }

  function handleAutoApplyHindi() {
    setHindiManuallyEdited(false);
    setForm((prev) => ({
      ...prev,
      hindiName: suggestHindiItemName(prev.name),
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const name = form.name.trim().toUpperCase();
    const gstRate = Number(form.gstRate);
    const defaultRate = Number(form.defaultRate);

    if (!name) {
      setError(
        t("Item name is required.", "सामान का नाम भरना आवश्यक है।")
      );
      return;
    }
    if (!Number.isFinite(gstRate) || gstRate < 0 || gstRate > 100) {
      setError(
        t(
          "GST rate must be between 0 and 100.",
          "GST दर 0 से 100 के बीच होनी चाहिए।"
        )
      );
      return;
    }
    if (!Number.isFinite(defaultRate) || defaultRate < 0) {
      setError(
        t(
          "Default rate must be 0 or higher.",
          "सामान्य दाम 0 या उससे अधिक होना चाहिए।"
        )
      );
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        name,
        hindiName: form.hindiName.trim(),
        hsnSac: form.hsnSac.trim(),
        unit: form.unit,
        gstRate: Math.round(gstRate * 100) / 100,
        defaultRate: Math.round(defaultRate * 100) / 100,
        isGovtSupplied: form.isGovtSupplied,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("Failed to save item details.", "सामान सेव नहीं हो सका।")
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
      aria-labelledby="item-modal-title"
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
              id="item-modal-title"
              className="text-base font-bold text-zinc-950 dark:text-zinc-50"
            >
              {isEditing
                ? tb("Edit Item", "सामान बदलें")
                : tb("Add New Item", "नया सामान जोड़ें")}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {isEditing
                ? t(
                    "Update item name, price, or tax rate.",
                    "सामान का नाम, दाम या GST दर बदलें।"
                  )
                : t(
                    "Add a ration item for monthly billing.",
                    "मासिक बिल के लिए नया राशन सामान जोड़ें।"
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
              htmlFor="item-name"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
            >
              {t("Item Name (English PDF Label)", "सामान का अंग्रेज़ी नाम")}{" "}
              <span className="text-rose-500">*</span>
            </label>
            <input
              id="item-name"
              type="text"
              required
              autoFocus
              value={form.name}
              onChange={(e) => updateField("name", e.target.value)}
              placeholder={t("e.g. MUSTARD OIL", "उदा. MUSTARD OIL")}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm uppercase text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label
                  htmlFor="item-hindi"
                  className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                >
                  {t("Hindi Name", "हिंदी नाम")}
                </label>
                {form.name.trim() && (
                  <button
                    type="button"
                    onClick={handleAutoApplyHindi}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    <Sparkles className="w-2.5 h-2.5" />
                    {hindiManuallyEdited
                      ? t("Auto-fill", "अपने आप भरें")
                      : t("Auto-applied", "स्वतः भरा")}
                  </button>
                )}
              </div>
              <input
                id="item-hindi"
                type="text"
                value={form.hindiName}
                onChange={(e) => handleHindiChange(e.target.value)}
                placeholder={t(
                  "Auto-fills from item name",
                  "अंग्रेज़ी नाम से अपने आप भरेगा"
                )}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            <div>
              <label
                htmlFor="item-hsn"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
              >
                HSN / SAC
              </label>
              <input
                id="item-hsn"
                type="text"
                value={form.hsnSac}
                onChange={(e) => updateField("hsnSac", e.target.value)}
                placeholder={t("e.g. 0713", "उदा. 0713")}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm font-mono-num text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="item-unit"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
              >
                {t("Unit", "इकाई")}
              </label>
              <select
                id="item-unit"
                value={form.unit}
                onChange={(e) =>
                  updateField("unit", e.target.value === "PCS" ? "PCS" : "KGS")
                }
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2.5 py-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              >
                <option value="KGS">KGS</option>
                <option value="PCS">PCS</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="item-gst"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
              >
                GST (%)
              </label>
              <input
                id="item-gst"
                type="number"
                inputMode="decimal"
                min={0}
                max={100}
                step="0.5"
                value={form.gstRate}
                onChange={(e) => updateField("gstRate", e.target.value)}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2.5 py-2 text-sm font-mono-num text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            <div>
              <label
                htmlFor="item-rate"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
              >
                {t("Price (₹)", "दाम (₹)")}
              </label>
              <input
                id="item-rate"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                value={form.defaultRate}
                onChange={(e) => updateField("defaultRate", e.target.value)}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-2.5 py-2 text-sm font-mono-num text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={form.isGovtSupplied}
              onChange={(e) => updateField("isGovtSupplied", e.target.checked)}
              className="w-4 h-4 rounded accent-emerald-600 cursor-pointer"
            />
            {t(
              "Supplied by government (free by default, like Rice)",
              "सरकार द्वारा निःशुल्क मिलता है (जैसे चावल)"
            )}
          </label>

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
                : t("Add Item", "सामान जोड़ें")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
