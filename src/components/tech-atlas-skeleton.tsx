"use client";

import { BrandLogo } from "@/components/brand-logo";

export function MapCanvasSkeleton({
  title = "Loading map tiles…",
}: {
  title?: string;
  subtitle?: string;
}) {
  return (
    <div role="status" aria-live="polite" className="relative h-full min-h-[400px] w-full select-none overflow-hidden bg-surface-0 text-fg">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.04] dark:opacity-[0.07]"
        style={{
          backgroundImage: `
            linear-gradient(to right, currentColor 1px, transparent 1px),
            linear-gradient(to bottom, currentColor 1px, transparent 1px)
          `,
          backgroundSize: "48px 48px",
        }}
      />
      <div className="glass elev-md absolute bottom-6 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-line px-3.5 py-1.5 text-xs font-medium text-fg-muted">
        <span className="size-2 rounded-full bg-accent motion-safe:animate-pulse" />
        {title}
      </div>
    </div>
  );
}

/** Non-blocking app-shell skeleton: renders immediately instead of a full-screen splash loader. */
export function TechAtlasSkeleton() {
  return (
    <div role="status" aria-live="polite" className="flex h-dvh w-full flex-col overflow-hidden bg-surface-0 font-sans text-fg antialiased">
      {/* Top command bar shell */}
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-[var(--glass)] px-4 backdrop-blur-xl">
        <BrandLogo size={28} />
        <div className="h-9 w-36 rounded-xl bg-surface-3/80 motion-safe:animate-pulse" />
        <div className="hidden h-9 flex-1 rounded-xl bg-surface-3/70 motion-safe:animate-pulse md:block" />
        <div className="ml-auto flex items-center gap-2">
          <div className="hidden h-9 w-48 rounded-full bg-surface-3/80 motion-safe:animate-pulse md:block" />
          <div className="size-9 rounded-full bg-surface-3/80 motion-safe:animate-pulse" />
        </div>
      </div>

      {/* Full-bleed map canvas + floating left drawer skeleton */}
      <div className="relative flex-1 overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.04] dark:opacity-[0.07]"
          style={{
            backgroundImage: `
              linear-gradient(to right, currentColor 1px, transparent 1px),
              linear-gradient(to bottom, currentColor 1px, transparent 1px)
            `,
            backgroundSize: "56px 56px",
          }}
        />

        <div className="absolute inset-y-3 left-3 hidden w-[25.5rem] flex-col gap-3 rounded-2xl border border-line bg-[var(--glass)] p-4 backdrop-blur-xl lg:flex">
          <div className="space-y-2">
            <div className="h-5 w-44 rounded-lg bg-surface-3 motion-safe:animate-pulse" />
            <div className="h-3.5 w-60 rounded-lg bg-surface-3/70 motion-safe:animate-pulse" />
          </div>
          <div className="flex gap-2">
            <div className="h-7 w-24 rounded-full bg-surface-3 motion-safe:animate-pulse" />
            <div className="h-7 w-28 rounded-full bg-surface-3/70 motion-safe:animate-pulse" />
          </div>
          <div className="mt-2 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 rounded-xl border border-line/60 bg-surface-1/60 p-3">
                <div className="size-10 shrink-0 rounded-xl bg-surface-3 motion-safe:animate-pulse" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-32 rounded bg-surface-3 motion-safe:animate-pulse" />
                  <div className="h-3 w-44 rounded bg-surface-3/70 motion-safe:animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Non-blocking status pill */}
        <div className="glass elev-md absolute bottom-6 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-line px-4 py-2 text-xs font-medium text-fg-muted">
          <span className="size-2 rounded-full bg-accent motion-safe:animate-pulse" />
          Hydrating live atlas…
        </div>
      </div>
    </div>
  );
}

export default TechAtlasSkeleton;
