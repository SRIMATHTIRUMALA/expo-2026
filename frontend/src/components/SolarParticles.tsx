import { motion, useReducedMotion } from "framer-motion";

const PARTICLES = [
  { id: 1, left: "8%", top: "18%", size: 5, delay: 0, duration: 7, color: "bg-amber-300/60" },
  { id: 2, left: "22%", top: "62%", size: 4, delay: 1.2, duration: 8, color: "bg-emerald-400/55" },
  { id: 3, left: "38%", top: "28%", size: 6, delay: 0.6, duration: 9, color: "bg-yellow-300/50" },
  { id: 4, left: "58%", top: "14%", size: 4, delay: 2.1, duration: 7.5, color: "bg-amber-400/60" },
  { id: 5, left: "74%", top: "48%", size: 5, delay: 0.9, duration: 8.5, color: "bg-emerald-300/55" },
  { id: 6, left: "88%", top: "24%", size: 6, delay: 1.8, duration: 9.2, color: "bg-yellow-200/55" },
  { id: 7, left: "14%", top: "82%", size: 4, delay: 2.4, duration: 8.2, color: "bg-emerald-400/45" },
  { id: 8, left: "82%", top: "76%", size: 5, delay: 0.4, duration: 7.8, color: "bg-amber-300/55" },
];

export function SolarParticles() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {/* Ambient radial energy glows */}
      <div className="animate-solar-glow absolute -top-24 -right-24 h-72 w-72 rounded-full bg-amber-500/15 blur-3xl" />
      <div className="animate-solar-glow absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-emerald-500/15 blur-3xl" />

      {!shouldReduceMotion &&
        PARTICLES.map((p) => (
          <motion.span
            key={p.id}
            style={{ left: p.left, top: p.top, width: p.size, height: p.size }}
            className={`absolute rounded-full ${p.color} shadow-[0_0_12px_rgba(251,191,36,0.65)]`}
            animate={{
              y: [0, -18, 0],
              opacity: [0.25, 0.85, 0.25],
              scale: [0.9, 1.2, 0.9],
            }}
            transition={{
              duration: p.duration,
              delay: p.delay,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
        ))}
    </div>
  );
}
