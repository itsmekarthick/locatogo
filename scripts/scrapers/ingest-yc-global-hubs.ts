import * as fs from "node:fs";
import { createRequire } from "node:module";
import { detectBoard, type Board } from "../../src/lib/jobs/boards";
import { fetchJobs } from "../../src/lib/jobs/providers";

const require = createRequire("d:\\Projects\\Locatogo\\package.json");
const { createClient } = require("@supabase/supabase-js");

function loadEnv(envPath: string) {
  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/^\s*([\w_]+)\s*=\s*(.*)\s*$/);
    if (m) {
      let v = m[2].trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
      if (!process.env[m[1]]) process.env[m[1]] = v;
    }
  }
}
loadEnv("d:\\Projects\\Locatogo\\.env");

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

const TENANT_ID = "c6973fb4-d3aa-45cd-92b2-7cac60881a56";
const TECH_CATEGORY_ID = "e6fabade-abee-4a9c-966c-a3b2ad983910";

const SPARSE_HUBS = [
  { slug: "london", city: "London", state: "Greater London", country: "GB", postal: "EC2A 4NE", lat: 51.5074, lng: -0.1278, re: /\blondon\b/i },
  { slug: "toronto", city: "Toronto", state: "ON", country: "CA", postal: "M5V 2T6", lat: 43.6532, lng: -79.3832, re: /\btoronto\b/i },
  { slug: "berlin", city: "Berlin", state: "Berlin", country: "DE", postal: "10115", lat: 52.5200, lng: 13.4050, re: /\bberlin\b/i },
  { slug: "paris", city: "Paris", state: "Île-de-France", country: "FR", postal: "75002", lat: 48.8566, lng: 2.3522, re: /\bparis\b/i },
  { slug: "amsterdam", city: "Amsterdam", state: "North Holland", country: "NL", postal: "1012 JS", lat: 52.3676, lng: 4.9041, re: /\bamsterdam\b/i },
  { slug: "singapore", city: "Singapore", state: "Singapore", country: "SG", postal: "018989", lat: 1.3521, lng: 103.8198, re: /\bsingapore\b/i },
  { slug: "sydney", city: "Sydney", state: "NSW", country: "AU", postal: "2000", lat: -33.8688, lng: 151.2093, re: /\bsydney\b/i },
  { slug: "tokyo", city: "Tokyo", state: "Tokyo", country: "JP", postal: "100-0001", lat: 35.6762, lng: 139.6503, re: /\btokyo\b/i },
  { slug: "dubai", city: "Dubai", state: "Dubai", country: "AE", postal: "00000", lat: 25.2048, lng: 55.2708, re: /\bdubai\b/i },
  { slug: "dublin", city: "Dublin", state: "Leinster", country: "IE", postal: "D02", lat: 53.3498, lng: -6.2603, re: /\bdublin\b/i },
];

const BAD_TOKENS = new Set(["embed", "jobs", "postings", "static", "assets", "apply", "careers", "my-applications", "www", "web", "app"]);
const LINK_RE = /(?:href|src)=["']([^"']+)["']/gi;

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}

function employeeRange(size?: number | null): string {
  if (!size || size <= 10) return "1-10";
  if (size <= 50) return "11-50";
  if (size <= 200) return "51-200";
  if (size <= 500) return "201-500";
  if (size <= 1000) return "501-1,000";
  return "1,001-5,000";
}

function canonicalBoardUrl(board: Board): string {
  switch (board.provider) {
    case "greenhouse": return `https://boards.greenhouse.io/${board.token}`;
    case "lever": return `https://jobs.lever.co/${board.token}`;
    case "ashby": return `https://jobs.ashbyhq.com/${board.token}`;
    case "smartrecruiters": return `https://careers.smartrecruiters.com/${board.token}`;
    case "workable": return `https://apply.workable.com/${board.token}`;
    case "recruitee": return `https://${board.token}.recruitee.com`;
    case "workday": {
      const idx = board.token.indexOf("/");
      return `https://${board.token.slice(0, idx)}/en-US/${board.token.slice(idx + 1)}`;
    }
  }
}

async function discoverAts(website: string): Promise<string | null> {
  try {
    const u = new URL(website.startsWith("http") ? website : `https://${website}`);
    const bare = u.hostname.toLowerCase().replace(/^www\./, "");
    const pages = [u.origin, `${u.origin}/careers`, `${u.origin}/jobs`, `https://careers.${bare}`];
    const htmls = await Promise.all(
      pages.map((p) =>
        fetch(p, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(3500) })
          .then((r) => (r.ok ? r.text() : ""))
          .catch(() => ""),
      ),
    );
    for (let i = 0; i < htmls.length; i++) {
      const html = htmls[i];
      if (!html) continue;
      for (const m of html.matchAll(LINK_RE)) {
        try {
          const board = detectBoard(new URL(m[1], pages[i]).toString());
          if (!board || BAD_TOKENS.has(board.token.toLowerCase())) continue;
          const jobs = await fetchJobs(board, { signal: AbortSignal.timeout(4000) });
          if (jobs.length > 0) return canonicalBoardUrl(board);
        } catch {}
      }
    }
    const token = bare.split(".")[0];
    if (token && token.length >= 4 && !BAD_TOKENS.has(token)) {
      const guesses: Board[] = [
        { provider: "ashby", token },
        { provider: "greenhouse", token },
        { provider: "lever", token },
        { provider: "workable", token },
        { provider: "recruitee", token },
      ];
      for (const b of guesses) {
        try {
          const jobs = await fetchJobs(b, { signal: AbortSignal.timeout(3500) });
          if (jobs.length > 0) return canonicalBoardUrl(b);
        } catch {}
      }
    }
  } catch {}
  return null;
}

async function main() {
  const { data: domainRows, error: domErr } = await supabase
    .from("domains")
    .select("id, slug")
    .eq("tenant_id", TENANT_ID);
  if (domErr) throw domErr;
  const domainMap = new Map<string, string>((domainRows || []).map((d: any) => [d.slug, d.id]));

  // Load existing listings across these countries to avoid duplicates
  const existingTitles = new Set<string>();
  const existingSlugs = new Set<string>();
  let lastId: string | null = null;
  while (true) {
    let q = supabase.from("listings").select("id, title, slug").eq("tenant_id", TENANT_ID).order("id").limit(1000);
    if (lastId) q = q.gt("id", lastId);
    const { data, error } = await q;
    if (error) throw error;
    if (!data?.length) break;
    for (const r of data) {
      if (r.title) existingTitles.add(r.title.toLowerCase().trim());
      if (r.slug) existingSlugs.add(r.slug.toLowerCase());
    }
    if (data.length < 1000) break;
    lastId = data[data.length - 1].id;
  }

  const ycAll: any[] = await fetch("https://yc-oss.github.io/api/companies/all.json").then((r) => r.json());
  const candidates: Array<{ yc: any; hub: (typeof SPARSE_HUBS)[number] }> = [];
  const seenYcNames = new Set<string>();

  for (const yc of ycAll) {
    if (yc.status !== "Active" || !yc.name || !yc.website) continue;
    const norm = yc.name.toLowerCase().trim();
    if (existingTitles.has(norm) || seenYcNames.has(norm)) continue;
    const locStr = yc.all_locations || yc.location || "";
    const hub = SPARSE_HUBS.find((h) => h.re.test(locStr));
    if (!hub) continue;
    seenYcNames.add(norm);
    candidates.push({ yc, hub });
  }

  console.log(`Found ${candidates.length} new active YC companies across 10 sparse global hubs. Discovering ATS & inserting...`);

  let inserted = 0;
  let atsFound = 0;
  let idx = 0;
  const CONCURRENCY = 20;

  async function worker() {
    while (idx < candidates.length) {
      const i = idx++;
      const { yc, hub } = candidates[i];
      const domainId = domainMap.get(hub.slug);
      if (!domainId) continue;

      const careersUrl = yc.isHiring ? await discoverAts(yc.website) : null;
      if (careersUrl) atsFound++;

      const baseSlug = slugify(yc.name) || `company-${i}`;
      let uniqueSlug = baseSlug;
      if (existingSlugs.has(uniqueSlug)) uniqueSlug = `${baseSlug}-${hub.slug}`;
      if (existingSlugs.has(uniqueSlug)) uniqueSlug = `${baseSlug}-${hub.slug}-${i}`;
      existingSlugs.add(uniqueSlug);

      const angle = (i * 137.5 * Math.PI) / 180;
      const radius = 0.002 + (i % 7) * 0.0012;
      const lat = Number((hub.lat + Math.cos(angle) * radius).toFixed(6));
      const lng = Number((hub.lng + Math.sin(angle) * radius).toFixed(6));

      const desc = (yc.long_description || yc.one_liner || `${yc.name} technology company in ${hub.city}.`).trim();
      const tags = Array.isArray(yc.tags) ? yc.tags.slice(0, 6) : ["Startup", "YC"];

      const { error: insErr } = await supabase.from("listings").insert({
        tenant_id: TENANT_ID,
        domain_id: domainId,
        category_id: TECH_CATEGORY_ID,
        title: yc.name.trim(),
        slug: uniqueSlug,
        short_description: (yc.one_liner || desc).slice(0, 180),
        description: desc,
        address_line_1: `${hub.city}, ${hub.country}`,
        locality: hub.city,
        city: hub.city,
        administrative_area: hub.state,
        country_code: hub.country,
        postal_code: hub.postal,
        latitude: lat,
        longitude: lng,
        website: yc.website,
        careers_url: careersUrl,
        company_type: "startup",
        funding_stage: yc.stage || yc.batch || "YC Backed",
        employee_range: employeeRange(yc.team_size),
        tech_stack: tags,
        founded_year: yc.launched_at ? new Date(yc.launched_at * 1000).getUTCFullYear() : undefined,
        status: "published",
        verification_status: "verified",
        is_featured: Boolean(careersUrl),
      });

      if (!insErr) {
        inserted++;
        if (careersUrl || inserted % 50 === 0) {
          console.log(`✅ [${inserted}] ${yc.name} (${hub.city}, ${hub.country})${careersUrl ? ` -> ${careersUrl}` : ""}`);
        }
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  console.log(`\nDone! Inserted ${inserted} new global hub companies (${atsFound} with verified live ATS boards).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
