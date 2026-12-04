import * as fs from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { canonicalBoardUrl, detectBoard, filterRecentJobs, type Board, type ExternalJob } from "../../src/lib/jobs/boards";
import { fetchJobs, parseJobPostingJsonLd } from "../../src/lib/jobs/providers";
import { syncListingJobs, type SyncableCompany } from "../../src/lib/jobs/sync-batch";

function loadEnv(envPath: string) {
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([\w_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (!process.env[m[1]]) process.env[m[1]] = v;
  }
}

loadEnv(".env.local");
loadEnv(".env");

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  { auth: { autoRefreshToken: false, persistSession: false } },
);

type CandidateListing = SyncableCompany & {
  domain_slug?: string;
};

const TYPE_PRIORITY: Record<string, number> = {
  tech_giant_mnc: 0,
  startup: 1,
  product_saas: 2,
  deeptech_hardware: 3,
  it_services_consulting: 4,
};

const SKIP_HOSTS = new Set([
  "linkedin.com",
  "facebook.com",
  "instagram.com",
  "twitter.com",
  "x.com",
  "youtube.com",
  "github.com",
  "github.io",
  "wordpress.com",
  "wixsite.com",
  "blogspot.com",
  "squarespace.com",
  "webflow.io",
  "notion.site",
  "godaddysites.com",
  "linktr.ee",
  "bit.ly",
]);

const BAD_TOKENS = new Set([
  "about", "admin", "agency", "analytics", "app", "apply", "apps", "ashby-embed-demo-org", "assets", "blog",
  "business", "career", "careers", "cloud", "club", "code", "consulting", "contact",
  "corp", "creative", "data", "design", "dev", "digital", "embed", "enterprise",
  "global", "group", "help", "home", "india", "info", "jobs", "lab", "labs", "live",
  "login", "mail", "media", "mobile", "network", "online", "partners", "portal",
  "postings", "pro", "product", "recruiting", "services", "shop", "site", "software",
  "solutions", "stage", "static", "studio", "support", "sys", "system", "systems",
  "tech", "technologies", "technology", "tools", "web", "work", "world",
]);

const IN_LOC_RE =
  /\b(india|bengaluru|bangalore|hyderabad|pune|mumbai|chennai|delhi|noida|gurugram|gurgaon|kolkata|kochi|karnataka|maharashtra|telangana|tamil nadu)\b/i;

const PRIORITY_SLUGS = new Set([
  "chennai", "bangalore", "hyderabad", "mumbai", "delhi", "pune", "kolkata", "kochi",
  "siliconvalley", "new-york", "london", "seattle", "austin", "boston", "toronto", "singapore",
]);

const ANCHOR_RE = /<a\s[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
const URL_ATTR_RE = /(?:href|src|action|data-url)=["']([^"']+)["']/gi;
const EMBED_ATS_RE =
  /https?:\/\/[a-z0-9.-]*(?:greenhouse\.io|lever\.co|ashbyhq\.com|smartrecruiters\.com|workable\.com|recruitee\.com|myworkdayjobs\.com|myworkdaysite\.com|ats\.rippling\.com|pinpointhq\.com|breezy\.hr|applytojob\.com|careers-page\.com|careers\.kula\.ai|zohorecruit\.(?:in|com|eu|com\.au))\/[^\s"'<>\\)]+/gi;
const CAREER_ANCHOR_TEXT_RE = /\b(career|careers|jobs|hiring|join us|work with us|openings|opportunities)\b/i;
const CAREER_HREF_RE = /\/(career|careers|jobs|hiring|join-us|work-with-us|openings|opportunities|recruit)/i;

function argValue(flag: string): string | null {
  const prefix = `--${flag}=`;
  const found = process.argv.find((arg) => arg.startsWith(prefix));
  return found ? found.slice(prefix.length).trim() : null;
}

function hasFlag(flag: string): boolean {
  return process.argv.includes(`--${flag}`);
}

function parseUrlSafe(value: string | null | undefined): URL | null {
  if (!value) return null;
  try {
    return new URL(value.startsWith("http") ? value : `https://${value}`);
  } catch {
    return null;
  }
}

function bareHostFor(url: URL): string {
  return url.hostname.toLowerCase().replace(/^www\./, "");
}

function isSkippedHost(bareHost: string): boolean {
  if (!bareHost || !bareHost.includes(".")) return true;
  for (const skip of SKIP_HOSTS) {
    if (bareHost === skip || bareHost.endsWith(`.${skip}`)) return true;
  }
  return false;
}

function extractDomainStem(bareHost: string): string | null {
  const label = bareHost.split(".")[0]?.toLowerCase() || "";
  if (label.length < 4 || BAD_TOKENS.has(label) || !/^[a-z0-9-]+$/.test(label)) return null;
  return label;
}

function extractUrls(html: string, baseUrl: string): string[] {
  const out = new Set<string>();
  for (const m of html.matchAll(URL_ATTR_RE)) {
    try {
      out.add(new URL(m[1], baseUrl).toString());
    } catch {
      // Ignore malformed attribute URLs.
    }
  }
  for (const m of html.matchAll(EMBED_ATS_RE)) {
    out.add(m[0]);
  }
  return [...out];
}

function extractCareerLinks(html: string, pageUrl: string, bareHost: string): string[] {
  const out = new Set<string>();
  const base = parseUrlSafe(pageUrl);
  if (!base) return [];

  for (const m of html.matchAll(ANCHOR_RE)) {
    const href = m[1]?.trim();
    const text = m[2]?.replace(/<[^>]+>/g, " ").trim() || "";
    if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) continue;
    let resolved: URL;
    try {
      resolved = new URL(href, pageUrl);
    } catch {
      continue;
    }
    if (!["http:", "https:"].includes(resolved.protocol)) continue;
    const linkHost = bareHostFor(resolved);
    const sameCompanyDomain = linkHost === bareHost || linkHost.endsWith(`.${bareHost}`);
    const isDirectAts = Boolean(detectBoard(resolved.toString()));
    const looksCareerPath = CAREER_HREF_RE.test(resolved.pathname) || CAREER_ANCHOR_TEXT_RE.test(text);
    const looksCareerSubdomain =
      sameCompanyDomain && /^(careers|jobs|talent|apply|work)\./i.test(linkHost);

    if (isDirectAts || (sameCompanyDomain && (looksCareerPath || looksCareerSubdomain))) {
      out.add(resolved.toString());
    }
  }
  return [...out];
}

async function fetchHtml(url: string, timeoutMs = 4000): Promise<{ ok: boolean; url: string; html: string }> {
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return { ok: false, url, html: "" };
    const ctype = (res.headers.get("content-type") || "").toLowerCase();
    if (ctype && !ctype.includes("text/html") && !ctype.includes("application/xhtml")) {
      return { ok: false, url, html: "" };
    }
    const html = await res.text();
    return { ok: true, url: res.url || url, html };
  } catch {
    return { ok: false, url, html: "" };
  }
}

async function verifyBoardJobs(
  board: Board,
  company: { country_code?: string | null; title: string; bareHost: string },
  strictStemMatch: boolean,
  boardCache: Map<string, Promise<ExternalJob[]>>,
): Promise<ExternalJob[] | null> {
  if (BAD_TOKENS.has(board.token.toLowerCase())) return null;
  const key = `${board.provider}:${board.token.toLowerCase()}`;
  let req = boardCache.get(key);
  if (!req) {
    req = fetchJobs(board, { signal: AbortSignal.timeout(3500) }).catch(() => []);
    boardCache.set(key, req);
  }

  const allJobs = await req;
  if (allJobs.length === 0) return null;

  const recentJobs = filterRecentJobs(allJobs);

  if (strictStemMatch) {
    // Stem-probed matches (without an explicit link from the company's own site) require exact normalized
    // company-name alignment or apply URL host match so "elastic.run" never attaches "elastic".
    const stripLegal = (value: string) =>
      value
        .toLowerCase()
        .replace(/\b(inc|llc|ltd|limited|pvt|private|corp|corporation|co|technologies|technology|tech|software|solutions|labs|india|uk|us|global|group)\b/g, "")
        .replace(/[^a-z0-9]/g, "");
    const normalizedTitle = stripLegal(company.title);
    const fullTitle = company.title.toLowerCase().replace(/[^a-z0-9]/g, "");
    const stem = board.token.toLowerCase().replace(/[^a-z0-9]/g, "");
    const hostMatch = allJobs.some((j) => (j.applyUrl || "").toLowerCase().includes(company.bareHost));
    const exactTitleMatch =
      stem.length >= 5 && (normalizedTitle === stem || fullTitle === stem);
    if (!hostMatch && !exactTitleMatch) return null;

    if (company.country_code === "IN") {
      const hasIndiaRole = allJobs.some((j) => IN_LOC_RE.test(j.locationName || ""));
      if (!hasIndiaRole) return null;
    }
  }

  return recentJobs.length > 0 ? recentJobs : allJobs;
}

async function probeStemBoards(
  stem: string,
  company: { country_code?: string | null; title: string; bareHost: string },
  boardCache: Map<string, Promise<ExternalJob[]>>,
): Promise<{ careersUrl: string; source: string; jobs: ExternalJob[] } | null> {
  // Keep fixed-host ATS APIs fast globally, plus Zoho Recruit for India where adoption is high.
  const candidates: Board[] = [
    { provider: "greenhouse", token: stem },
    { provider: "ashby", token: stem },
    { provider: "lever", token: stem },
    { provider: "workable", token: stem },
    { provider: "smartrecruiters", token: stem },
    { provider: "rippling", token: stem },
    ...(company.country_code === "IN"
      ? [
          { provider: "zohorecruit" as const, token: `${stem}.zohorecruit.in/jobs/Careers` },
          { provider: "zohorecruit" as const, token: `${stem}.zohorecruit.com/jobs/Careers` },
        ]
      : []),
  ];

  const results = await Promise.all(
    candidates.map(async (board) => {
      const jobs = await verifyBoardJobs(board, company, true, boardCache);
      return jobs ? { board, jobs } : null;
    }),
  );
  const hit = results.find(Boolean);
  if (!hit) return null;
  return { careersUrl: canonicalBoardUrl(hit.board), source: `stem(${hit.board.provider})`, jobs: hit.jobs };
}

async function crawlCompanyWebsite(
  company: { title: string; website: string; country_code?: string | null },
  boardCache: Map<string, Promise<ExternalJob[]>>,
): Promise<{ careersUrl: string; source: string; jobs?: ExternalJob[] } | null> {
  const parsed = parseUrlSafe(company.website);
  if (!parsed) return null;
  const bareHost = bareHostFor(parsed);
  if (isSkippedHost(bareHost)) return null;

  const triedBoards = new Set<string>();
  const inspectPages = async (pages: Array<{ ok: boolean; url: string; html: string }>) => {
    for (const page of pages) {
      if (!page.ok || !page.html) continue;
      for (const link of extractUrls(page.html, page.url)) {
        const board = detectBoard(link);
        if (!board) continue;
        const key = `${board.provider}:${board.token.toLowerCase()}`;
        if (triedBoards.has(key)) continue;
        triedBoards.add(key);

        if (board.provider === "workday") {
          return { careersUrl: canonicalBoardUrl(board), source: "html(workday)" };
        }
        const jobs = await verifyBoardJobs(board, { ...company, bareHost }, false, boardCache);
        if (jobs) {
          return { careersUrl: canonicalBoardUrl(board), source: `html(${board.provider})`, jobs };
        }
      }
      if (page.html.includes("/recruit/")) {
        try {
          const origin = new URL(page.url).origin;
          const zohoUrl = `${origin}/jobs/Careers`;
          const apiRes = await fetch(`${origin}/recruit/v2/public/Job_Openings?pagename=Careers`, {
            headers: { Accept: "application/json" },
            signal: AbortSignal.timeout(2500),
          });
          if (apiRes.ok) {
            const payload = (await apiRes.json()) as { data?: unknown[] };
            if (Array.isArray(payload.data) && payload.data.length > 0) {
              return { careersUrl: zohoUrl, source: "html(zoho-custom)" };
            }
          }
        } catch {
          // Not a custom Zoho Recruit portal.
        }
      }
      const jsonLdJobs = filterRecentJobs(parseJobPostingJsonLd(page.html, page.url));
      if (jsonLdJobs.length > 0) {
        return { careersUrl: page.url, source: `jsonld(${jsonLdJobs.length})`, jobs: jsonLdJobs };
      }
    }
    return null;
  };

  // Origin-first: check homepage before probing /careers or linked portals so dead domains fail once cleanly.
  const home = await fetchHtml(parsed.toString(), 4500);
  if (!home.ok) return null;

  // Only accept ATS links on the homepage if the token/board matches the company, or defer to the dedicated career page
  // so sponsor/footer links (e.g. "Powered by Netlify" or blog mentions of Anthropic) never attach the wrong company.
  const homeVisited = new Set<string>([home.url, parsed.toString()]);
  const homeLinks = extractCareerLinks(home.html, home.url, bareHost);
  const directHomeBoards = extractUrls(home.html, home.url)
    .map((u) => detectBoard(u))
    .filter((b): b is Board => Boolean(b));
  for (const board of directHomeBoards) {
    if (BAD_TOKENS.has(board.token.toLowerCase())) continue;
    const stem = board.token.toLowerCase().replace(/[^a-z0-9]/g, "");
    const cleanTitle = company.title.toLowerCase().replace(/[^a-z0-9]/g, "");
    const stemFirst = extractDomainStem(bareHost) || "";
    if (
      (stemFirst && stem.includes(stemFirst)) ||
      (cleanTitle.length >= 4 && (stem.includes(cleanTitle.slice(0, 6)) || cleanTitle.includes(stem)))
    ) {
      if (board.provider === "workday") return { careersUrl: canonicalBoardUrl(board), source: "html(workday)" };
      const jobs = await verifyBoardJobs(board, { ...company, bareHost }, false, boardCache);
      if (jobs) return { careersUrl: canonicalBoardUrl(board), source: `html(${board.provider})`, jobs };
    }
  }
  const homeJsonLd = filterRecentJobs(parseJobPostingJsonLd(home.html, home.url));
  if (homeJsonLd.length > 0) {
    return { careersUrl: home.url, source: `jsonld(${homeJsonLd.length})`, jobs: homeJsonLd };
  }

  const visited = homeVisited;
  const nextLinks: string[] = [];
  for (const link of homeLinks) {
    if (!visited.has(link)) {
      visited.add(link);
      nextLinks.push(link);
      if (nextLinks.length >= 3) break;
    }
  }
  for (const fallback of [`${parsed.origin}/careers`, `${parsed.origin}/jobs`]) {
    if (!visited.has(fallback) && nextLinks.length < 4) {
      visited.add(fallback);
      nextLinks.push(fallback);
    }
  }

  if (nextLinks.length > 0) {
    const hopPages = await Promise.all(nextLinks.map((url) => fetchHtml(url, 4500)));
    const hopHit = await inspectPages(hopPages);
    if (hopHit) return hopHit;

    // One more follow if /careers linked directly to an external portal (e.g. careers.company.com or Zoho/Workday)
    const secondHop: string[] = [];
    for (const p of hopPages) {
      if (!p.ok || !p.html) continue;
      for (const link of extractCareerLinks(p.html, p.url, bareHost)) {
        if (!visited.has(link)) {
          visited.add(link);
          secondHop.push(link);
          if (secondHop.length >= 2) break;
        }
      }
      if (secondHop.length >= 2) break;
    }
    if (secondHop.length > 0) {
      const secondPages = await Promise.all(secondHop.map((url) => fetchHtml(url, 4500)));
      const secondHit = await inspectPages(secondPages);
      if (secondHit) return secondHit;
    }
  }

  return null;
}

async function loadCandidates(
  domainFilter: string[] | null,
  countryFilter: string | null,
  excludeCountryFilter: string | null,
  typeFilter: string[] | null,
): Promise<CandidateListing[]> {
  const domainMap = new Map<string, string>();
  const { data: domains } = await supabase.from("domains").select("id, slug");
  for (const d of domains || []) domainMap.set(d.id, d.slug);

  let targetDomainIds: Set<string> | null = null;
  if (domainFilter && domainFilter.length > 0) {
    targetDomainIds = new Set(
      (domains || []).filter((d) => domainFilter.includes(d.slug.toLowerCase())).map((d) => d.id),
    );
  }

  const all: CandidateListing[] = [];
  let lastId: string | null = null;
  while (true) {
    let query = supabase
      .from("listings")
      .select("id, tenant_id, title, city, country_code, careers_url, website, domain_id, created_at, company_type, latitude, longitude")
      .eq("status", "published")
      .not("website", "is", null)
      .order("id")
      .limit(1000);
    if (countryFilter) query = query.eq("country_code", countryFilter);
    if (excludeCountryFilter) query = query.neq("country_code", excludeCountryFilter);
    if (typeFilter && typeFilter.length > 0) query = query.in("company_type", typeFilter);
    if (lastId) query = query.gt("id", lastId);

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;

    for (const row of data) {
      if (targetDomainIds && (!row.domain_id || !targetDomainIds.has(row.domain_id))) continue;
      if (detectBoard(row.careers_url)) continue;
      const curCareers = (row.careers_url || "").trim().replace(/\/+$/, "").toLowerCase();
      const curWeb = (row.website || "").trim().replace(/\/+$/, "").toLowerCase();
      if (curCareers && curCareers !== curWeb) continue;
      const domainSlug = row.domain_id ? domainMap.get(row.domain_id) : undefined;
      all.push({ ...row, domain_slug: domainSlug });
    }
    if (data.length < 1000) break;
    lastId = data[data.length - 1].id;
  }

  // Prioritize high-tech companies and flagship hubs before small agency listings.
  all.sort((a, b) => {
    const aType = TYPE_PRIORITY[a.company_type || ""] ?? 9;
    const bType = TYPE_PRIORITY[b.company_type || ""] ?? 9;
    if (aType !== bType) return aType - bType;
    const aPri = a.domain_slug && PRIORITY_SLUGS.has(a.domain_slug) ? 0 : 1;
    const bPri = b.domain_slug && PRIORITY_SLUGS.has(b.domain_slug) ? 0 : 1;
    if (aPri !== bPri) return aPri - bPri;
    const aIn = a.country_code === "IN" ? 0 : 1;
    const bIn = b.country_code === "IN" ? 0 : 1;
    return aIn - bIn;
  });

  return all;
}

async function main() {
  const domainArg = argValue("domain");
  const countryArg = argValue("country")?.toUpperCase() || null;
  const excludeCountryArg = argValue("exclude-country")?.toUpperCase() || null;
  const typesArg = argValue("types");
  const limitArg = argValue("limit") ? Number(argValue("limit")) : null;
  const probeOnly = hasFlag("probe-only");
  const crawlOnly = hasFlag("crawl-only");
  const skipSync = hasFlag("no-sync");

  const domainFilter = domainArg ? domainArg.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean) : null;
  const typeFilter = typesArg ? typesArg.split(",").map((s) => s.trim()).filter(Boolean) : null;
  const rawCandidates = await loadCandidates(domainFilter, countryArg, excludeCountryArg, typeFilter);
  const candidates = limitArg && Number.isFinite(limitArg) ? rawCandidates.slice(0, limitArg) : rawCandidates;

  console.log("===============================================================");
  console.log(`ATS & CAREER DISCOVERY PIPELINE (${candidates.length} candidates)`);
  console.log("===============================================================\n");

  const boardCache = new Map<string, Promise<ExternalJob[]>>();
  const discovered: Array<{ listing: CandidateListing; careersUrl: string; source: string }> = [];
  const attachedIds = new Set<string>();

  async function recordDiscovery(listing: CandidateListing, hit: { careersUrl: string; source: string }) {
    attachedIds.add(listing.id);
    discovered.push({ listing, careersUrl: hit.careersUrl, source: hit.source });
    await supabase.from("listings").update({ careers_url: hit.careersUrl }).eq("id", listing.id);
    if (!skipSync) {
      await syncListingJobs(
        supabase,
        { ...listing, careers_url: hit.careersUrl },
        {
          includeCareerPage: !detectBoard(hit.careersUrl),
          loadBoardJobs: async (board) => {
            const key = `${board.provider}:${board.token.toLowerCase()}`;
            return boardCache.get(key) ?? fetchJobs(board);
          },
        },
      );
    }
  }

  // Phase A: Direct ATS JSON stem probing
  if (!crawlOnly) {
    const stemQueue = candidates.filter((c) => {
      const parsed = parseUrlSafe(c.website);
      if (!parsed) return false;
      const bareHost = bareHostFor(parsed);
      return !isSkippedHost(bareHost) && Boolean(extractDomainStem(bareHost));
    });
    console.log(`Phase A: Probing ${stemQueue.length} company domain stems across fast ATS APIs...`);
    let idx = 0;
    let found = 0;
    const WORKERS = 50;
    await Promise.all(
      Array.from({ length: WORKERS }, async () => {
        while (idx < stemQueue.length) {
          const item = stemQueue[idx++];
          const parsed = parseUrlSafe(item.website)!;
          const bareHost = bareHostFor(parsed);
          const stem = extractDomainStem(bareHost)!;
          const hit = await probeStemBoards(stem, { ...item, bareHost }, boardCache);
          if (hit) {
            found++;
            await recordDiscovery(item, hit);
            console.log(`  [A #${found}] ${item.title} (${item.domain_slug}) -> ${hit.careersUrl} [${hit.source}]`);
          }
          if (idx % 1000 === 0) {
            console.log(`  [A] ${idx}/${stemQueue.length} probed (${found} matched)...`);
          }
        }
      }),
    );
    console.log(`Phase A finished: ${found} new boards attached & synced.\n`);
  }

  // Phase B: Multi-hop HTML + Script + Schema.org JobPosting JSON-LD crawl
  if (!probeOnly) {
    const htmlQueue = candidates.filter((c) => !attachedIds.has(c.id));
    console.log(`Phase B: Crawling ${htmlQueue.length} company websites & career pages...`);
    let idx = 0;
    let found = 0;
    const WORKERS = 30;
    await Promise.all(
      Array.from({ length: WORKERS }, async () => {
        while (idx < htmlQueue.length) {
          const item = htmlQueue[idx++];
          if (!item.website) continue;
          const hit = await crawlCompanyWebsite(
            { title: item.title, website: item.website, country_code: item.country_code },
            boardCache,
          );
          if (hit) {
            found++;
            await recordDiscovery(item, hit);
            console.log(`  [B #${found}] ${item.title} (${item.domain_slug}) -> ${hit.careersUrl} [${hit.source}]`);
          }
          if (idx % 250 === 0) {
            console.log(`  [B] ${idx}/${htmlQueue.length} crawled (${found} matched)...`);
          }
        }
      }),
    );
    console.log(`Phase B finished: ${found} new boards/career pages attached & synced.\n`);
  }

  console.log(`Done! Total newly linked & synced companies: ${discovered.length}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
