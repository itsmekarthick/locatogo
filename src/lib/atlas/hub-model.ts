import Supercluster from "supercluster";

// Pure model of one hub's companies: decoding, filtering, sorting, stats and clustering. It has no app imports so the
// server engine, the map and node:test share one implementation.

export type ClusterStats = { hiringCount: number };

export function createMapClusterIndex<T extends {
  latitude: number;
  longitude: number;
  is_featured?: boolean;
}>(points: readonly T[]): Supercluster<T, ClusterStats> {
  const index = new Supercluster<T, ClusterStats>({
    radius: 80,
    maxZoom: 22,
    minPoints: 2,
    map: (point) => ({ hiringCount: point.is_featured ? 1 : 0 }),
    reduce: (result, point) => { result.hiringCount += point.hiringCount; },
  });

  const features: Array<Supercluster.PointFeature<T>> = points
    .filter((point) =>
      Number.isFinite(point.latitude) &&
      Number.isFinite(point.longitude) &&
      point.latitude >= -90 &&
      point.latitude <= 90 &&
      point.longitude >= -180 &&
      point.longitude <= 180,
    )
    .map((point) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [point.longitude, point.latitude] },
      properties: point,
    }));

  return index.load(features);
}

export type HubCompany = {
  id: string;
  latitude: number;
  longitude: number;
  title: string;
  slug: string;
  website: string | null;
  company_type: string | null;
  funding_stage: string | null;
  active_jobs_count: number;
  locality: string | null;
  city: string | null;
  employee_range: string | null;
  short_description: string | null;
  tech_stack: string[];
  address_line_1: string;
  careers_url: string | null;
  founded_year: number | null;
  country_code: string | null;
};

/** Row layout of public.tech_atlas_hub_companies. */
export type HubCompanyRow = [
  string, number, number, string, string | null, string | null, string | null, string | null, number,
  string | null, string | null, string | null, string | null, string[] | null, string | null, string | null,
  number | null, string | null,
];

export function decodeHubCompanies(rows: readonly HubCompanyRow[]): HubCompany[] {
  return rows.map((row) => ({
    id: row[0],
    latitude: Number(row[1]),
    longitude: Number(row[2]),
    title: row[3],
    slug: row[4] ?? row[0],
    website: row[5],
    company_type: row[6],
    funding_stage: row[7],
    active_jobs_count: Number(row[8]) || 0,
    locality: row[9],
    city: row[10],
    employee_range: row[11],
    short_description: row[12],
    tech_stack: row[13] ?? [],
    address_line_1: row[14] ?? "",
    careers_url: row[15],
    founded_year: row[16],
    country_code: row[17],
  }));
}

export type HubSort = "jobs" | "name" | "stage";

export type HubCorridor = { id: string; lat: number; lng: number; radiusKm: number; keywords: string[] };

export type MapPin = {
  id: string;
  latitude: number;
  longitude: number;
  title: string;
  slug: string;
  website: string | null;
  locality: string | null;
  city: string | null;
  short_description: string | null;
  category_name: string;
  is_featured: boolean;
  verification_status: "verified";
};

export type MapFeature =
  | { kind: "cluster"; id: number; latitude: number; longitude: number; count: number; hiring: number; expansionZoom: number }
  | { kind: "point"; pin: MapPin };

export type HubStats = {
  companies: number;
  hiring: number;
  roles: number;
  sectors: Record<string, number>;
  bounds: [number, number, number, number] | null;
  corridors: Record<string, { companies: number; roles: number }>;
};

const STAGE_WEIGHT: Record<string, number> = {
  GCC: 10,
  Unicorn: 9,
  Public: 8,
  "Series C+": 7,
  "Series B": 6,
  "Series A": 5,
  Seed: 4,
  Bootstrapped: 3,
};

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });
const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const byName = (a: HubCompany, b: HubCompany) => collator.compare(a.title, b.title) || byId(a, b);

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const VERSION_FIELDS = [
  "id", "latitude", "longitude", "title", "slug", "website", "company_type", "funding_stage", "active_jobs_count",
  "locality", "city", "employee_range", "short_description", "tech_stack", "address_line_1", "careers_url",
  "founded_year", "country_code",
] as const satisfies readonly (keyof HubCompany)[];
// Compile-time guard: adding a field to HubCompany without versioning it fails the type check.
const versionCoversEveryField: Exclude<keyof HubCompany, (typeof VERSION_FIELDS)[number]> extends never ? true : never = true;
void versionCoversEveryField;

/**
 * Fingerprint of everything a hub answer can be projected from (every field of every company, in id order), so any
 * change that could alter a count, sort, filter, cluster or card changes the version. Two independent 32-bit FNV-1a
 * lanes give a 64-bit hash; it must stay synchronous and dependency-free because the model also runs in node:test.
 */
export function datasetVersion(companies: readonly HubCompany[]): string {
  let a = 0x811c9dc5;
  let b = 0x01000193 ^ 0x9e3779b9;
  const mix = (text: string) => {
    for (let i = 0; i < text.length; i += 1) {
      const code = text.charCodeAt(i);
      a = Math.imul(a ^ code, 0x01000193);
      b = Math.imul(b ^ code, 0x5bd1e995);
    }
  };
  for (const company of companies) {
    mix(JSON.stringify(VERSION_FIELDS.map((field) => company[field])));
  }
  return `${companies.length.toString(36)}-${(a >>> 0).toString(36)}${(b >>> 0).toString(36).padStart(7, "0")}`;
}

export function toMapPin(company: HubCompany): MapPin {
  return {
    id: company.id,
    latitude: company.latitude,
    longitude: company.longitude,
    title: company.title,
    slug: company.slug,
    website: company.website,
    locality: company.locality,
    city: company.city,
    short_description: company.short_description,
    category_name: company.company_type ? company.company_type.replace(/_/g, " ").toUpperCase() : "TECH COMPANY",
    is_featured: company.active_jobs_count > 0,
    verification_status: "verified",
  };
}

/** The companies of a hub after the type and hiring filters, with everything the explorer derives from them. */
export class HubView {
  readonly companies: readonly HubCompany[];
  private readonly sectors: Record<string, number>;
  private sortedCache = new Map<HubSort, HubCompany[]>();
  private index: Supercluster<HubCompany & { is_featured: boolean }, ClusterStats> | null = null;

  constructor(companies: readonly HubCompany[], sectors: Record<string, number>) {
    this.companies = companies;
    this.sectors = sectors;
  }

  stats(corridors: readonly HubCorridor[] = []): HubStats {
    let hiring = 0;
    let roles = 0;
    let minLng = Infinity, minLat = Infinity, maxLng = -Infinity, maxLat = -Infinity;
    for (const company of this.companies) {
      roles += company.active_jobs_count;
      if (company.active_jobs_count > 0) hiring += 1;
      minLng = Math.min(minLng, company.longitude);
      maxLng = Math.max(maxLng, company.longitude);
      minLat = Math.min(minLat, company.latitude);
      maxLat = Math.max(maxLat, company.latitude);
    }
    const corridorStats: HubStats["corridors"] = {};
    for (const corridor of corridors) {
      let companies = 0;
      let corridorRoles = 0;
      for (const company of this.companies) {
        const locality = (company.locality ?? "").toLowerCase();
        if (
          haversineKm(corridor.lat, corridor.lng, company.latitude, company.longitude) <= corridor.radiusKm * 1.2 ||
          corridor.keywords.some((keyword) => locality.includes(keyword))
        ) {
          companies += 1;
          corridorRoles += company.active_jobs_count;
        }
      }
      corridorStats[corridor.id] = { companies, roles: corridorRoles };
    }
    return {
      companies: this.companies.length,
      hiring,
      roles,
      sectors: this.sectors,
      bounds: this.companies.length ? [minLng, minLat, maxLng, maxLat] : null,
      corridors: corridorStats,
    };
  }

  sorted(sort: HubSort): HubCompany[] {
    const cached = this.sortedCache.get(sort);
    if (cached) return cached;
    const list = [...this.companies].sort(
      sort === "jobs"
        ? (a, b) => b.active_jobs_count - a.active_jobs_count || byName(a, b)
        : sort === "stage"
          ? (a, b) => (STAGE_WEIGHT[b.funding_stage ?? ""] ?? 0) - (STAGE_WEIGHT[a.funding_stage ?? ""] ?? 0) || byName(a, b)
          : byName,
    );
    this.sortedCache.set(sort, list);
    return list;
  }

  page(sort: HubSort, offset: number, limit: number) {
    return { total: this.companies.length, items: this.sorted(sort).slice(offset, offset + limit) };
  }

  private clusterIndex() {
    this.index ??= createMapClusterIndex(this.companies.map((company) => ({ ...company, is_featured: company.active_jobs_count > 0 })));
    return this.index;
  }

  /** Clusters and single companies whose position falls in the box, exactly as the map draws them at this zoom. */
  clusters(bbox: [number, number, number, number], zoom: number): MapFeature[] {
    const index = this.clusterIndex();
    return index.getClusters(bbox, Math.max(0, Math.min(22, Math.floor(zoom)))).map((feature): MapFeature => {
      const [longitude, latitude] = feature.geometry.coordinates;
      const properties = feature.properties;
      if ("cluster" in properties && properties.cluster) {
        return {
          kind: "cluster",
          id: properties.cluster_id,
          latitude,
          longitude,
          count: properties.point_count,
          hiring: properties.hiringCount,
          expansionZoom: index.getClusterExpansionZoom(properties.cluster_id),
        };
      }
      return { kind: "point", pin: toMapPin(properties as HubCompany) };
    });
  }

  /** One page of a cluster's companies, sorted by name. Unknown cluster ids return no items. */
  leaves(clusterId: number, offset: number, limit: number) {
    try {
      const leaves = this.clusterIndex().getLeaves(clusterId, Infinity)
        .map((leaf) => leaf.properties as HubCompany)
        .sort(byName);
      return { total: leaves.length, items: leaves.slice(offset, offset + limit).map(toMapPin) };
    } catch {
      return { total: 0, items: [] };
    }
  }

  ringCount(origin: { lat: number; lng: number }, radiusKm: number): number {
    let count = 0;
    for (const company of this.companies) {
      if (haversineKm(origin.lat, origin.lng, company.latitude, company.longitude) <= radiusKm) count += 1;
    }
    return count;
  }
}

/** Every company of a hub under the server-side filters; type and hiring are applied here so sector chips stay faceted. */
export class HubDataset {
  readonly companies: readonly HubCompany[];
  readonly version: string;
  private readonly lookup: Map<string, HubCompany>;
  private views = new Map<string, HubView>();

  constructor(companies: readonly HubCompany[]) {
    this.companies = companies;
    this.version = datasetVersion(companies);
    this.lookup = new Map(companies.map((company) => [company.id, company]));
  }

  get(id: string): HubCompany | undefined {
    return this.lookup.get(id);
  }

  view(type: string | null, hiring: boolean): HubView {
    const key = `${type ?? ""}|${hiring ? 1 : 0}`;
    const cached = this.views.get(key);
    if (cached) return cached;
    const sectors: Record<string, number> = { all: 0 };
    const companies: HubCompany[] = [];
    for (const company of this.companies) {
      if (hiring && company.active_jobs_count === 0) continue;
      const companyType = company.company_type ?? "product_saas";
      sectors.all += 1;
      sectors[companyType] = (sectors[companyType] ?? 0) + 1;
      if (!type || companyType === type) companies.push(company);
    }
    const view = new HubView(companies, sectors);
    if (this.views.size >= 8) this.views.delete(this.views.keys().next().value as string);
    this.views.set(key, view);
    return view;
  }
}
