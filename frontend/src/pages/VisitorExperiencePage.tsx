import { useEffect, useState } from "react";
import { motion, useReducedMotion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  ExternalLink,
  Factory,
  MapPin,
  Sparkles,
  Store,
  Sun,
  Wrench,
} from "lucide-react";
import { BrandFooter, BrandHeader } from "../components/BrandHeader";
import { FlashcardDeck } from "../components/FlashcardDeck";
import { LeadForm } from "../components/LeadForm";
import { SolarParticles } from "../components/SolarParticles";
import {
  JOURNEY_CATEGORIES,
  JourneyCategoryId,
} from "../data/solarContent";
import {
  ensureVisitorSession,
  getWebsiteRedirectHref,
  trackEvent,
} from "../services/api";

type VisitorStep = "welcome" | "flashcards" | "form";

const CATEGORY_ICONS: Record<JourneyCategoryId, typeof Factory> = {
  Manufacturer: Factory,
  Vendor: Store,
  Customer: Sun,
  "Installer & AMC": Wrench,
};

export function VisitorExperiencePage() {
  const shouldReduceMotion = useReducedMotion();
  const [step, setStep] = useState<VisitorStep>("welcome");
  const [selectedCategory, setSelectedCategory] = useState<JourneyCategoryId | null>(null);

  useEffect(() => {
    let mounted = true;
    ensureVisitorSession()
      .then(() => {
        if (mounted) {
          trackEvent({ event_type: "landing_view", source_page: "welcome" });
        }
      })
      .catch(() => {
        // Session initializes on next user interaction if needed
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handleSelectCategory = (catId: JourneyCategoryId) => {
    setSelectedCategory(catId);
    setStep("flashcards");
    window.scrollTo({ top: 0, behavior: shouldReduceMotion ? "auto" : "smooth" });
    trackEvent({
      event_type: "category_selected",
      category: catId,
      source_page: "welcome",
    });
  };

  const welcomeWebsiteHref = getWebsiteRedirectHref({
    sourcePage: "welcome",
    utmContent: "welcome_hero_link",
    category: selectedCategory,
  });

  return (
    <div className="relative flex min-h-screen flex-col bg-[#071324] text-slate-50">
      <SolarParticles />
      <BrandHeader sourcePage={step} selectedCategory={selectedCategory} />

      <main className="relative z-10 flex-1">
        <AnimatePresence mode="wait">
          {step === "welcome" && (
            <motion.div
              key="welcome"
              initial={shouldReduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0 }}
              transition={{ duration: 0.25 }}
            >
              {/* Hero Banner */}
              <section className="mx-auto max-w-5xl px-4 pt-5 sm:px-6 sm:pt-8">
                <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-slate-900 shadow-2xl">
                  <img
                    src="/images/hero-solar.jpg"
                    alt="Modern solar photovoltaic installation at golden hour"
                    className="h-[340px] w-full object-cover object-center sm:h-[400px]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#071324] via-[#071324]/75 to-[#064E3B]/35" />

                  <div className="absolute inset-0 flex flex-col justify-end p-5 sm:p-9">
                    <div className="mb-3 inline-flex w-fit items-center gap-1.5 rounded-full border border-amber-300/40 bg-[#071324]/75 px-3 py-1 text-[11px] font-semibold text-amber-200 backdrop-blur-md sm:text-xs">
                      <MapPin className="h-3.5 w-3.5 text-amber-300" />
                      RE-NXT Solar &amp; Renewable Energy Expo 2026 • Vijayawada
                    </div>

                    <h1 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
                      Discover the Power of{" "}
                      <span className="bg-gradient-to-r from-amber-300 via-yellow-200 to-emerald-300 bg-clip-text text-transparent">
                        Connection
                      </span>
                    </h1>

                    <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-base">
                      One digital platform connecting solar manufacturers, vendors, customers and
                      installation service providers.
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <a
                        href="#choose-journey"
                        className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-400 to-yellow-400 px-5 py-2.5 font-display text-xs font-bold text-slate-950 shadow-lg shadow-amber-500/25 transition hover:brightness-105 active:scale-95 sm:text-sm"
                      >
                        <Sparkles className="h-4 w-4" />
                        <span>Start 30-Second Discovery</span>
                      </a>

                      <a
                        href={welcomeWebsiteHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-950/60 px-4 py-2.5 text-xs font-semibold text-emerald-200 backdrop-blur-md transition hover:bg-emerald-900/70 sm:text-sm"
                      >
                        <span>mbsolarhub.com</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>
                </div>
              </section>

              {/* Category Selection */}
              <section id="choose-journey" className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-11">
                <div className="mb-5 flex flex-col gap-1 sm:mb-7">
                  <span className="text-xs font-bold uppercase tracking-widest text-amber-300">
                    Personalized Experience
                  </span>
                  <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
                    Choose Your Solar Journey
                  </h2>
                  <p className="text-sm text-slate-300">
                    Select your role in the solar ecosystem to unlock curated insights in seconds.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
                  {JOURNEY_CATEGORIES.map((cat, idx) => {
                    const Icon = CATEGORY_ICONS[cat.id];
                    return (
                      <motion.button
                        key={cat.id}
                        type="button"
                        onClick={() => handleSelectCategory(cat.id)}
                        initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: shouldReduceMotion ? 0 : idx * 0.06, duration: 0.35 }}
                        whileHover={shouldReduceMotion ? undefined : { y: -4 }}
                        whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
                        className="group relative flex flex-col overflow-hidden rounded-3xl border border-white/12 bg-[#0B1D36]/85 text-left shadow-xl transition hover:border-amber-400/50 hover:shadow-[0_18px_40px_-14px_rgba(245,158,11,0.35)] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        <div className="relative h-44 w-full overflow-hidden sm:h-48">
                          <img
                            src={cat.image}
                            alt={cat.title}
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                          <div
                            className={`absolute inset-0 bg-gradient-to-t from-[#0B1D36] via-[#0B1D36]/30 to-transparent`}
                          />
                          <div className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#071324]/75 px-3 py-1 text-[11px] font-semibold text-amber-200 backdrop-blur-md">
                            {cat.badgeText}
                          </div>
                        </div>

                        <div className="flex flex-1 items-center justify-between gap-4 p-5">
                          <div className="flex items-start gap-3.5">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500/25 to-amber-400/25 ring-1 ring-amber-300/35">
                              <Icon className="h-5 w-5 text-amber-300" />
                            </div>
                            <div>
                              <h3 className="font-display text-lg font-bold text-white group-hover:text-amber-200 sm:text-xl">
                                {cat.title}
                              </h3>
                              <p className="mt-0.5 text-sm text-slate-300">{cat.subtitle}</p>
                            </div>
                          </div>

                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-amber-300 transition group-hover:bg-amber-400 group-hover:text-slate-950">
                            <ArrowRight className="h-4 w-4" />
                          </div>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </section>
            </motion.div>
          )}

          {step === "flashcards" && selectedCategory && (
            <motion.div
              key="flashcards"
              initial={shouldReduceMotion ? false : { opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, x: -16 }}
              transition={{ duration: 0.25 }}
            >
              <FlashcardDeck
                category={selectedCategory}
                onChangeCategory={() => setStep("welcome")}
                onProceedToForm={() => {
                  setStep("form");
                  window.scrollTo({ top: 0, behavior: shouldReduceMotion ? "auto" : "smooth" });
                }}
              />
            </motion.div>
          )}

          {step === "form" && selectedCategory && (
            <motion.div
              key="form"
              initial={shouldReduceMotion ? false : { opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, x: -16 }}
              transition={{ duration: 0.25 }}
            >
              <LeadForm
                initialCategory={selectedCategory}
                onBack={() => setStep("flashcards")}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <BrandFooter sourcePage={step} selectedCategory={selectedCategory} />
    </div>
  );
}
