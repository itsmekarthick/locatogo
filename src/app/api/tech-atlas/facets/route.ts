import { NextResponse } from "next/server";
import { loadHubFacets, parseHubFilters } from "@/lib/atlas/hub-engine";

/**
 * Role counts per filter option for a hub's filtered companies. Same as `/api/tech-atlas/hub?view=facets`;
 * the older `workplace` and `category` parameter names are still accepted.
 */
export async function GET(request: Request) {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const filters = parseHubFilters({
    ...params,
    hub: params.hub || "bengaluru",
    work: params.work ?? params.workplace,
    role: params.role ?? params.category,
  });
  if (!filters) return NextResponse.json({ error: "Invalid filters." }, { status: 400, headers: { "Cache-Control": "no-store" } });

  try {
    return NextResponse.json(await loadHubFacets(filters), {
      headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" },
    });
  } catch (error) {
    console.error("Job facets error:", error);
    return NextResponse.json(
      { error: "Could not load filter counts." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
