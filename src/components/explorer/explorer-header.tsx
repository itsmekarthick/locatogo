"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { UserProfileMenu } from "@/components/user-profile-menu";
import { ThemeToggle } from "@/components/theme-toggle";
import { Tab, TabList, Tabs } from "@/components/ui";
import {
  BriefcaseIcon,
  CheckIcon,
  ChevronDownIcon,
  GridIcon,
  LocateIcon,
  MapIcon,
  SearchIcon,
  SparklesIcon,
} from "@/components/ui/icons";
import { RollingNumber } from "@/components/explorer/rolling-number";
import type { CountryInfo, TechHub } from "@/lib/constants/tech-hubs";
import { cn } from "@/lib/utils/cn";

export type ViewMode = "map" | "grid" | "jobs";

function CodeChip({ code, active }: { code: string; active?: boolean }) {
  return (
    <span
      className={cn(
        "rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none",
        active ? "bg-accent-soft text-accent-text" : "bg-surface-3 text-fg-subtle",
      )}
    >
      {code === "ALL" ? "ALL" : code}
    </span>
  );
}

type HubSwitcherProps = {
  countries: CountryInfo[];
  countryCounts: Record<string, number>;
  selectedCountry: CountryInfo;
  onSelectCountry: (code: string) => void;
  hubs: TechHub[];
  hubCounts: Record<string, number>;
  selectedHubId: string;
  onSelectHub: (hub: TechHub) => void;
  gpsRequesting: boolean;
  atNearestHub: boolean;
  onLocate: () => void;
};

/** Compact floating popover replacing the 25+ overflowing city pill bar. */
function HubSwitcher({
  countries,
  countryCounts,
  selectedCountry,
  onSelectCountry,
  hubs,
  hubCounts,
  selectedHubId,
  onSelectHub,
  gpsRequesting,
  atNearestHub,
  onLocate,
}: HubSwitcherProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedHub = useMemo(
    () => hubs.find((h) => h.id === selectedHubId) ?? hubs[0],
    [hubs, selectedHubId],
  );

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    const onDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const filteredHubs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return hubs;
    return hubs.filter(
      (hub) =>
        hub.name.toLowerCase().includes(q) ||
        (hub.country || "").toLowerCase().includes(q) ||
        hub.countryCode.toLowerCase().includes(q),
    );
  }, [hubs, query]);

  const activeCount = selectedHub ? hubCounts[selectedHub.id] || 0 : 0;

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          "focus-ring inline-flex h-10 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition-ui motion-safe:active:scale-[0.98] pointer-coarse:h-11",
          open
            ? "border-accent bg-accent-soft text-accent-text"
            : "border-line-strong bg-surface-1/90 text-fg hover:border-line-strong hover:bg-surface-2",
        )}
      >
        <CodeChip code={selectedHub?.countryCode || selectedCountry.code} active={open} />
        <span className="max-w-[7.5rem] truncate font-medium sm:max-w-[10rem]">
          {selectedHub?.name || selectedCountry.name}
        </span>
        {activeCount > 0 && (
          <span className="hidden rounded-full bg-surface-3 px-1.5 py-0.5 font-mono text-[10px] tabular text-fg-muted sm:inline">
            {activeCount.toLocaleString("en-US")}
          </span>
        )}
        <ChevronDownIcon className={cn("size-4 text-fg-subtle transition-transform duration-200", open && "rotate-180")} />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Switch tech hub or country"
          className="surface-tray motion-blur-in absolute left-0 top-full z-[var(--z-dropdown)] mt-2 w-[min(26rem,calc(100vw-1.5rem))] rounded-2xl p-3 elev-lg"
        >
          {/* Search + Near me */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to city or hub…"
                className="focus-ring h-9 w-full rounded-xl border border-line bg-surface-1 pl-9 pr-3 text-sm text-fg placeholder:text-fg-subtle"
              />
            </div>
            <button
              type="button"
              disabled={gpsRequesting}
              onClick={() => {
                onLocate();
                setOpen(false);
              }}
              className={cn(
                "focus-ring inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-ui",
                atNearestHub
                  ? "border-accent bg-accent-soft text-accent-text"
                  : "border-line bg-surface-1 text-fg hover:bg-surface-3",
              )}
            >
              <LocateIcon className={cn("size-3.5", gpsRequesting && "animate-pulse")} />
              {gpsRequesting ? "Locating" : "Near me"}
            </button>
          </div>

          {/* Country filter strip */}
          <div className="no-scrollbar mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-1">
            {countries.map((country) => {
              const active = country.code === selectedCountry.code;
              const count = countryCounts[country.code] || 0;
              return (
                <button
                  key={country.code}
                  type="button"
                  onClick={() => onSelectCountry(country.code)}
                  className={cn(
                    "focus-ring inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors",
                    active
                      ? "border-accent bg-accent-soft text-accent-text"
                      : "border-line bg-surface-1 text-fg-muted hover:bg-surface-3 hover:text-fg",
                  )}
                >
                  <span className="font-mono text-[10px]">{country.code}</span>
                  <span>{country.name}</span>
                  {count > 0 && <span className="font-mono text-[10px] tabular opacity-70">{count.toLocaleString("en-US")}</span>}
                </button>
              );
            })}
          </div>

          {/* Hub grid */}
          <div className="mt-2 max-h-72 overflow-y-auto overscroll-contain pr-0.5">
            {filteredHubs.length === 0 ? (
              <p className="py-6 text-center text-xs text-fg-subtle">No matching tech hubs.</p>
            ) : (
              <div className="grid grid-cols-2 gap-1.5">
                {filteredHubs.map((hub) => {
                  const active = hub.id === selectedHubId;
                  const count = hubCounts[hub.id] || 0;
                  const featured = count >= 500;
                  return (
                    <button
                      key={hub.id}
                      type="button"
                      onClick={() => {
                        onSelectHub(hub);
                        setOpen(false);
                        setQuery("");
                      }}
                      className={cn(
                        "focus-ring flex min-h-11 items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors duration-150",
                        active
                          ? "border-accent bg-accent-soft text-accent-text"
                          : "border-transparent bg-surface-1/70 text-fg hover:border-line hover:bg-surface-3/80",
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        {featured && (
                          <span
                            aria-hidden="true"
                            title="Featured major hub"
                            className="size-1.5 shrink-0 rounded-full bg-[var(--signal-amber)]"
                          />
                        )}
                        <span className="truncate text-sm font-medium">{hub.name}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5 font-mono text-[11px] tabular text-fg-subtle">
                        {count > 0 ? count.toLocaleString("en-US") : "—"}
                        {active && <CheckIcon className="size-3.5 text-accent-text" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

type ExplorerHeaderProps = {
  renderSearch: () => ReactNode;
  viewMode: ViewMode;
  onViewMode: (mode: ViewMode) => void;
  hiringOnly: boolean;
  totalOpenings: number;
  freshers: boolean;
  freshersCount: number;
  onFreshers: (next: boolean) => void;
  onToggleHiring: () => void;
  countries: CountryInfo[];
  countryCounts: Record<string, number>;
  selectedCountry: CountryInfo;
  onSelectCountry: (code: string) => void;
  hubs: TechHub[];
  hubCounts: Record<string, number>;
  selectedHubId: string;
  onSelectHub: (hub: TechHub) => void;
  gpsRequesting: boolean;
  atNearestHub: boolean;
  onLocate: () => void;
};

/** Single-row translucent Command Bar: brand, Hub Switcher popover, fluid search, view & hiring controls. */
export function ExplorerHeader({
  renderSearch,
  viewMode,
  onViewMode,
  totalOpenings,
  countries,
  countryCounts,
  selectedCountry,
  onSelectCountry,
  hubs,
  hubCounts,
  selectedHubId,
  onSelectHub,
  gpsRequesting,
  atNearestHub,
  onLocate,
}: ExplorerHeaderProps) {
  return (
    <header className="relative z-[var(--z-header)] shrink-0 border-b border-line bg-[var(--glass)] backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex w-full max-w-[1680px] items-center gap-2.5 px-3 py-2 sm:px-4">
        {/* Left: Brand + Hub Switcher Popover */}
        <div className="flex shrink-0 items-center gap-2">
          <Link href="/" title="LocaToGo Tech Atlas" className="focus-ring flex shrink-0 items-center gap-2 rounded-lg">
            <BrandLogo size={32} />
            <span className="hidden font-display text-lg font-semibold tracking-tight text-fg xl:inline">
              LocaToGo<span className="text-accent-text">.</span>
            </span>
          </Link>

          <HubSwitcher
            countries={countries}
            countryCounts={countryCounts}
            selectedCountry={selectedCountry}
            onSelectCountry={onSelectCountry}
            hubs={hubs}
            hubCounts={hubCounts}
            selectedHubId={selectedHubId}
            onSelectHub={onSelectHub}
            gpsRequesting={gpsRequesting}
            atNearestHub={atNearestHub}
            onLocate={onLocate}
          />
        </div>

        {/* Center: Fluid, un-cramped Command Search Bar */}
        <div className="hidden min-w-[14rem] flex-1 md:block">{renderSearch()}</div>

        {/* Resume Match quick action right next to Search */}
        <Link
          href="/dashboard?view=matches"
          title="Match your resume to open roles"
          className="focus-ring hidden h-10 shrink-0 items-center gap-1.5 rounded-xl border border-accent/35 bg-accent-soft px-3 text-xs font-semibold text-accent-text transition-ui hover:border-accent/60 hover:bg-accent hover:text-accent-fg motion-safe:active:scale-[0.98] md:inline-flex"
        >
          <SparklesIcon className="size-3.5 shrink-0" />
          <span className="hidden lg:inline">Resume match</span>
          <span className="lg:hidden">Match</span>
        </Link>

        {/* Right: View Segmented Control + Theme + Profile */}
        <div className="ml-auto flex shrink-0 items-center gap-2 md:ml-0">
          <Tabs variant="pill" value={viewMode} onValueChange={(next) => onViewMode(next as ViewMode)} className="hidden md:block">
            <TabList aria-label="View">
              <Tab value="map">
                <MapIcon className="size-4" />
                <span className="max-lg:sr-only">Map</span>
              </Tab>
              <Tab value="grid">
                <GridIcon className="size-4" />
                <span className="max-lg:sr-only">Grid</span>
              </Tab>
              <Tab value="jobs">
                <BriefcaseIcon className="size-4" />
                <span className="max-lg:sr-only">Jobs</span>
                <span className="rounded-full bg-success-soft px-1.5 font-mono text-[11px] tabular text-success max-lg:hidden">
                  <RollingNumber value={totalOpenings} />
                </span>
              </Tab>
            </TabList>
          </Tabs>

          <ThemeToggle />
          <UserProfileMenu />
        </div>
      </div>

      {/* Mobile-only compact search row */}
      <div className="px-3 pb-2 md:hidden">{renderSearch()}</div>
    </header>
  );
}

type MobileDockProps = {
  viewMode: ViewMode;
  onViewMode: (mode: ViewMode) => void;
  totalOpenings: number;
};

/** Phone navigation between Map, Directory and Jobs. In flow, so views never sit under it. */
export function MobileDock({ viewMode, onViewMode, totalOpenings }: MobileDockProps) {
  const items: { id: ViewMode; label: string; icon: ReactNode }[] = [
    { id: "map", label: "Map", icon: <MapIcon /> },
    { id: "grid", label: "Directory", icon: <GridIcon /> },
    { id: "jobs", label: "Jobs", icon: <BriefcaseIcon /> },
  ];

  return (
    <nav
      aria-label="Views"
      className="relative z-[var(--z-sticky)] shrink-0 border-t border-line bg-[var(--glass)] pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-around px-2">
        {items.map((item) => {
          const active = viewMode === item.id;
          return (
            <li key={item.id} className="flex-1">
              <button
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => onViewMode(item.id)}
                className={cn(
                  "focus-ring relative flex h-14 w-full flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium transition-colors duration-200 motion-safe:active:scale-[0.97]",
                  active ? "text-accent-text" : "text-fg-subtle",
                )}
              >
                <span className="text-xl">{item.icon}</span>
                {item.label}
                {item.id === "jobs" && totalOpenings > 0 && (
                  <span className="absolute right-[22%] top-1.5 rounded-full bg-success-soft px-1.5 text-[10px] tabular-nums text-success">
                    {totalOpenings > 999 ? `${(totalOpenings / 1000).toFixed(1)}k` : totalOpenings}
                  </span>
                )}
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-x-6 top-0 h-0.5 origin-center rounded-full bg-accent transition-transform duration-300 ease-emphasized",
                    active ? "scale-x-100" : "scale-x-0",
                  )}
                />
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
