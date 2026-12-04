import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { BrandFooter, BrandHeader } from "../components/BrandHeader";
import { OFFICIAL_WEBSITE_URL } from "../data/solarContent";

export function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#071324] text-slate-50">
      <BrandHeader sourcePage="privacy" />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10"
        >
          <ArrowLeft className="h-4 w-4 text-amber-300" />
          Back to MB Solar Discover
        </Link>

        <div className="solar-glass rounded-3xl p-6 sm:p-8">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
            <ShieldCheck className="h-4 w-4" />
            Privacy &amp; Data Handling Information
          </div>

          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            How MB Solar Hub Uses Your Expo Information
          </h1>
          <p className="mt-2 text-xs text-slate-400">
            Version: v1.0-renxt-2026 • RE-NXT Solar &amp; Renewable Energy Expo 2026, Vijayawada
          </p>

          <div className="mt-6 space-y-5 text-sm leading-relaxed text-slate-200">
            <section>
              <h2 className="font-display text-base font-semibold text-amber-200">
                1. Purpose of Collection
              </h2>
              <p className="mt-1 text-slate-300">
                Contact and business details submitted through MB Solar Discover 2026 (such as your
                name, category, company name, business focus, mobile/WhatsApp number, optional
                email, and location) are stored solely for MB Solar Hub business enquiries,
                requested follow-ups, and onboarding discussions.
              </p>
            </section>

            <section>
              <h2 className="font-display text-base font-semibold text-amber-200">
                2. First-Party Event Tracking
              </h2>
              <p className="mt-1 text-slate-300">
                This application uses a random, anonymous browser session identifier to understand
                which category flashcards and official website links are explored during the expo.
                We do not use invasive browser fingerprinting, and we never pass your name, phone
                number, or email inside website redirect URLs.
              </p>
            </section>

            <section>
              <h2 className="font-display text-base font-semibold text-amber-200">
                3. Data Security &amp; Access Control
              </h2>
              <p className="mt-1 text-slate-300">
                Submitted contact records are stored in a secured PostgreSQL database accessible only
                to authorized MB Solar Hub representatives and management for follow-up and internal
                reporting.
              </p>
            </section>

            <section>
              <h2 className="font-display text-base font-semibold text-amber-200">
                4. Contact &amp; Official Website
              </h2>
              <p className="mt-1 text-slate-300">
                To learn more about MB Solar Hub or request updates/removal of your enquiry details,
                please visit our official website at{" "}
                <a
                  href={OFFICIAL_WEBSITE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-emerald-300 underline"
                >
                  {OFFICIAL_WEBSITE_URL}
                </a>
                .
              </p>
            </section>
          </div>
        </div>
      </main>

      <BrandFooter sourcePage="privacy" />
    </div>
  );
}
