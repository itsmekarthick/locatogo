import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { companyLogoService, normalizeLogoDomain } from "@/lib/services/company-logo";
import { getCompanyInitials } from "@/lib/utils/company-brand";

const paramsSchema = z.object({
  domain: z.string().trim().min(1).max(253).optional(),
  title: z.string().trim().max(200).optional(),
  fallback: z.enum(["none"]).optional(),
});

const GRADIENT_PAIRS = [
  ["#0284c7", "#7c3aed"],
  ["#0891b2", "#2563eb"],
  ["#059669", "#0d9488"],
  ["#e11d48", "#db2777"],
  ["#d97706", "#ea580c"],
  ["#7c3aed", "#c026d3"],
  ["#0ea5e9", "#0284c7"],
  ["#334155", "#0f172a"],
];

function fallbackSvg(title: string): string {
  const initials = (getCompanyInitials(title) || "CO").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] ?? character);
  const hash = Array.from(title).reduce((sum, character) => sum + (character.codePointAt(0) ?? 0), 0);
  const [first, second] = GRADIENT_PAIRS[hash % GRADIENT_PAIRS.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <defs><linearGradient id="g"><stop stop-color="${first}"/><stop offset="1" stop-color="${second}"/></linearGradient></defs>
  <rect width="64" height="64" rx="14" fill="url(#g)"/>
  <text x="50%" y="54%" font-family="system-ui,sans-serif" font-weight="700" font-size="22" fill="#fff" text-anchor="middle" dominant-baseline="middle">${initials}</text>
</svg>`;
}

export async function GET(request: NextRequest) {
  const parsed = paramsSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return NextResponse.json({ error: "Invalid logo request." }, { status: 400 });

  const { domain: input, title, fallback } = parsed.data;
  const domain = input ? normalizeLogoDomain(input) : null;
  if (input && !domain) return NextResponse.json({ error: "Invalid logo domain." }, { status: 400 });

  const result = domain ? await companyLogoService.get(domain) : { kind: "missing" as const };
  if (result.kind === "image") {
    return new NextResponse(new Uint8Array(result.bytes), {
      headers: {
        "Content-Type": result.contentType,
        "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
      },
    });
  }

  if (fallback === "none") {
    return NextResponse.json(
      { error: result.kind === "missing" ? "Logo not found." : "Logo provider unavailable." },
      {
        status: result.kind === "missing" ? 404 : 503,
        headers: { "Cache-Control": result.kind === "missing" ? "public, max-age=3600, s-maxage=3600" : "no-store" },
      },
    );
  }

  return new NextResponse(fallbackSvg(title || domain || "Company"), {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": result.kind === "missing" ? "public, max-age=3600, s-maxage=3600" : "no-store",
      "X-Logo-Status": result.kind,
    },
  });
}
