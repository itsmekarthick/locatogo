import type { HubCompany, HubSort, HubStats, MapFeature } from "@/lib/atlas/hub-model";

/** The explorer filters that scope a hub's companies. Null and empty mean "no filter". */
export type HubFilters = {
  hub: string;
  type: string | null;
  stage: string | null;
  stack: string | null;
  query: string | null;
  levels: string[];
  workModes: string[];
  categories: string[];
  freshers: boolean;
  hiring: boolean;
};

/** Builds filters from explorer state the same way the server parses them, so both sides produce the same URLs. */
export function normalizeHubFilters(input: {
  hub: string;
  type?: string | null;
  stage?: string | null;
  stack?: string | null;
  query?: string | null;
  levels?: readonly string[];
  workModes?: readonly string[];
  categories?: readonly string[];
  freshers?: boolean;
  hiring?: boolean;
}): HubFilters {
  const choice = (value: string | null | undefined) => (value && value.trim() && value.trim() !== "all" ? value.trim() : null);
  const query = choice(input.query);
  return {
    hub: input.hub,
    type: choice(input.type),
    stage: choice(input.stage),
    stack: choice(input.stack),
    query: query && query.length >= 2 ? query.slice(0, 100) : null,
    levels: [...(input.levels ?? [])].sort(),
    workModes: [...(input.workModes ?? [])].sort(),
    categories: [...(input.categories ?? [])].sort(),
    freshers: Boolean(input.freshers),
    hiring: Boolean(input.hiring),
  };
}

export type HubTotals = { companies: number; hiring: number; roles: number };
export type AtlasSummary = {
  hubs: Record<string, HubTotals>;
  countries: Record<string, number>;
  companies: number;
  /** Distinct open roles across hubs; a company listed in several hubs shares one job board. */
  uniqueRoles: number;
};

export const SUMMARY_URL = "/api/tech-atlas/hub?view=summary";

export type HubStatsResponse = HubStats & { version: string };
export type HubPageResponse = { version: string; total: number; items: HubCompany[] };

/** What the server renders for the first paint of a hub; the client seeds its cache with it. */
export type HubInitialData = {
  filters: HubFilters;
  summary: AtlasSummary | null;
  stats: HubStatsResponse;
  list: { sort: HubSort; limit: number; page: HubPageResponse };
  clusters: { version: string; box: ClusterBox; zoom: number; features: MapFeature[] };
};

export type HubJobLocationScope = "hub" | "all";

export type HubJobQuery = {
  location: HubJobLocationScope;
  workplace: string | null;
  level: string | null;
  department: string | null;
  search: string | null;
};

/** Serializes filters in a fixed order so equal filters share browser, CDN and server cache entries. */
export function hubFilterParams(filters: HubFilters): URLSearchParams {
  const params = new URLSearchParams();
  params.set("hub", filters.hub);
  if (filters.type) params.set("type", filters.type);
  if (filters.stage) params.set("stage", filters.stage);
  if (filters.stack) params.set("stack", filters.stack);
  if (filters.query) params.set("q", filters.query);
  if (filters.levels.length) params.set("level", [...filters.levels].sort().join(","));
  if (filters.workModes.length) params.set("work", [...filters.workModes].sort().join(","));
  if (filters.categories.length) params.set("role", [...filters.categories].sort().join(","));
  if (filters.freshers) params.set("freshers", "1");
  if (filters.hiring) params.set("hiring", "1");
  return params;
}

export function hubUrl(view: string, filters: HubFilters, extra: Record<string, string | number | undefined> = {}): string {
  const params = hubFilterParams(filters);
  params.set("view", view);
  for (const [key, value] of Object.entries(extra)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return `/api/tech-atlas/hub?${params.toString()}`;
}

export const HUB_SORTS: readonly HubSort[] = ["jobs", "name", "stage"];

/** Size of a sidebar list page; the server-rendered first page uses it too so the client finds it in its seed. */
export const HUB_LIST_PAGE_SIZE = 50;

export type ClusterBox = [west: number, south: number, east: number, north: number];

/**
 * A box around a point covering a large desktop viewport at this zoom, used by the server to pre-render clusters.
 * Web Mercator: one pixel spans 360 / (256 * 2^zoom) degrees of longitude and that times cos(latitude) of latitude.
 */
export function hubViewportBox(lat: number, lng: number, zoom: number, halfWidthPx = 1400, halfHeightPx = 900): ClusterBox {
  const degreesPerPixel = 360 / (256 * 2 ** zoom);
  const halfLng = halfWidthPx * degreesPerPixel;
  const halfLat = halfHeightPx * degreesPerPixel * Math.cos((lat * Math.PI) / 180);
  return [Math.max(-180, lng - halfLng), Math.max(-85, lat - halfLat), Math.min(180, lng + halfLng), Math.min(85, lat + halfLat)];
}
