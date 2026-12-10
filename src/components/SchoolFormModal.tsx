"use client";

import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import type { School, SchoolInput, SchoolType } from "@/types/mdm";

interface SchoolFormModalProps {
  open: boolean;
  initialSchool: School | null;
  onClose: () => void;
  onSubmit: (values: SchoolInput) => Promise<void>;
}

const DEFAULT_BLOCK = process.env.NEXT_PUBLIC_DEFAULT_BLOCK || "Beldour";
const DEFAULT_DISTRICT = process.env.NEXT_PUBLIC_DEFAULT_DISTRICT || "Khagaria";

interface FormState {
  name: string;
  udiseCode: string;
  blockName: string;
  district: string;
  schoolType: SchoolType;
  headmasterName: string;
  secretaryName: string;
  enrolled1To5: string;
  enrolled6To8: string;
}

function getInitialFormState(school: School | null): FormState {
  if (!school) {
    return {
      name: "",
      udiseCode: "",
      blockName: DEFAULT_BLOCK,
      district: DEFAULT_DISTRICT,
      schoolType: "INDIVIDUAL",
      headmasterName: "",
      secretaryName: "",
      enrolled1To5: "0",
      enrolled6To8: "0",
    };
  }

  return {
    name: school.name,
    udiseCode: school.udiseCode,
    blockName: school.blockName,
    district: school.district,
    schoolType: school.schoolType,
    headmasterName: school.headmasterName,
    secretaryName: school.secretaryName,
    enrolled1To5: String(school.enrolled1To5),
    enrolled6To8: String(school.enrolled6To8),
  };
}

function hasExtraSchoolDetails(school: School | null): boolean {
  if (!school) return false;
  return Boolean(
    school.udiseCode.trim() ||
      school.headmasterName.trim() ||
      school.secretaryName.trim() ||
      school.schoolType === "KMS_BLOCK"
  );
}

export function SchoolFormModal({
  open,
  initialSchool,
  onClose,
  onSubmit,
}: SchoolFormModalProps) {
  const { t, tb } = useLanguage();
  const [form, setForm] = useState<FormState>(() =>
    getInitialFormState(initialSchool)
  );
  const [showMore, setShowMore] = useState(() =>
    hasExtraSchoolDetails(initialSchool)
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setForm(getInitialFormState(initialSchool));
    setShowMore(hasExtraSchoolDetails(initialSchool));
    setError(null);
    setSubmitting(false);
  }, [open, initialSchool]);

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

  const isEditing = Boolean(initialSchool);

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const name = form.name.trim();
    const udiseCode = form.udiseCode.trim();
    const blockName = form.blockName.trim();
    const district = form.district.trim();
    const enrolled1To5 = Number(form.enrolled1To5 || 0);
    const enrolled6To8 = Number(form.enrolled6To8 || 0);

    if (name.length < 2) {
      setError(
        t(
          "School name must be at least 2 characters.",
          "विद्यालय का नाम कम से कम 2 अक्षर का होना चाहिए।"
        )
      );
      return;
    }
    if (udiseCode.length > 0 && udiseCode.length < 3) {
      setError(
        t(
          "UDISE code must be at least 3 characters if provided.",
          "UDISE कोड कम से कम 3 अक्षर का होना चाहिए।"
        )
      );
      return;
    }
    if (!blockName || !district) {
      setError(
        t(
          "Block and district are required.",
          "प्रखंड और जिला भरना आवश्यक है।"
        )
      );
      return;
    }
    if (!Number.isInteger(enrolled1To5) || enrolled1To5 < 0) {
      setError(
        t(
          "Class 1–5 student count must be 0 or higher.",
          "कक्षा 1–5 के छात्रों की संख्या 0 या अधिक होनी चाहिए।"
        )
      );
      return;
    }
    if (!Number.isInteger(enrolled6To8) || enrolled6To8 < 0) {
      setError(
        t(
          "Class 6–8 student count must be 0 or higher.",
          "कक्षा 6–8 के छात्रों की संख्या 0 या अधिक होनी चाहिए।"
        )
      );
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        name,
        udiseCode,
        blockName,
        district,
        schoolType: form.schoolType,
        headmasterName: form.headmasterName.trim(),
        secretaryName: form.secretaryName.trim(),
        enrolled1To5,
        enrolled6To8,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("Failed to save school details.", "विद्यालय सेव नहीं हो सका।")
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
      aria-labelledby="school-modal-title"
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
              id="school-modal-title"
              className="text-base font-bold text-zinc-950 dark:text-zinc-50"
            >
              {isEditing
                ? tb("Edit School", "विद्यालय बदलें")
                : tb("Add School", "नया विद्यालय जोड़ें")}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {t(
                "Enter your school name and total enrolled students.",
                "विद्यालय का नाम और कुल नामांकित छात्रों की संख्या भरें।"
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
              htmlFor="school-name"
              className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
            >
              {t("School Name", "विद्यालय का नाम")}{" "}
              <span className="text-rose-500">*</span>
            </label>
            <input
              id="school-name"
              type="text"
              required
              autoFocus
              value={form.name}
              onChange={(e) => updateField("name", e.target.value)}
              placeholder={t("e.g. MS LALGOL BASA", "उदा. MS LALGOL BASA")}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="school-e15"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
              >
                {t("Class 1–5 Students", "कक्षा 1–5 बच्चे")}
              </label>
              <input
                id="school-e15"
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                value={form.enrolled1To5}
                onChange={(e) => updateField("enrolled1To5", e.target.value)}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm font-mono-num text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            <div>
              <label
                htmlFor="school-e68"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
              >
                {t("Class 6–8 Students", "कक्षा 6–8 बच्चे")}
              </label>
              <input
                id="school-e68"
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                value={form.enrolled6To8}
                onChange={(e) => updateField("enrolled6To8", e.target.value)}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm font-mono-num text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="school-block"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
              >
                {t("Block", "प्रखंड")} <span className="text-rose-500">*</span>
              </label>
              <input
                id="school-block"
                type="text"
                required
                value={form.blockName}
                onChange={(e) => updateField("blockName", e.target.value)}
                placeholder={DEFAULT_BLOCK}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            <div>
              <label
                htmlFor="school-district"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
              >
                {t("District", "जिला")} <span className="text-rose-500">*</span>
              </label>
              <input
                id="school-district"
                type="text"
                required
                value={form.district}
                onChange={(e) => updateField("district", e.target.value)}
                placeholder={DEFAULT_DISTRICT}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
          </div>

          {/* Optional Details Accordion */}
          <div className="border-t border-zinc-100 dark:border-zinc-800 pt-2">
            <button
              type="button"
              onClick={() => setShowMore((v) => !v)}
              className="w-full flex items-center justify-between py-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
            >
              <span>
                {t(
                  "More details (UDISE, Headmaster, Secretary)",
                  "अतिरिक्त जानकारी (UDISE, प्रधानाध्यापक, सचिव)"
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
                      htmlFor="school-udise"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      {t("UDISE Code", "UDISE कोड")}
                    </label>
                    <input
                      id="school-udise"
                      type="text"
                      value={form.udiseCode}
                      onChange={(e) => updateField("udiseCode", e.target.value)}
                      placeholder={t("Optional", "वैकल्पिक")}
                      className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm font-mono-num text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="school-type"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      {t("School Type", "विद्यालय प्रकार")}
                    </label>
                    <select
                      id="school-type"
                      value={form.schoolType}
                      onChange={(e) =>
                        updateField("schoolType", e.target.value as SchoolType)
                      }
                      className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    >
                      <option value="INDIVIDUAL">
                        {t("Individual School", "एकल विद्यालय")}
                      </option>
                      <option value="KMS_BLOCK">
                        {t("KMS / Block Kitchen", "KMS / प्रखंड रसोई")}
                      </option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="school-hm"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      {t("Headmaster Name", "प्रधानाध्यापक का नाम")}
                    </label>
                    <input
                      id="school-hm"
                      type="text"
                      value={form.headmasterName}
                      onChange={(e) =>
                        updateField("headmasterName", e.target.value)
                      }
                      placeholder={t("Optional", "वैकल्पिक")}
                      className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="school-secretary"
                      className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      {t("Secretary Name", "सचिव का नाम")}
                    </label>
                    <input
                      id="school-secretary"
                      type="text"
                      value={form.secretaryName}
                      onChange={(e) =>
                        updateField("secretaryName", e.target.value)
                      }
                      placeholder={t("Optional", "वैकल्पिक")}
                      className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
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
                : t("Save School", "विद्यालय सेव करें")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
