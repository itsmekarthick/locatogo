import { NextResponse } from "next/server";
import { z } from "zod";
import { hubCityTerms } from "@/lib/constants/tech-hubs";
import { containsLiteralRegex } from "@/lib/supabase/postgrest-filter";
import { createSupabasePublicClient } from "@/lib/supabase/public";

const pageParameter = z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(0).max(10_000));
const limitParameter = z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(10_000));
const paramsSchema = z.object({
  page: pageParameter.optional(),
  limit: limitParameter.optional(),
  q: z.string().trim().max(120).refine((value) => !/[\u0000-\u001f\u007f]/.test(value)).optional(),
  hub: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,40}$/).optional(),
  country: z.string().trim().toUpperCase().regex(/^(?:[A-Z]{2}|ALL)$/).optional(),
  stage: z.string().trim().max(60).optional(),
  type: z.string().trim().max(60).optional(),
});

export async function GET(request: Request) {
  const parsed = paramsSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return NextResponse.json({ error: "Invalid company filters." }, { status: 400 });

  const { page = 0, q, hub, country, stage, type } = parsed.data;
  const limit = Math.min(parsed.data.limit ?? 500, 1000);

  try {
    const supabase = createSupabasePublicClient();
    let query = supabase
      .from("listings")
      .select(`
        id,
        title,
        slug,
        short_description,
        address_line_1,
        locality,
        city,
        latitude,
        longitude,
        website,
        careers_url,
        company_type,
        funding_stage,
        employee_range,
        tech_stack,
        founded_year,
        active_jobs_count,
        country_code
      `, { count: "exact" })
      .eq("status", "published")
      .not("company_type", "is", null)
      .not("latitude", "is", null)
      .not("longitude", "is", null);

    if (country && country !== "ALL") query = query.eq("country_code", country);

    if (hub && hub !== "all") {
      const terms = hubCityTerms(hub);
      if (terms.length === 1) query = query.ilike("city", `%${terms[0]}%`);
      else if (terms.length > 1) {
        query = query.or(terms.map((term) => `city.imatch.${containsLiteralRegex(term)}`).join(","));
      }
    }

    if (q) {
      const pattern = containsLiteralRegex(q);
      query = query.or(
        `title.imatch.${pattern},locality.imatch.${pattern},city.imatch.${pattern},short_description.imatch.${pattern}`,
      );
    }
    if (stage && stage !== "all") query = query.eq("funding_stage", stage);
    if (type && type !== "all") query = query.eq("company_type", type);

    const from = page * limit;
    const result = await query
      .order("active_jobs_count", { ascending: false, nullsFirst: false })
      .order("id", { ascending: true })
      .range(from, from + limit - 1);

    if (result.error?.code === "PGRST103" && from > 0) {
      const firstPage = await query.range(0, 0);
      if (!firstPage.error && firstPage.count !== null) {
        return NextResponse.json(
          { companies: [], page, limit, total: firstPage.count, hasMore: false },
          { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } },
        );
      }
      console.error("[tech-atlas companies] Could not count public listings.", firstPage.error);
      return NextResponse.json({ error: "Could not load companies." }, { status: 500 });
    }

    if (result.error || result.count === null) {
      console.error("[tech-atlas companies] Could not query public listings.", result.error);
      return NextResponse.json({ error: "Could not load companies." }, { status: 500 });
    }

    const companies = result.data ?? [];
    return NextResponse.json(
      { companies, page, limit, total: result.count, hasMore: from + companies.length < result.count },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } },
    );
  } catch (error) {
    console.error("[tech-atlas companies] Could not query public listings.", error);
    return NextResponse.json({ error: "Could not load companies." }, { status: 500 });
  }
}
