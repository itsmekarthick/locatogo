import { NextResponse } from "next/server";
import { z } from "zod";
import {
  loadAtlasSummary,
  loadHubFacets,
  loadHubJobs,
  loadHubView,
  lookupHubCompanies,
  parseHubFilters,
} from "@/lib/atlas/hub-engine";
import { HUB_CORRIDORS } from "@/lib/constants/tech-corridors";

const CACHED = { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600" };
const NO_STORE = { "Cache-Control": "no-store" };

const int = (min: number, max: number, fallback: number) =>
  z.coerce.number().int().min(min).max(max).optional().transform((value) => value ?? fallback);
const coordinate = (limit: number) => z.coerce.number().min(-limit).max(limit);
const optionalText = (max: number) =>
  z.string().trim().max(max).optional().transform((value) => (value && value !== "all" ? value : null));

const viewSchema = z.enum(["summary", "stats", "list", "clusters", "leaves", "lookup", "ring", "jobs", "facets"]);
/** The dataset version the caller's earlier answers came from. */
const versionSchema = z.string().regex(/^[a-z0-9-]{1,40}$/).optional();
const listSchema = z.object({ sort: z.enum(["jobs", "name", "stage"]).optional().default("jobs"), offset: int(0, 100_000, 0), limit: int(1, 100, 50) });
const clustersSchema = z.object({
  west: coordinate(360),
  south: coordinate(90),
  east: coordinate(360),
  north: coordinate(90),
  zoom: z.coerce.number().int().min(0).max(22),
});
const leavesSchema = z.object({ cluster: z.coerce.number().int().min(0), offset: int(0, 100_000, 0), limit: int(1, 50, 10) });
const lookupSchema = z.object({ ids: z.string().max(50 * 37).transform((value) => value.split(",")).pipe(z.array(z.string().uuid()).min(1).max(50)) });
const ringSchema = z.object({ lat: coordinate(90), lng: coordinate(180), km: z.coerce.number().positive().max(100) });
const jobsSchema = z.object({
  location: z.enum(["hub", "all"]).optional().default("hub"),
  workplace: z.enum(["on_site", "hybrid", "remote", "all"]).optional().transform((value) => (value && value !== "all" ? value : null)),
  level: optionalText(40),
  department: optionalText(80),
  search: optionalText(100),
  offset: int(0, 100_000, 0),
  limit: int(1, 50, 12),
});

function invalid(message: string) {
  return NextResponse.json({ error: message }, { status: 400, headers: NO_STORE });
}

/**
 * Read-only projections of one hub's companies: totals, sorted pages, map clusters, cluster members, records by id,
 * commute ring counts, role pages and role filter counts. Every projection of a filter set comes from the same dataset.
 */
export async function GET(request: Request) {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const view = viewSchema.safeParse(params.view);
  if (!view.success) return invalid("Unknown view.");

  try {
    if (view.data === "summary") {
      return NextResponse.json(await loadAtlasSummary(), { headers: CACHED });
    }

    const filters = parseHubFilters(params);
    if (!filters) return invalid("Invalid filters.");
    const expected = versionSchema.safeParse(params.v);
    if (!expected.success) return invalid("Invalid version.");
    const version = expected.data;

    switch (view.data) {
      case "stats": {
        const { dataset, view: hubView } = await loadHubView(filters, version);
        return NextResponse.json({ version: dataset.version, ...hubView.stats(HUB_CORRIDORS[filters.hub] ?? []) }, { headers: CACHED });
      }
      case "list": {
        const query = listSchema.safeParse(params);
        if (!query.success) return invalid("Invalid page.");
        const { dataset, view: hubView } = await loadHubView(filters, version);
        return NextResponse.json({ version: dataset.version, ...hubView.page(query.data.sort, query.data.offset, query.data.limit) }, { headers: CACHED });
      }
      case "clusters": {
        const query = clustersSchema.safeParse(params);
        if (!query.success) return invalid("Invalid map area.");
        const { west, south, east, north, zoom } = query.data;
        const { dataset, view: hubView } = await loadHubView(filters, version);
        return NextResponse.json({ version: dataset.version, features: hubView.clusters([west, south, east, north], zoom) }, { headers: CACHED });
      }
      case "leaves": {
        const query = leavesSchema.safeParse(params);
        if (!query.success) return invalid("Invalid cluster.");
        const { dataset, view: hubView } = await loadHubView(filters, version);
        // Cluster ids are only meaningful within the dataset that produced them.
        if (version && dataset.version !== version) {
          return NextResponse.json({ error: "The hub data changed.", version: dataset.version }, { status: 409, headers: NO_STORE });
        }
        return NextResponse.json({ version: dataset.version, ...hubView.leaves(query.data.cluster, query.data.offset, query.data.limit) }, { headers: CACHED });
      }
      case "lookup": {
        const query = lookupSchema.safeParse(params);
        if (!query.success) return invalid("Invalid company ids.");
        return NextResponse.json({ items: await lookupHubCompanies(filters.hub, query.data.ids) }, { headers: CACHED });
      }
      case "ring": {
        const query = ringSchema.safeParse(params);
        if (!query.success) return invalid("Invalid commute ring.");
        const { dataset, view: hubView } = await loadHubView(filters, version);
        return NextResponse.json({ version: dataset.version, count: hubView.ringCount(query.data, query.data.km) }, { headers: CACHED });
      }
      case "jobs": {
        const query = jobsSchema.safeParse(params);
        if (!query.success) return invalid("Invalid role filters.");
        const { offset, limit, ...jobQuery } = query.data;
        return NextResponse.json(await loadHubJobs(filters, jobQuery, offset, limit), { headers: CACHED });
      }
      case "facets": {
        return NextResponse.json(await loadHubFacets(filters), { headers: CACHED });
      }
    }
  } catch (error) {
    console.error(`Tech Atlas hub ${view.data} failed:`, error);
    return NextResponse.json({ error: "Could not load this hub." }, { status: 502, headers: NO_STORE });
  }
}
