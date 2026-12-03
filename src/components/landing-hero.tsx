"use client";

import { useRef, type CSSProperties } from "react";
import { Badge, buttonVariants } from "@/components/ui";
import { ArrowRightIcon } from "@/components/ui/icons";
import { CommandSearch, type SearchHub } from "@/components/landing/command-search";
import { HeroPreview } from "@/components/landing/hero-preview";
import { useInView } from "@/components/landing/use-in-view";
import { APP_URL } from "@/lib/constants/app-url";
import type { LandingLive } from "@/lib/landing/data";

const TRENDING = ["AI startups", "SaaS companies", "GCCs", "Fintech", "Remote jobs", "Bengaluru"];

const rise = (index: number) => ({ "--i": index }) as CSSProperties;

type LandingHeroProps = {
  openRoles: number | null;
  hubs: SearchHub[];
  popularHubs: SearchHub[];
  examples: string[];
  live: LandingLive;
  hubCount: number;
  countryCount: number;
};

export function LandingHero({
  openRoles,
  hubs,
  popularHubs,
  examples,
  live,
  hubCount,
  countryCount,
}: LandingHeroProps) {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref);

  const tickerItems = [
    ...live.demoMatches.map((m) => ({
      id: `m-${m.id}`,
      company: m.company,
      title: m.title,
      city: m.location.split(",")[0]?.trim() || "Remote",
    })),
    ...live.fresherRoles.map((r) => ({
      id: `f-${r.id}`,
      company: r.company,
      title: r.title,
      city: r.location.split(",")[0]?.trim() || "Global",
    })),
  ].slice(0, 8);

  return (
    <section
      ref={ref}
      data-active={inView}
      className="lp-hero lp-grain relative isolate overflow-x-clip pb-12 pt-[clamp(1rem,2.2vh,2rem)] sm:pb-16"
    >
      <div aria-hidden="true" className="lp-mesh -z-10">
        <div className="lp-blob lp-blob-a" />
        <div className="lp-blob lp-blob-b" />
        <div className="lp-blob lp-blob-c" />
      </div>

      <div className="mx-auto max-w-6xl px-4 text-center sm:px-6 lg:px-8">
        {openRoles != null && openRoles > 0 && (
          <div className="lp-rise" style={rise(0)}>
            <Badge variant="accent" dot className="h-7 px-3 font-mono tabular">
              {openRoles.toLocaleString("en-US")} live roles across {hubCount} hubs
            </Badge>
          </div>
        )}

        <h1
          className="lp-rise mx-auto mt-[clamp(0.5rem,1.4vh,0.9rem)] max-w-4xl text-balance font-display text-[clamp(2rem,min(4.4vw,6.4vh),3.75rem)] font-semibold leading-[1.06] tracking-[-0.03em] text-fg"
          style={rise(1)}
        >
          See where tech{" "}
          <span className="text-accent-text">actually hires.</span>
        </h1>

        <p className="lp-rise mx-auto mt-3 max-w-[64ch] text-sm text-fg-muted sm:text-base" style={rise(2)}>
          Ditch the black-hole job boards. Explore live engineering hubs on an interactive map, drop your resume for
          instant fit scores, and apply straight to company ATS pages.
        </p>

        <div className="lp-rise relative z-20 mx-auto mt-5 max-w-2xl" style={rise(3)}>
          <CommandSearch hubs={hubs} popularHubs={popularHubs} examples={examples} />
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5 text-sm text-fg-subtle">
            <span className="text-xs font-medium text-fg-subtle">Trending</span>
            {TRENDING.map((tag) => (
              <a
                key={tag}
                href={`${APP_URL}/?q=${encodeURIComponent(tag)}`}
                className="focus-ring inline-flex h-7 items-center rounded-full border border-line-strong bg-surface-1/75 px-3 text-xs text-fg-muted transition-ui hover:bg-surface-3 hover:text-fg pointer-coarse:h-10"
              >
                {tag}
              </a>
            ))}
          </div>
        </div>

        <div className="lp-rise mt-5 flex flex-wrap items-center justify-center gap-3" style={rise(4)}>
          <a
            href={APP_URL}
            className="focus-ring surface-glaze inline-flex h-10 items-center justify-center gap-2 rounded-full px-5 text-sm font-medium text-accent-fg transition-ui hover:brightness-105 active:scale-[0.98]"
          >
            Open Atlas
            <ArrowRightIcon className="size-4" />
          </a>
          <a href={`${APP_URL}/matches`} className={buttonVariants({ variant: "secondary", size: "md", className: "rounded-full" })}>
            Match my resume
          </a>
        </div>

        {/* Live floating role ticker */}
        {tickerItems.length > 0 && (
          <div
            className="lp-rise lp-ticker-wrap relative mx-auto mt-6 max-w-5xl overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]"
            style={rise(5)}
            aria-label="Live open roles ticker"
          >
            <div className="lp-ticker-track gap-2.5 py-1">
              {[...tickerItems, ...tickerItems].map((item, idx) => (
                <a
                  key={`${item.id}-${idx}`}
                  href={`${APP_URL}/?q=${encodeURIComponent(item.company)}`}
                  className="inline-flex shrink-0 items-center gap-2 rounded-full border border-line bg-surface-1/90 px-3 py-1.5 text-xs shadow-xs backdrop-blur-sm transition-ui hover:border-line-strong hover:bg-surface-2"
                >
                  <span className="size-1.5 shrink-0 rounded-full bg-success" aria-hidden="true" />
                  <span className="font-semibold text-fg">{item.company}</span>
                  <span className="text-fg-subtle">·</span>
                  <span className="max-w-[160px] truncate text-fg-muted">{item.title}</span>
                  <span className="text-fg-subtle">·</span>
                  <span className="font-mono text-[11px] text-accent-text">{item.city}</span>
                </a>
              ))}
            </div>
          </div>
        )}

        <div className="lp-rise mt-4 sm:mt-5" style={rise(6)}>
          <HeroPreview live={live} hubCount={hubCount} countryCount={countryCount} />
        </div>
      </div>
    </section>
  );
}
