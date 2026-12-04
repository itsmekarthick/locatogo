import { z } from "zod";
import { HubDataset, decodeHubCompanies, type HubCompany, type HubCompanyRow } from "@/lib/atlas/hub-model";
import type { HubFilters, HubJobQuery } from "@/lib/atlas/hub-params";
import { GLOBAL_TECH_HUBS, hubDomainSlug, hubIdForDomainSlug } from "@/lib/constants/tech-hubs";
import { LEVEL_IDS, parseIdList, ROLE_CATEGORY_IDS, WORK_MODE_IDS, type JobFacets } from "@/lib/jobs/taxonomy";
import { createSupabasePublicClient } from "@/lib/supabase/public";

// Server side of the Tech Atlas. A hub's filtered companies are loaded once from Postgres, kept in a small bounded
// cache, and every count, page and map cluster is projected from that one dataset so they always agree.

const TTL_MS = 120_000;
/** How old a dataset must be before a request carrying a different version may force a reload from Postgres. */
const RECHECK_MS = 10_000;
const MAX_CACHED_COMPANIES = 80_000;

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().transform((value) => (value && value !== "all" ? value : null));

export const hubFiltersSchema = z.object({
  hub: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,40}$/),
  type: optionalText(40).refine((value) => value === null || /^[a-z_]+$/.test(value)),
  stage: optionalText(40),
  stack: optionalText(60),
  q: optionalText(100),
  level: z.string().max(200).optional(),
  work: z.string().max(100).optional(),
  role: z.string().max(400).optional(),
  freshers: z.enum(["0", "1"]).optional(),
  hiring: z.enum(["0", "1"]).optional(),
});

export function parseHubFilters(input: Record<string, string | undefined>): HubFilters | null {
  const parsed = hubFiltersSchema.safeParse(input);
  if (!parsed.success) return null;
  const value = parsed.data;
  return {
    hub: value.hub,
    type: value.type,
    stage: value.stage,
    stack: value.stack,
    query: value.q && value.q.length >= 2 ? value.q : null,
    levels: parseIdList(value.level, LEVEL_IDS).sort(),
    workModes: parseIdList(value.work, WORK_MODE_IDS).sort(),
    categories: parseIdList(value.role, ROLE_CATEGORY_IDS).sort(),
    freshers: value.freshers === "1",
    hiring: value.hiring === "1",
  };
}

export const ALL_COMPANIES = (hub: string): HubFilters => ({
  hub, type: null, stage: null, stack: null, query: null, levels: [], workModes: [], categories: [], freshers: false, hiring: false,
});

function rpcFilters(filters: HubFilters) {
  return {
    p_domain: hubDomainSlug(filters.hub),
    p_type: null,
    p_stage: filters.stage,
    p_stack: filters.stack,
    p_query: filters.query,
    p_levels: filters.levels,
    p_workplaces: filters.workModes,
    p_categories: filters.categories,
    p_freshers: filters.freshers,
  };
}

type Entry<T> = { at: number; weight: number; promise: Promise<T>; value?: T };

/** Least-recently-used cache with a time to live and one in-flight load per key. A failed refresh keeps the old value. */
class LoadingCache<T> {
  private entries = new Map<string, Entry<T>>();
  constructor(private readonly maxWeight: number, private readonly weigh: (value: T) => number) {}

  get(key: string, load: () => Promise<T>, maxAgeMs = TTL_MS): Promise<T> {
    const now = Date.now();
    const hit = this.entries.get(key);
    if (hit && now - hit.at < maxAgeMs) {
      this.entries.delete(key);
      this.entries.set(key, hit);
      return hit.promise;
    }
    const entry: Entry<T> = {
      at: now,
      weight: 0,
      promise: load().catch((error) => {
        if (this.entries.get(key) === entry) {
          if (hit?.value !== undefined) this.entries.set(key, hit);
          else this.entries.delete(key);
        }
        if (hit?.value !== undefined) return hit.value;
        throw error;
      }),
    };
    entry.promise.then((value) => {
      entry.value = value;
      entry.weight = this.weigh(value);
      this.evict();
    }, () => {});
    this.entries.set(key, entry);
    return entry.promise;
  }

  private evict() {
    let total = 0;
    for (const entry of this.entries.values()) total += entry.weight;
    for (const [key, entry] of this.entries) {
      if (total <= this.maxWeight || this.entries.size <= 1) break;
      total -= entry.weight;
      this.entries.delete(key);
    }
  }
}

const datasets = new LoadingCache<HubDataset>(MAX_CACHED_COMPANIES, (dataset) => Math.max(1, dataset.companies.length));

export function datasetKey(filters: HubFilters): string {
  const f = rpcFilters(filters);
  return JSON.stringify([f.p_domain, f.p_stage, f.p_stack, f.p_query, f.p_levels, f.p_workplaces, f.p_categories, f.p_freshers]);
}

/**
 * Every company of the hub that passes the database-side filters. Type and hiring are applied by the view.
 *
 * Each server instance caches its own copy, so right after a job sync two instances can hold different versions. A
 * caller that already saw another version (`expectedVersion`) makes this instance reload early, so instances converge
 * within seconds instead of a full TTL; if the reload still differs, the caller's version is the stale one.
 */
export async function loadHubDataset(filters: HubFilters, expectedVersion?: string | null): Promise<HubDataset> {
  const key = datasetKey(filters);
  const load = async () => {
    const { data, error } = await createSupabasePublicClient({ revalidate: false }).rpc("tech_atlas_hub_companies", rpcFilters(filters));
    if (error) throw new Error(`tech_atlas_hub_companies failed: ${error.message}`);
    if (!Array.isArray(data)) throw new Error("tech_atlas_hub_companies returned an invalid response.");
    return new HubDataset(decodeHubCompanies(data as HubCompanyRow[]));
  };
  const dataset = await datasets.get(key, load);
  if (!expectedVersion || dataset.version === expectedVersion) return dataset;
  return datasets.get(key, load, RECHECK_MS);
}

export async function loadHubView(filters: HubFilters, expectedVersion?: string | null) {
  const dataset = await loadHubDataset(filters, expectedVersion);
  return { dataset, view: dataset.view(filters.type, filters.hiring) };
}

/** Full records for the given companies of a hub, whatever the filters, in the order asked. */
export async function lookupHubCompanies(hub: string, ids: readonly string[]): Promise<HubCompany[]> {
  const dataset = await loadHubDataset(ALL_COMPANIES(hub));
  return ids.map((id) => dataset.get(id)).filter((company): company is HubCompany => Boolean(company));
}

export type { AtlasSummary, HubTotals } from "@/lib/atlas/hub-params";
import { HUB_LIST_PAGE_SIZE, hubViewportBox, normalizeHubFilters, type AtlasSummary, type HubInitialData, type HubTotals } from "@/lib/atlas/hub-params";
import { HUB_CORRIDORS } from "@/lib/constants/tech-corridors";
import type { TechHub } from "@/lib/constants/tech-hubs";

/**
 * The first answers of a hub page — totals, the first list page and the clusters around the hub center — rendered on
 * the server so the explorer paints complete numbers and the full cluster map without a request. Null if unavailable;
 * the client then loads the same projections itself.
 */
export async function loadHubInitialData(hub: TechHub, input: { type?: string | null; query?: string | null } = {}): Promise<HubInitialData | null> {
  const filters = normalizeHubFilters({ hub: hub.id, type: input.type, query: input.query });
  try {
    const [summary, { dataset, view }] = await Promise.all([
      loadAtlasSummary().catch((error) => {
        console.error("Tech Atlas summary failed:", error);
        return null;
      }),
      loadHubView(filters),
    ]);
    const box = hubViewportBox(hub.lat, hub.lng, hub.zoom);
    return {
      filters,
      summary,
      stats: { version: dataset.version, ...view.stats(HUB_CORRIDORS[hub.id] ?? []) },
      list: { sort: "jobs", limit: HUB_LIST_PAGE_SIZE, page: { version: dataset.version, ...view.page("jobs", 0, HUB_LIST_PAGE_SIZE) } },
      clusters: { version: dataset.version, box, zoom: hub.zoom, features: view.clusters(box, hub.zoom) },
    };
  } catch (error) {
    console.error(`Tech Atlas initial data for ${hub.id} failed:`, error);
    return null;
  }
}

const summaries = new LoadingCache<AtlasSummary>(1, () => 1);

export function loadAtlasSummary(): Promise<AtlasSummary> {
  return summaries.get("summary", async () => {
    const { data, error } = await createSupabasePublicClient({ revalidate: false }).rpc("tech_atlas_hub_summary");
    if (error) throw new Error(`tech_atlas_hub_summary failed: ${error.message}`);
    const raw = data as { domains?: Record<string, { companies: number; hiring: number; roles: number }>; uniqueRoles?: number } | null;
    const hubs: Record<string, HubTotals> = {};
    for (const [slug, totals] of Object.entries(raw?.domains ?? {})) {
      const hubId = hubIdForDomainSlug(slug);
      if (!hubId) continue;
      hubs[hubId] = { companies: Number(totals.companies) || 0, hiring: Number(totals.hiring) || 0, roles: Number(totals.roles) || 0 };
    }
    const countries: Record<string, number> = {};
    let companies = 0;
    for (const hub of GLOBAL_TECH_HUBS) {
      const count = hubs[hub.id]?.companies ?? 0;
      countries[hub.countryCode] = (countries[hub.countryCode] ?? 0) + count;
      companies += count;
    }
    countries.ALL = companies;
    return { hubs, countries, companies, uniqueRoles: Number(raw?.uniqueRoles) || 0 };
  });
}

export async function loadHubFacets(filters: HubFilters): Promise<JobFacets> {
  const { data, error } = await createSupabasePublicClient({ revalidate: false }).rpc("tech_atlas_hub_job_facets", {
    ...rpcFilters(filters),
    p_type: filters.type,
  });
  if (error) throw new Error(`tech_atlas_hub_job_facets failed: ${error.message}`);
  const facets = data as JobFacets;
  return { ...facets, freshers: Number(facets.freshers) || 0, roles: Number(facets.roles) || 0, companies: Number(facets.companies) || 0 };
}

export type HubJob = {
  id: string;
  listing_id: string;
  title: string;
  department: string | null;
  location_name: string | null;
  workplace_type: "on_site" | "hybrid" | "remote" | null;
  experience_level: string | null;
  salary_range: string | null;
  apply_url: string;
  posted_at: string | null;
  role_category: string | null;
  role_level: string | null;
  is_fresher: boolean;
  company_title: string;
  company_slug: string;
  company_website: string | null;
  company_careers_url: string | null;
  company_type: string | null;
  funding_stage: string | null;
  locality: string | null;
  city: string | null;
  country_code: string | null;
  latitude: number;
  longitude: number;
};

/** One page of roles at the hub's filtered companies. Hiring is implied: only companies with roles have any. */
export async function loadHubJobs(filters: HubFilters, query: HubJobQuery, offset: number, limit: number) {
  const { data, error } = await createSupabasePublicClient({ revalidate: false }).rpc("tech_atlas_hub_jobs", {
    ...rpcFilters(filters),
    p_type: filters.type,
    p_location: query.location,
    p_workplace: query.workplace,
    p_level: query.level,
    p_department: query.department,
    p_search: query.search,
    p_limit: limit,
    p_offset: offset,
  });
  if (error) throw new Error(`tech_atlas_hub_jobs failed: ${error.message}`);
  const result = data as { total: number; jobs: HubJob[] };
  return { total: Number(result.total) || 0, jobs: result.jobs ?? [] };
}
