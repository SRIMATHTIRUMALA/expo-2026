import { useEffect, useState } from "react";
import { motion, useReducedMotion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BatteryCharging,
  Building2,
  CheckCircle2,
  Compass,
  ExternalLink,
  Layers,
  Lock,
  MapPin,
  Network,
  ShieldCheck,
  Sparkles,
  Sun,
  Unlock,
  Wrench,
} from "lucide-react";
import {
  FLASHCARDS_BY_CATEGORY,
  FlashcardItem,
  JourneyCategoryId,
} from "../data/solarContent";
import { getWebsiteRedirectHref, trackEvent } from "../services/api";
import { ConnectionHubVisualizer } from "./ConnectionHubVisualizer";

interface FlashcardDeckProps {
  category: JourneyCategoryId;
  onChangeCategory: () => void;
  onProceedToForm: () => void;
}

const CARD_ICONS: Record<string, typeof Sun> = {
  mfr_1: Sparkles,
  mfr_2: Layers,
  mfr_3: Network,
  mfr_4: Award,
  vnd_1: MapPin,
  vnd_2: Building2,
  vnd_3: Compass,
  vnd_4: Network,
  cst_1: MapPin,
  cst_2: ShieldCheck,
  cst_3: Sun,
  cst_4: Sparkles,
  ins_1: Wrench,
  ins_2: ShieldCheck,
  ins_3: Network,
  ins_4: Award,
};

export function FlashcardDeck({
  category,
  onChangeCategory,
  onProceedToForm,
}: FlashcardDeckProps) {
  const cards = FLASHCARDS_BY_CATEGORY[category];
  const shouldReduceMotion = useReducedMotion();

  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({});
  const [unlockedIds, setUnlockedIds] = useState<string[]>([]);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [completedSent, setCompletedSent] = useState(false);

  // Reset card states whenever category changes
  useEffect(() => {
    setFlippedIds({});
    setUnlockedIds([]);
    setActiveCardId(null);
    setCompletedSent(false);
  }, [category]);

  const unlockedCount = unlockedIds.length;
  const allUnlocked = unlockedCount === cards.length;
  const chargePercent = Math.round((unlockedCount / cards.length) * 100);

  useEffect(() => {
    if (allUnlocked && !completedSent) {
      setCompletedSent(true);
      trackEvent({
        event_type: "flashcard_completed",
        category,
        source_page: "flashcards",
      });
    }
  }, [allUnlocked, completedSent, category]);

  const handleCardTap = (card: FlashcardItem) => {
    const isCurrentlyFlipped = Boolean(flippedIds[card.id]);
    setFlippedIds((prev) => ({ ...prev, [card.id]: !isCurrentlyFlipped }));
    setActiveCardId(card.id);

    const alreadyUnlocked = unlockedIds.includes(card.id);
    if (!alreadyUnlocked) {
      setUnlockedIds((prev) => [...prev, card.id]);
    }

    trackEvent({
      event_type: "flashcard_opened",
      category,
      card_id: card.id,
      source_page: "flashcards",
    });
  };

  const categoryWebsiteHref = getWebsiteRedirectHref({
    sourcePage: "flashcards",
    utmContent: "flashcards_website_link",
    category,
  });

  return (
    <section className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
      {/* Top Navigation & Category Badge */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onChangeCategory}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10 active:scale-95 sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4 text-amber-300" />
          Change Category
        </button>

        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-semibold text-emerald-200 sm:text-sm">
          <Sun className="h-4 w-4 text-amber-300" />
          <span>{category === "Vendor" ? "Solar Vendor" : category === "Customer" ? "Solar Customer" : category} Journey</span>
        </div>
      </div>

      {/* Solar Charging Progress Bar */}
      <div className="solar-glass mb-7 rounded-2xl p-4 sm:p-5">
        <div className="mb-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BatteryCharging className="h-5 w-5 text-amber-300" />
            <span className="font-display text-sm font-semibold text-white sm:text-base">
              Solar Discovery Progress
            </span>
          </div>
          <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-xs font-bold text-amber-200">
            {unlockedCount} / {cards.length} Unlocked
          </span>
        </div>

        <div
          className="h-3 w-full overflow-hidden rounded-full bg-slate-900/90 p-0.5 ring-1 ring-white/10"
          role="progressbar"
          aria-valuenow={unlockedCount}
          aria-valuemin={0}
          aria-valuemax={cards.length}
          aria-label="Flashcards unlocked"
        >
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-amber-400 to-yellow-300 shadow-[0_0_12px_rgba(251,191,36,0.6)]"
            initial={{ width: 0 }}
            animate={{ width: `${chargePercent}%` }}
            transition={{ duration: shouldReduceMotion ? 0.05 : 0.45, ease: "easeOut" }}
          />
        </div>

        <p className="mt-2 text-xs text-slate-300">
          Tap each card below to unlock insights — or connect with our team whenever you&apos;re ready.
        </p>
      </div>

      {/* Live MB Solar Hub Connection Visualizer */}
      <ConnectionHubVisualizer
        category={category}
        cards={cards}
        unlockedIds={unlockedIds}
        activeCardId={activeCardId}
      />

      {/* 4 Personalized Flashcards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
        {cards.map((card, idx) => {
          const isFlipped = Boolean(flippedIds[card.id]);
          const isUnlocked = unlockedIds.includes(card.id);
          const BackIcon = CARD_ICONS[card.id] || Sparkles;

          return (
            <motion.div
              key={card.id}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: shouldReduceMotion ? 0 : idx * 0.07, duration: 0.35 }}
              className="perspective-1200"
            >
              <button
                type="button"
                onClick={() => handleCardTap(card)}
                aria-pressed={isFlipped}
                aria-label={`Card ${card.number}: ${card.question}. ${
                  isFlipped ? card.answerTitle : "Tap to unlock"
                }`}
                className="group relative block h-64 w-full cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-2xl sm:h-72"
              >
                <motion.div
                  className="preserve-3d relative h-full w-full"
                  animate={{ rotateY: isFlipped ? 180 : 0 }}
                  transition={{
                    duration: shouldReduceMotion ? 0.01 : 0.55,
                    type: "spring",
                    stiffness: 220,
                    damping: 24,
                  }}
                >
                  {/* FRONT SIDE */}
                  <div className="backface-hidden solar-glass absolute inset-0 flex flex-col justify-between rounded-2xl p-5 transition group-hover:border-amber-400/50 group-hover:shadow-[0_12px_36px_-10px_rgba(245,158,11,0.3)] sm:p-6">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-slate-200">
                        Card {card.number} of 4
                      </span>
                      {isUnlocked ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Unlocked
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 ring-1 ring-amber-400/30">
                          <Lock className="h-3 w-3" />
                          Locked
                        </span>
                      )}
                    </div>

                    <div className="my-auto flex flex-col items-start gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400/25 to-emerald-500/20 ring-1 ring-amber-300/35 transition-transform group-hover:scale-105">
                        {isUnlocked ? (
                          <Unlock className="h-5 w-5 text-emerald-300" />
                        ) : (
                          <Lock className="h-5 w-5 text-amber-300" />
                        )}
                      </div>
                      <h3 className="font-display text-lg font-bold leading-snug text-white sm:text-xl">
                        {card.question}
                      </h3>
                    </div>

                    <div className="flex items-center justify-between border-t border-white/10 pt-3 text-xs font-semibold text-amber-300">
                      <span>{isUnlocked ? "Tap to View Answer" : "Tap to Unlock"}</span>
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </div>
                  </div>

                  {/* BACK SIDE */}
                  <div className="backface-hidden rotate-y-180 solar-emerald-glass absolute inset-0 flex flex-col justify-between rounded-2xl p-5 shadow-[0_12px_36px_-10px_rgba(16,185,129,0.32)] sm:p-6">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                        {card.benefitTag}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 ring-1 ring-emerald-300/40">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Unlocked
                      </span>
                    </div>

                    <div className="my-auto space-y-2.5">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-400/20 ring-1 ring-amber-300/40">
                        <BackIcon className="h-5 w-5 text-amber-300" />
                      </div>
                      <h3 className="font-display text-lg font-bold leading-snug text-amber-200 sm:text-xl">
                        {card.answerTitle}
                      </h3>
                      <p className="text-sm leading-relaxed text-slate-100">
                        {card.answerBody}
                      </p>
                    </div>

                    <div className="flex items-center justify-between border-t border-emerald-400/20 pt-3 text-xs font-medium text-emerald-200/90">
                      <span>MB Solar Hub Advantage</span>
                      <span className="text-slate-300">Tap to flip back</span>
                    </div>
                  </div>
                </motion.div>
              </button>
            </motion.div>
          );
        })}
      </div>

      {/* Completion Celebration Banner (when all 4 cards unlocked) */}
      <AnimatePresence>
        {allUnlocked && (
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="relative mt-7 overflow-hidden rounded-2xl border border-amber-300/45 bg-gradient-to-r from-emerald-900/80 via-[#0B2A3E]/90 to-amber-900/50 p-5 text-center shadow-[0_0_40px_-10px_rgba(251,191,36,0.45)] sm:p-6"
          >
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-amber-400/25 ring-2 ring-amber-300/50">
              <Sparkles className="h-6 w-6 text-amber-300" />
            </div>
            <h3 className="font-display text-xl font-bold text-white sm:text-2xl">
              Your Opportunities Unlocked!
            </h3>
            <p className="mt-1 text-sm text-slate-200">
              Let&apos;s take the next step together with MB Solar Hub.
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Always-available Next Action CTA */}
      <div className="mt-7 flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
        <button
          type="button"
          onClick={onProceedToForm}
          className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 px-6 py-4 font-display text-base font-bold text-slate-950 shadow-lg shadow-amber-500/25 transition hover:brightness-105 active:scale-[0.98] sm:w-auto sm:min-w-[290px]"
        >
          <span>Let&apos;s Connect &amp; Grow Together</span>
          <ArrowRight className="h-5 w-5" />
        </button>

        <a
          href={categoryWebsiteHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300 underline decoration-emerald-400/40 underline-offset-4 hover:text-emerald-200 sm:text-sm"
        >
          <span>Explore MB Solar Hub Official Website</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </section>
  );
}
