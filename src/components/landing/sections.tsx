import type { ReactNode } from "react";
import Link from "next/link";
import { Avatar, Badge, buttonVariants, Card } from "@/components/ui";
import { ArrowRightIcon, MapPinIcon } from "@/components/ui/icons";
import { Reveal } from "@/components/landing/reveal";
import { APP_URL } from "@/lib/constants/app-url";
import { GLOBAL_COUNTRIES, GLOBAL_TECH_HUBS } from "@/lib/constants/tech-hubs";
import { HUB_PASSPORT_META } from "@/lib/constants/tech-corridors";
import type { HubTour } from "@/lib/landing/data";

function formatLocalTime(timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone,
    }).format(new Date());
  } catch {
    return "12:00";
  }
}

const PASSPORT_HUB_IDS = ["bengaluru", "hyderabad", "silicon-valley", "new-york", "london", "singapore", "berlin", "toronto"] as const;

export function PassportHubCards({ tours }: { tours: HubTour[] }) {
  const tourById = new Map(tours.map((t) => [t.id, t]));
  const hubs = PASSPORT_HUB_IDS.flatMap((id) => {
    const hub = GLOBAL_TECH_HUBS.find((candidate) => candidate.id === id);
    if (!hub) return [];
    const meta = HUB_PASSPORT_META[id];
    const liveTour = tourById.get(id);
    return [{ hub, meta, liveTour }];
  });

  return (
    <section className="border-t border-line py-14 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-xl">
            <p className="font-mono text-xs font-medium tracking-wider text-accent-text uppercase">Global Hub Passports</p>
            <h2 className="mt-2 font-display text-[clamp(1.6rem,3vw,2.35rem)] font-semibold leading-[1.1] tracking-[-0.025em] text-fg">
              Stamp into a city&apos;s live tech scene
            </h2>
          </div>
          <a href={APP_URL} className={buttonVariants({ variant: "secondary", size: "sm", className: "rounded-full self-start sm:self-auto" })}>
            All {GLOBAL_TECH_HUBS.length} hubs
            <ArrowRightIcon className="size-3.5" />
          </a>
        </Reveal>

        <div className="mt-8 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {hubs.map(({ hub, meta, liveTour }, index) => {
            const stampCode = meta?.stampCode ?? hub.countryCode;
            const localTime = meta ? formatLocalTime(meta.timeZone) : "—";
            const climate = meta?.climate ?? hub.country;
            const tagline = meta?.tagline ?? `${hub.country} tech hub`;
            return (
              <Reveal key={hub.id} index={index % 4} className="surface-tray rounded-[20px] p-1">
                <Link
                  href={`${APP_URL}/?hub=${encodeURIComponent(hub.id)}`}
                  className="focus-ring group flex h-full flex-col justify-between rounded-[16px] border border-line bg-surface-1 p-4 transition-ui hover:border-line-strong hover:bg-surface-2 elev-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-lg border border-dashed border-accent/50 bg-accent-soft px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-accent-text">
                        {stampCode}
                      </span>
                      <span className="font-mono text-[11px] text-fg-subtle tabular">
                        {localTime} · {climate}
                      </span>
                    </div>

                    <h3 className="mt-3.5 font-display text-lg font-semibold tracking-tight text-fg group-hover:text-accent-text transition-colors">
                      {hub.id === "silicon-valley" ? "Silicon Valley" : hub.id === "new-york" ? "New York" : hub.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-fg-muted">{tagline}</p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs">
                    {liveTour && liveTour.roles > 0 ? (
                      <span className="inline-flex items-center gap-1.5 font-mono font-medium text-fg tabular">
                        <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
                        {liveTour.roles.toLocaleString("en-US")} roles
                        <span className="text-fg-subtle">· {liveTour.companies} cos</span>
                      </span>
                    ) : (
                      <span className="font-mono text-fg-subtle">{hub.country}</span>
                    )}
                    <ArrowRightIcon className="size-3.5 shrink-0 text-fg-subtle transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-accent-text" />
                  </div>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function SectionHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <Reveal className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
      <div className="max-w-2xl">
        <p className="text-sm font-medium text-accent-text">{eyebrow}</p>
        <h2 className="mt-3 font-display text-[clamp(1.75rem,3.6vw,3rem)] font-semibold leading-[1.1] tracking-[-0.02em] text-fg">
          {title}
        </h2>
        {description && <p className="mt-4 max-w-[60ch] text-base text-fg-muted">{description}</p>}
      </div>
      {action}
    </Reveal>
  );
}

export function HubsByCountry() {
  const countries = GLOBAL_COUNTRIES.filter((country) => country.code !== "ALL").flatMap((country) => {
    const hub = GLOBAL_TECH_HUBS.find((candidate) => candidate.id === country.defaultHubId);
    return hub ? [{ country, hub }] : [];
  });

  return (
    <section className="py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow="Global company directory"
          title="Explore tech companies by country"
          description="Start with a leading technology hub in each country, then browse companies, startups and live roles on the map."
          action={
            <a href={APP_URL} className={buttonVariants({ variant: "secondary" })}>
              Open global atlas
              <ArrowRightIcon className="size-4" />
            </a>
          }
        />
        <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {countries.map(({ country, hub }, index) => (
            <Reveal key={country.code} index={index % 4}>
              <Link
                href={`/hub/${country.code.toLowerCase()}/${hub.id}`}
                className="focus-ring group block rounded-2xl"
              >
                <Card interactive padding="sm" className="flex items-center gap-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-surface-3 font-mono text-xs text-fg-muted">
                    {country.code}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-medium text-fg">{hub.name}</h3>
                    <p className="mt-0.5 truncate text-sm text-fg-muted">{country.name}</p>
                  </div>
                  <ArrowRightIcon className="size-4 shrink-0 text-fg-subtle transition-transform duration-200 group-hover:translate-x-0.5" />
                </Card>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export type FeaturedPlace = {
  id: string;
  title: string;
  slug: string;
  short_description: string | null;
  locality: string | null;
  city: string | null;
  verification_status: string | null;
  active_jobs_count: number | null;
};

export function FeaturedCompanies({ places }: { places: FeaturedPlace[] }) {
  if (places.length === 0) return null;

  return (
    <section className="border-t border-line py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow="Company profiles"
          title="Companies worth knowing"
          description="Understand a team before you apply, partner or visit: stage, location, stack and open roles in one place."
        />
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {places.map((place, index) => (
            <Reveal key={place.id} index={index % 3}>
              <Link href={`/company/${place.slug}`} className="focus-ring group block h-full rounded-2xl">
                <Card interactive className="flex h-full flex-col justify-between gap-6">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <Avatar name={place.title} size="lg" />
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {place.verification_status === "verified" && <Badge variant="success">Verified</Badge>}
                        {place.active_jobs_count ? (
                          <Badge variant="accent">{place.active_jobs_count === 1 ? "1 role" : `${place.active_jobs_count} roles`}</Badge>
                        ) : null}
                      </div>
                    </div>
                    <h3 className="mt-5 font-display text-xl font-semibold tracking-tight text-fg">{place.title}</h3>
                    {(place.locality || place.city) && (
                      <p className="mt-1 flex items-center gap-1.5 text-sm text-fg-subtle">
                        <MapPinIcon className="size-4" />
                        {[place.locality, place.city].filter(Boolean).join(", ")}
                      </p>
                    )}
                    {place.short_description && (
                      <p className="mt-3 line-clamp-2 text-sm text-fg-muted">{place.short_description}</p>
                    )}
                  </div>
                  <span className="flex items-center gap-1.5 text-sm font-medium text-accent-text">
                    View profile
                    <ArrowRightIcon className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </span>
                </Card>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export type StoryItem = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  cover_image_url: string | null;
  category: string | null;
  author_name: string | null;
  reading_time_minutes: number | null;
};

export function Stories({ stories }: { stories: StoryItem[] }) {
  if (stories.length === 0) return null;

  return (
    <section className="border-t border-line py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          eyebrow="Tech ecosystem guides"
          title="Stories from the ecosystem"
          description="Guides and perspectives on technology hubs, company ecosystems and the people building what comes next."
          action={
            <Link href="/blog" className={buttonVariants({ variant: "secondary" })}>
              Read all stories
              <ArrowRightIcon className="size-4" />
            </Link>
          }
        />
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stories.map((story, index) => (
            <Reveal key={story.id} index={index}>
              <Link href={`/blog/${story.slug}`} className="focus-ring group block h-full rounded-2xl">
                <Card interactive padding="none" className="flex h-full flex-col overflow-hidden">
                  <div className="relative aspect-[16/10] overflow-hidden bg-surface-3">
                    {story.cover_image_url && (
                      // eslint-disable-next-line @next/next/no-img-element -- remote hosts are not configured for next/image
                      <img
                        src={story.cover_image_url}
                        alt=""
                        width={640}
                        height={400}
                        loading="lazy"
                        decoding="async"
                        className="size-full object-cover transition-transform duration-500 ease-emphasized motion-safe:group-hover:scale-[1.03]"
                      />
                    )}
                    {story.category && (
                      <Badge className="absolute left-3 top-3 bg-surface-2/90 backdrop-blur-sm">{story.category}</Badge>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col justify-between gap-5 p-5">
                    <div>
                      <h3 className="line-clamp-2 font-display text-lg font-semibold leading-snug tracking-tight text-fg">
                        {story.title}
                      </h3>
                      {story.excerpt && <p className="mt-2 line-clamp-2 text-sm text-fg-muted">{story.excerpt}</p>}
                    </div>
                    <p className="text-sm text-fg-subtle">
                      {[story.author_name && `By ${story.author_name}`, story.reading_time_minutes && `${story.reading_time_minutes} min read`]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                </Card>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CtaBand() {
  return (
    <section className="px-4 pb-14 pt-4 sm:px-6 sm:pb-16 lg:px-8">
      <Reveal className="mx-auto max-w-6xl">
        <div className="surface-tray rounded-[28px] p-1.5">
          <div className="lp-grain lp-static relative isolate overflow-hidden rounded-[23px] border border-line bg-surface-1 px-6 py-12 text-center elev-md sm:px-10 sm:py-14">
            <div aria-hidden="true" className="lp-mesh -z-10">
              <div className="lp-blob lp-blob-a" />
              <div className="lp-blob lp-blob-b" />
            </div>
            <h2 className="mx-auto max-w-2xl font-display text-[clamp(1.65rem,3.4vw,2.6rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-fg">
              Stop scrolling job lists.{" "}
              <span className="text-accent-text">Open the live map.</span>
            </h2>
            <p className="mx-auto mt-3 max-w-[50ch] text-sm text-fg-muted sm:text-base">
              Pick a city, drop your resume, and see which teams near you are hiring right now.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <a
                href={APP_URL}
                className="focus-ring surface-glaze inline-flex h-11 items-center justify-center gap-2 rounded-full px-6 text-sm font-medium text-accent-fg transition-ui hover:brightness-105 active:scale-[0.98]"
              >
                Open Atlas
                <ArrowRightIcon className="size-4" />
              </a>
              <a href={`${APP_URL}/matches`} className={buttonVariants({ variant: "secondary", size: "lg", className: "rounded-full" })}>
                Match my resume
              </a>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
