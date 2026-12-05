import { motion, useReducedMotion } from "framer-motion";
import { CheckCircle2, Lock, Sparkles, Zap } from "lucide-react";
import { FlashcardItem, JourneyCategoryId } from "../data/solarContent";

interface ConnectionHubVisualizerProps {
  category: JourneyCategoryId;
  cards: FlashcardItem[];
  unlockedIds: string[];
  activeCardId: string | null;
}

const ROLE_LABEL: Record<JourneyCategoryId, string> = {
  Manufacturer: "Your Manufacturing Brand",
  Vendor: "Your Solar Vendor Business",
  Customer: "Your Solar Journey",
  "Installer & AMC": "Your Installation & AMC Team",
};

export function ConnectionHubVisualizer({
  category,
  cards,
  unlockedIds,
  activeCardId,
}: ConnectionHubVisualizerProps) {
  const shouldReduceMotion = useReducedMotion();
  const activeCard = cards.find((c) => c.id === activeCardId) || null;
  const activeUnlocked = activeCard && unlockedIds.includes(activeCard.id);

  // 4 target node X coordinates across SVG viewBox 0..400
  const nodeXs = [50, 150, 250, 350];

  return (
    <div className="solar-glass mb-6 overflow-hidden rounded-2xl p-4 sm:p-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-amber-300" />
          <span className="font-display text-xs font-bold uppercase tracking-wider text-amber-200 sm:text-sm">
            Live MB Solar Hub Connection Map
          </span>
        </div>
        <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-slate-200">
          {ROLE_LABEL[category]}
        </span>
      </div>

      {/* Central MB Solar Hub Node + Animated Beams to 4 Opportunity Nodes */}
      <div className="relative flex flex-col items-center">
        {/* Center Hub Pill */}
        <div className="relative z-10 flex items-center gap-2.5 rounded-full border border-amber-300/50 bg-gradient-to-r from-[#064E3B] via-[#0B2A3E] to-[#064E3B] px-4 py-2 shadow-[0_0_24px_rgba(245,158,11,0.35)]">
          <img
            src="/images/mb-solar-hub-logo.svg"
            alt="MB Solar Hub"
            className="h-6 w-6 rounded-md"
          />
          <span className="font-display text-xs font-bold tracking-wide text-white sm:text-sm">
            MB SOLAR HUB
          </span>
          <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
        </div>

        {/* SVG Energy Lines radiating from MB Solar Hub to the 4 nodes */}
        <svg
          viewBox="0 0 400 54"
          className="h-12 w-full max-w-xl"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="beamGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FDE047" />
              <stop offset="100%" stopColor="#10B981" />
            </linearGradient>
          </defs>
          {cards.map((card, idx) => {
            const isUnlocked = unlockedIds.includes(card.id);
            const targetX = nodeXs[idx];
            const pathD = `M 200 2 C 200 26, ${targetX} 26, ${targetX} 52`;

            return (
              <g key={card.id}>
                {/* Dim base path */}
                <path
                  d={pathD}
                  fill="none"
                  stroke="rgba(148, 163, 184, 0.25)"
                  strokeWidth="2"
                  strokeDasharray="4 4"
                />
                {/* Lit animated energy beam when card is unlocked */}
                {isUnlocked && (
                  <motion.path
                    d={pathD}
                    fill="none"
                    stroke="url(#beamGrad)"
                    strokeWidth="3"
                    strokeLinecap="round"
                    initial={shouldReduceMotion ? { pathLength: 1 } : { pathLength: 0, opacity: 0.4 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{ duration: shouldReduceMotion ? 0.01 : 0.45, ease: "easeOut" }}
                  />
                )}
              </g>
            );
          })}
        </svg>

        {/* 4 Target Connection Pills */}
        <div className="grid w-full max-w-xl grid-cols-2 gap-2 sm:grid-cols-4">
          {cards.map((card) => {
            const isUnlocked = unlockedIds.includes(card.id);
            const isCurrent = activeCardId === card.id;
            return (
              <div
                key={card.id}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-center text-[11px] font-semibold transition-all ${
                  isUnlocked
                    ? isCurrent
                      ? "border-amber-300 bg-amber-400/20 text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.3)]"
                      : "border-emerald-400/45 bg-emerald-500/20 text-emerald-100"
                    : "border-white/10 bg-slate-900/60 text-slate-400"
                }`}
              >
                {isUnlocked ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                ) : (
                  <Lock className="h-3 w-3 shrink-0 text-slate-500" />
                )}
                <span className="truncate">{card.connectionNode}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Connection Explanation Caption */}
      <div className="mt-3 rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 text-center text-xs text-slate-200">
        {activeUnlocked && activeCard ? (
          <span className="inline-flex items-center justify-center gap-1.5 text-emerald-200">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span>{activeCard.connectionFlow}</span>
          </span>
        ) : (
          <span className="text-slate-300">
            Tap any card below to light up how{" "}
            <strong className="text-amber-200">MB Solar Hub</strong> connects you.
          </span>
        )}
      </div>
    </div>
  );
}
