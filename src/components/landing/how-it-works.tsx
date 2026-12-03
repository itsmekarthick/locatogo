"use client";

import { ArrowUpRightIcon, GlobeIcon, MapPinIcon, SparklesIcon } from "@/components/ui/icons";
import { Reveal } from "@/components/landing/reveal";
import type { LandingLive } from "@/lib/landing/data";

type HowItWorksProps = { hubNames?: string[]; hubCount: number; countryCount: number; live: LandingLive };

const fmt = (value: number) => value.toLocaleString("en-US");

export function HowItWorks({ hubCount, countryCount, live }: HowItWorksProps) {
  const topMatches = live.demoMatches.slice(0, 3);
  const sampleMatch = topMatches[0];

  return (
    <section className="py-14 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-xl">
            <p className="font-mono text-xs font-medium tracking-wider text-accent-text uppercase">How it works</p>
            <h2 className="mt-2 font-display text-[clamp(1.6rem,3vw,2.35rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-fg">
              From map pin to direct apply in three moves
            </h2>
          </div>
          <p className="max-w-[40ch] text-sm text-fg-muted">
            Zero recruiter spam, zero stale reposts. Live company data across {hubCount} hubs in {countryCount} countries.
          </p>
        </Reveal>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {/* Scene 1: Spatial Discovery */}
          <Reveal index={0} className="surface-tray rounded-[22px] p-1.5">
            <div className="flex h-full flex-col justify-between rounded-[17px] border border-line bg-surface-1 p-5 elev-sm">
              <div
                aria-hidden="true"
                className="relative mb-5 flex h-40 items-center justify-center overflow-hidden rounded-xl border border-line bg-surface-0"
              >
                <div
                  className="absolute inset-0 opacity-35"
                  style={{
                    backgroundImage:
                      "radial-gradient(circle at 1px 1px, var(--border-strong) 1px, transparent 0)",
                    backgroundSize: "16px 16px",
                  }}
                />
                <span className="ms-radar-ring absolute size-16 rounded-full border border-accent/45" />
                <span className="ms-radar-ring-delay absolute size-16 rounded-full border border-accent/30" />
                <span className="relative z-10 grid size-9 place-items-center rounded-xl border border-accent/40 bg-accent-soft text-accent-text shadow-xs">
                  <GlobeIcon className="size-4" />
                </span>

                <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-1/90 px-2.5 py-0.5 text-[10px] font-medium text-fg shadow-xs">
                  <span className="size-1.5 rounded-full bg-success" />
                  Indiranagar
                </span>
                <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-1/90 px-2.5 py-0.5 text-[10px] font-medium text-fg shadow-xs">
                  <span className="size-1.5 rounded-full bg-accent" />
                  ORR Bellandur
                </span>
                <span className="absolute right-3 top-3 rounded-full bg-accent-soft px-2 py-0.5 font-mono text-[10px] font-semibold text-accent-text tabular">
                  {fmt(live.companies)} cos
                </span>
              </div>

              <div>
                <p className="font-mono text-[11px] font-medium text-accent-text">01 · SPATIAL DISCOVERY</p>
                <h3 className="mt-1.5 font-display text-lg font-semibold tracking-tight text-fg">
                  Zoom into real tech corridors
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">
                  Explore neighborhoods like Indiranagar, ORR, SoMa, or Shoreditch and see who&apos;s hiring right down to the street.
                </p>
              </div>
            </div>
          </Reveal>

          {/* Scene 2: AI Resume Match */}
          <Reveal index={1} className="surface-tray rounded-[22px] p-1.5">
            <div className="flex h-full flex-col justify-between rounded-[17px] border border-line bg-surface-1 p-5 elev-sm">
              <div
                aria-hidden="true"
                className="relative mb-5 flex h-40 flex-col justify-center gap-2.5 overflow-hidden rounded-xl border border-line bg-surface-0 p-3.5"
              >
                <div className="ms-scan-beam pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-transparent via-accent/20 to-transparent" />

                <div className="flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-fg">
                    <SparklesIcon className="size-3.5 text-accent-text" />
                    Resume fit engine
                  </span>
                  <span className="font-mono text-[10px] text-fg-subtle tabular">{fmt(live.roles)} scanned</span>
                </div>

                {(topMatches.length > 0
                  ? topMatches
                  : [
                      { id: "1", company: "Stripe", title: "Staff Frontend", score: 94 },
                      { id: "2", company: "Snowflake", title: "ML Systems", score: 89 },
                      { id: "3", company: "Swiggy", title: "Backend SDE-2", score: 86 },
                    ]
                ).map((item, idx) => (
                  <div key={item.id} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="truncate font-medium text-fg">
                        {item.company} <span className="text-fg-subtle">· {item.title}</span>
                      </span>
                      <span className="ml-2 shrink-0 font-mono text-[10px] font-semibold text-accent-text tabular">
                        {item.score}%
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
                      <div
                        className="ms-score-bar h-full rounded-full bg-accent"
                        style={{
                          width: `${Math.min(100, Math.max(55, item.score))}%`,
                          animationDelay: `${idx * 0.25}s`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <p className="font-mono text-[11px] font-medium text-accent-text">02 · AI RESUME MATCH</p>
                <h3 className="mt-1.5 font-display text-lg font-semibold tracking-tight text-fg">
                  Instant fit scores, explained
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">
                  Upload your resume once. Every active role is ranked against your stack and experience with clear match notes.
                </p>
              </div>
            </div>
          </Reveal>

          {/* Scene 3: Direct Apply & Commute Check */}
          <Reveal index={2} className="surface-tray rounded-[22px] p-1.5">
            <div className="flex h-full flex-col justify-between rounded-[17px] border border-line bg-surface-1 p-5 elev-sm">
              <div
                aria-hidden="true"
                className="relative mb-5 flex h-40 flex-col items-center justify-center overflow-hidden rounded-xl border border-line bg-surface-0 p-3"
              >
                <div className="ms-commute-ring relative grid size-28 place-items-center rounded-full border border-dashed border-accent/60 bg-accent-soft/50">
                  <span className="absolute -top-2 rounded-full border border-line bg-surface-1 px-2 py-0.5 font-mono text-[9px] font-semibold text-accent-text">
                    5 km radius
                  </span>
                  <div className="ms-float-pin flex items-center gap-1.5 rounded-full border border-line-strong bg-surface-1 px-2.5 py-1 text-[11px] font-medium text-fg shadow-sm">
                    <MapPinIcon className="size-3.5 text-accent-text" />
                    Home pin
                  </div>
                </div>

                <div className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-[10px] font-medium text-accent-fg shadow-xs">
                  {sampleMatch ? `Apply · ${sampleMatch.company}` : "Direct ATS Apply"}
                  <ArrowUpRightIcon className="size-3" />
                </div>
              </div>

              <div>
                <p className="font-mono text-[11px] font-medium text-accent-text">03 · DIRECT APPLY &amp; COMMUTE</p>
                <h3 className="mt-1.5 font-display text-lg font-semibold tracking-tight text-fg">
                  Check the commute, apply direct
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">
                  Drop a 5 km or 10 km commute ring around home, inspect team reviews and stack, then apply straight on the company&apos;s ATS.
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
