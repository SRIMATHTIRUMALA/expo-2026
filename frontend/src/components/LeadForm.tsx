import { FormEvent, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Loader2,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { Link } from "react-router-dom";
import { FORM_CATEGORIES, FormCategory } from "../data/solarContent";
import { getStoredSessionId, submitParticipant, trackEvent } from "../services/api";

interface LeadFormProps {
  initialCategory: FormCategory;
  onBack: () => void;
}

const INDIAN_MOBILE_REGEX = /^(?:\+91|91|0)?([6-9]\d{9})$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function makeIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function LeadForm({ initialCategory, onBack }: LeadFormProps) {
  const shouldReduceMotion = useReducedMotion();

  const [fullName, setFullName] = useState("");
  const [category, setCategory] = useState<FormCategory>(initialCategory);
  const [companyName, setCompanyName] = useState("");
  const [business, setBusiness] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [email, setEmail] = useState("");
  const [location, setLocation] = useState("");

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [participantCode, setParticipantCode] = useState<string | null>(null);

  const idempotencyKeyRef = useRef<string>(makeIdempotencyKey());
  const isCustomer = category === "Customer";

  useEffect(() => {
    trackEvent({
      event_type: "contact_form_opened",
      category: initialCategory,
      source_page: "contact_form",
    });
  }, [initialCategory]);

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!fullName.trim() || fullName.trim().length < 2) {
      errors.fullName = "Please enter your full name.";
    }

    if (!isCustomer) {
      if (!companyName.trim() || companyName.trim().length < 2) {
        errors.companyName = "Please enter your company or business name.";
      }
      if (!business.trim() || business.trim().length < 2) {
        errors.business = "Please enter what your business specializes in.";
      }
    }

    const strippedMobile = mobileNumber.trim().replace(/[\s\-().]+/g, "");
    if (!strippedMobile) {
      errors.mobileNumber = "Please enter your Mobile / WhatsApp number.";
    } else if (!INDIAN_MOBILE_REGEX.test(strippedMobile)) {
      errors.mobileNumber =
        "Please enter a valid 10-digit Indian mobile number (with optional +91 prefix).";
    }

    if (email.trim() && !EMAIL_REGEX.test(email.trim())) {
      errors.email = "Please enter a valid email address or leave it blank.";
    }

    if (!location.trim() || location.trim().length < 2) {
      errors.location = "Please enter your city, district, or location.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting || successMessage) return;

    setSubmitError(null);
    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await submitParticipant({
        session_id: getStoredSessionId(),
        full_name: fullName.trim(),
        category,
        company_name: isCustomer ? null : companyName.trim(),
        business: isCustomer ? null : business.trim(),
        mobile_number: mobileNumber.trim(),
        email: email.trim() || null,
        location: location.trim(),
        idempotency_key: idempotencyKeyRef.current,
      });

      setParticipantCode(result.participant_code);
      setSuccessMessage(
        result.message || "Thank you! Connecting you to MB Solar Hub..."
      );

      // Brief visual confirmation, then automatic same-tab redirect after DB storage confirmation
      window.setTimeout(() => {
        window.location.assign(result.redirect_url);
      }, 900);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to save your details right now. Please try again.";
      setSubmitError(message);
      setIsSubmitting(false);
    }
  };

  return (
    <section className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-10">
      <button
        type="button"
        onClick={onBack}
        disabled={isSubmitting || Boolean(successMessage)}
        className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10 disabled:opacity-50 sm:text-sm"
      >
        <ArrowLeft className="h-4 w-4 text-amber-300" />
        Back to Flashcards
      </button>

      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="solar-glass rounded-3xl p-5 shadow-2xl sm:p-8"
      >
        <div className="mb-6">
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            RE-NXT Expo 2026 • Connect
          </div>
          <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Connect With MB Solar Hub
          </h2>
          <p className="mt-1.5 text-sm text-slate-300">
            Discover new possibilities for your solar journey.
          </p>
        </div>

        {successMessage ? (
          <div
            role="status"
            className="rounded-2xl border border-emerald-400/40 bg-emerald-500/15 p-6 text-center"
          >
            <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-emerald-300" />
            {participantCode && (
              <div className="mx-auto mb-2 inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-1 font-mono text-xs font-bold text-amber-200">
                Expo Pass: {participantCode}
              </div>
            )}
            <h3 className="font-display text-xl font-bold text-white">
              Connection Confirmed!
            </h3>
            <p className="mt-2 text-sm text-slate-200">{successMessage}</p>
            <div className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-amber-200">
              <Loader2 className="h-4 w-4 animate-spin" />
              Redirecting you to www.mbsolarhub.com...
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {submitError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-400/40 bg-rose-500/15 p-3.5 text-sm text-rose-100"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                <div>
                  <p className="font-semibold">Could not submit form</p>
                  <p className="text-xs text-rose-200/90">{submitError}</p>
                </div>
              </div>
            )}

            {/* 1. Full Name */}
            <div>
              <label
                htmlFor="fullName"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-200"
              >
                Full Name <span className="text-amber-300">*</span>
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="fullName"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full rounded-xl border border-white/15 bg-slate-900/75 py-3 pl-10 pr-4 text-sm text-white placeholder-slate-400 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/25"
                />
              </div>
              {fieldErrors.fullName && (
                <p className="mt-1 text-xs text-rose-300">{fieldErrors.fullName}</p>
              )}
            </div>

            {/* 2. Category Dropdown */}
            <div>
              <label
                htmlFor="category"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-200"
              >
                Category <span className="text-amber-300">*</span>
              </label>
              <select
                id="category"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value as FormCategory);
                  setFieldErrors((prev) => ({
                    ...prev,
                    companyName: "",
                    business: "",
                  }));
                }}
                className="w-full rounded-xl border border-white/15 bg-slate-900/75 px-3.5 py-3 text-sm text-white focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/25"
              >
                {FORM_CATEGORIES.map((opt) => (
                  <option key={opt} value={opt} className="bg-slate-900 text-white">
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            {/* 3 & 4. Company Name & Business (Hidden for Customer) */}
            {!isCustomer && (
              <>
                <div>
                  <label
                    htmlFor="companyName"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-200"
                  >
                    Company Name <span className="text-amber-300">*</span>
                  </label>
                  <div className="relative">
                    <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="companyName"
                      type="text"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Enter your company name"
                      className="w-full rounded-xl border border-white/15 bg-slate-900/75 py-3 pl-10 pr-4 text-sm text-white placeholder-slate-400 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/25"
                    />
                  </div>
                  {fieldErrors.companyName && (
                    <p className="mt-1 text-xs text-rose-300">{fieldErrors.companyName}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="business"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-200"
                  >
                    Business <span className="text-amber-300">*</span>
                  </label>
                  <input
                    id="business"
                    type="text"
                    required
                    maxLength={160}
                    value={business}
                    onChange={(e) => setBusiness(e.target.value)}
                    placeholder="e.g., Hybrid Inverters, Solar Mounting Structures, Solar Installation Services"
                    className="w-full rounded-xl border border-white/15 bg-slate-900/75 px-3.5 py-3 text-sm text-white placeholder-slate-400 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/25"
                  />
                  {fieldErrors.business && (
                    <p className="mt-1 text-xs text-rose-300">{fieldErrors.business}</p>
                  )}
                </div>
              </>
            )}

            {/* 5. Mobile / WhatsApp Number */}
            <div>
              <label
                htmlFor="mobileNumber"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-200"
              >
                Mobile / WhatsApp Number <span className="text-amber-300">*</span>
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="mobileNumber"
                  type="tel"
                  inputMode="tel"
                  required
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-xl border border-white/15 bg-slate-900/75 py-3 pl-10 pr-4 text-sm text-white placeholder-slate-400 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/25"
                />
              </div>
              {fieldErrors.mobileNumber && (
                <p className="mt-1 text-xs text-rose-300">{fieldErrors.mobileNumber}</p>
              )}
            </div>

            {/* 6. Email (Optional) */}
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-200"
              >
                Email <span className="text-slate-400 normal-case font-normal">(Optional)</span>
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full rounded-xl border border-white/15 bg-slate-900/75 py-3 pl-10 pr-4 text-sm text-white placeholder-slate-400 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/25"
                />
              </div>
              {fieldErrors.email && (
                <p className="mt-1 text-xs text-rose-300">{fieldErrors.email}</p>
              )}
            </div>

            {/* 7. Location */}
            <div>
              <label
                htmlFor="location"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-200"
              >
                Location <span className="text-amber-300">*</span>
              </label>
              <div className="relative">
                <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="location"
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="City / District (e.g., Vijayawada, Guntur)"
                  className="w-full rounded-xl border border-white/15 bg-slate-900/75 py-3 pl-10 pr-4 text-sm text-white placeholder-slate-400 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/25"
                />
              </div>
              {fieldErrors.location && (
                <p className="mt-1 text-xs text-rose-300">{fieldErrors.location}</p>
              )}
            </div>

            {/* Concise Privacy Notice immediately above submission button */}
            <div className="rounded-xl border border-emerald-400/20 bg-emerald-950/35 p-3.5 text-xs leading-relaxed text-slate-300">
              <div className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <p>
                  Your submitted contact information will be stored securely for MB Solar Hub
                  business enquiries and requested follow-up regarding RE-NXT Expo 2026.{" "}
                  <Link
                    to="/privacy"
                    className="font-medium text-emerald-300 underline decoration-emerald-400/40 underline-offset-2 hover:text-emerald-200"
                  >
                    Read Privacy Information
                  </Link>
                  .
                </p>
              </div>
            </div>

            {/* Single Primary Submission Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 px-6 py-4 font-display text-base font-bold text-slate-950 shadow-lg shadow-amber-500/25 transition hover:brightness-105 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>Saving &amp; Connecting...</span>
                </>
              ) : (
                <>
                  <span>Submit &amp; Connect</span>
                  <ArrowRight className="h-5 w-5" />
                </>
              )}
            </button>
          </form>
        )}
      </motion.div>
    </section>
  );
}
