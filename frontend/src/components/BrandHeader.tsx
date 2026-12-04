import { ExternalLink, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { FormCategory, OFFICIAL_WEBSITE_URL } from "../data/solarContent";
import { getWebsiteRedirectHref } from "../services/api";

interface BrandHeaderProps {
  sourcePage: string;
  selectedCategory?: FormCategory | null;
}

export function BrandHeader({ sourcePage, selectedCategory }: BrandHeaderProps) {
  const websiteHref = getWebsiteRedirectHref({
    sourcePage,
    utmContent: `${sourcePage}_header_link`,
    category: selectedCategory,
  });

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#071324]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-3 group focus:outline-none">
          <img
            src="/images/mb-solar-hub-logo.svg"
            alt="MB Solar Hub Logo"
            className="h-10 w-10 rounded-xl shadow-md shadow-emerald-950/50 transition-transform group-hover:scale-105"
          />
          <div className="leading-tight">
            <div className="font-display text-sm font-bold tracking-wide text-white sm:text-base">
              MB SOLAR HUB
            </div>
            <div className="text-[11px] font-medium text-amber-300/95 sm:text-xs">
              India&apos;s #1 Solar Aggregator Platform
            </div>
          </div>
        </Link>

        <a
          href={websiteHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Visit official MB Solar Hub website"
          className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/15 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:border-amber-300 hover:bg-amber-400/25 active:scale-95 sm:px-4 sm:py-2 sm:text-sm"
        >
          <span>Visit Website</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </header>
  );
}

interface BrandFooterProps {
  sourcePage: string;
  selectedCategory?: FormCategory | null;
}

export function BrandFooter({ sourcePage, selectedCategory }: BrandFooterProps) {
  const footerHref = getWebsiteRedirectHref({
    sourcePage: "footer",
    utmContent: `${sourcePage}_footer_link`,
    category: selectedCategory,
  });

  return (
    <footer className="mt-12 border-t border-white/10 bg-[#050E1B]/90 px-4 py-7 text-slate-400">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left">
        <div>
          <p className="font-display text-sm font-semibold text-white">
            MB SOLAR HUB <span className="text-amber-300">• RE-NXT Expo 2026</span>
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            Official Website:{" "}
            <a
              href={footerHref}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-emerald-300 underline decoration-emerald-400/40 underline-offset-4 hover:text-emerald-200"
            >
              {OFFICIAL_WEBSITE_URL}
            </a>
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 text-xs">
          <Link
            to="/privacy"
            className="inline-flex items-center gap-1 text-slate-300 transition hover:text-white"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            Privacy Information
          </Link>
          <span className="text-slate-600">|</span>
          <Link to="/admin" className="text-slate-400 transition hover:text-amber-300">
            Management Portal
          </Link>
        </div>
      </div>
    </footer>
  );
}
