import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { companyCoverService } from "@/lib/services/company-cover";
import { createSupabasePublicClient } from "@/lib/supabase/public";

const paramsSchema = z.object({
  id: z.string().uuid(),
});

export async function GET(request: NextRequest) {
  const parsed = paramsSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid company cover request." }, { status: 400 });
  }

  const supabase = createSupabasePublicClient();
  const [{ data: company, error }, { data: coverMedia }] = await Promise.all([
    supabase
      .from("listings")
      .select("id, title, city, latitude, longitude, website")
      .eq("id", parsed.data.id)
      .eq("status", "published")
      .maybeSingle(),
    supabase
      .from("listing_media")
      .select("public_url")
      .eq("listing_id", parsed.data.id)
      .eq("media_type", "cover")
      .order("is_primary", { ascending: false })
      .order("sort_order")
      .limit(1)
      .maybeSingle(),
  ]);

  if (error) {
    return NextResponse.json({ error: "Could not resolve company cover." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
  if (!company) {
    return NextResponse.json({ error: "Company not found." }, { status: 404, headers: { "Cache-Control": "public, max-age=3600" } });
  }

  const result = await companyCoverService.get({
    id: company.id,
    title: company.title,
    city: company.city,
    latitude: company.latitude,
    longitude: company.longitude,
    website: company.website,
    coverUrl: coverMedia?.public_url ?? null,
  });

  if (result.kind === "image") {
    return new NextResponse(new Uint8Array(result.bytes), {
      headers: {
        "Content-Type": result.contentType,
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
        "X-Cover-Source": result.source,
      },
    });
  }

  return NextResponse.json(
    { error: result.kind === "missing" ? "Cover photo not found." : "Cover photo unavailable." },
    {
      status: result.kind === "missing" ? 404 : 503,
      headers: {
        "Cache-Control": result.kind === "missing" ? "public, max-age=3600, s-maxage=3600" : "no-store",
      },
    },
  );
}
