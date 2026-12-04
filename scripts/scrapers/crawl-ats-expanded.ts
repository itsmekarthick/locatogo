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

const BAD_TOKENS = new Set([
  "embed", "jobs", "postings", "static", "assets", "apply", "careers", "login",
  "signup", "my-applications", "candidate", "help", "technology", "india",
  "global", "tech", "home", "digital", "software", "solutions", "services",
  "cloud", "group", "info", "www", "web", "app", "api", "career", "stage",
  "recruiting", "jobvite", "corp",
]);

const IN_LOC_RE =
  /\b(india|bengaluru|bangalore|hyderabad|pune|mumbai|chennai|delhi|noida|gurugram|gurgaon|kolkata|kochi|karnataka|maharashtra|telangana|tamil nadu)\b/i;

const LINK_RE = /(?:href|src)=["']([^"']+)["']/gi;

async function fetchHtml(url: string): Promise<{ ok: boolean; html: string }> {
  try {
    const r = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; LocaToGoBot/1.0)" },
      signal: AbortSignal.timeout(2500),
    });
    if (!r.ok) return { ok: false, html: "" };
    return { ok: true, html: await r.text() };
  } catch {
    return { ok: false, html: "" };
  }
}

async function verifyBoard(board: Board, countryCode: string | null): Promise<boolean> {
  if (BAD_TOKENS.has(board.token.toLowerCase())) return false;
  if (board.provider === "workday") {
    // Workday URLs embedded directly on company career pages are verified by URL structure; avoid 429 rate limits here.
    return true;
  }
  try {
    const jobs = await fetchJobs(board, {
      country: countryCode || undefined,
      signal: AbortSignal.timeout(3500),
    });
    if (jobs.length === 0) return false;
    if (countryCode === "IN") {
      return jobs.some((j) => IN_LOC_RE.test(j.locationName || ""));
    }
    return true;
  } catch {
    return false;
  }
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

async function extractBoardFromPages(
  pages: Array<{ url: string; html: string }>,
  countryCode: string | null,
  seenBoards: Set<string>,
) {
  for (const page of pages) {
    if (!page.html) continue;
    for (const m of page.html.matchAll(LINK_RE)) {
      let resolved: string;
      try {
        resolved = new URL(m[1], page.url).toString();
      } catch {
        continue;
      }
      const board = detectBoard(resolved);
      if (!board) continue;
      const key = `${board.provider}:${board.token}`;
      if (seenBoards.has(key)) continue;
      seenBoards.add(key);
      if (await verifyBoard(board, countryCode)) {
        return { url: canonicalBoardUrl(board), source: `html(${board.provider})` };
      }
    }
  }
  return null;
}

async function scanCompany(company: { id: string; title: string; website: string; country_code: string | null }) {
  let parsed: URL;
  try {
    parsed = new URL(company.website.startsWith("http") ? company.website : `https://${company.website}`);
  } catch {
    return null;
  }
  const bareHost = parsed.hostname.toLowerCase().replace(/^www\./, "");
  const primaryUrls = [parsed.origin, `${parsed.origin}/careers`, `${parsed.origin}/jobs`];
  const primaryRes = await Promise.all(primaryUrls.map(async (url) => ({ url, ...(await fetchHtml(url)) })));
  const seenBoards = new Set<string>();

  const directHit = await extractBoardFromPages(primaryRes, company.country_code, seenBoards);
  if (directHit) return directHit;

  // Only probe career subdomains if the root/careers domain resolved cleanly
  if (primaryRes.some((r) => r.ok)) {
    const subUrls = [`https://careers.${bareHost}`, `https://jobs.${bareHost}`];
    const subRes = await Promise.all(subUrls.map(async (url) => ({ url, ...(await fetchHtml(url)) })));
    const subHit = await extractBoardFromPages(subRes, company.country_code, seenBoards);
    if (subHit) return subHit;
  }

  // Fallback token check on Greenhouse/Lever/Ashby/Workable/Recruitee using bare hostname
  const main = bareHost.split(".")[0];
  if (main && main.length >= 4 && !BAD_TOKENS.has(main)) {
    const tokenBoards: Board[] =
      company.country_code === "IN"
        ? [
            { provider: "workable", token: main },
            { provider: "recruitee", token: main },
          ]
        : [
            { provider: "greenhouse", token: main },
            { provider: "ashby", token: main },
            { provider: "lever", token: main },
            { provider: "workable", token: main },
            { provider: "recruitee", token: main },
          ];
    const hit = await Promise.all(
      tokenBoards.map(async (board) => ((await verifyBoard(board, company.country_code)) ? board : null)),
    );
    const matched = hit.find(Boolean);
    if (matched) {
      return { url: canonicalBoardUrl(matched), source: `token(${matched.provider}:${main})` };
    }
  }

  return null;
}

async function main() {
  const rows: Array<{ id: string; title: string; country_code: string | null; website: string | null; careers_url: string | null }> = [];
  let lastId: string | null = null;
  while (true) {
    let q = supabase
      .from("listings")
      .select("id, title, country_code, website, careers_url")
      .eq("status", "published")
      .not("website", "is", null)
      .order("id")
      .limit(1000);
    if (lastId) q = q.gt("id", lastId);
    const { data, error } = await q;
    if (error) throw error;
    if (!data || data.length === 0) break;
    rows.push(...data);
    if (data.length < 1000) break;
    lastId = data[data.length - 1].id;
  }

  // Prioritize non-IN and global/US companies first, then IN companies without ATS boards
  const missing = rows.filter((c) => c.website && !detectBoard(c.careers_url));
  const queue = [
    ...missing.filter((c) => c.country_code !== "IN"),
    ...missing.filter((c) => c.country_code === "IN"),
  ];
  console.log(`Loaded ${rows.length} listings; scanning ${queue.length} without recognized ATS boards...`);

  let idx = 0;
  let found = 0;
  let scanned = 0;
  const CONCURRENCY = 45;

  async function worker() {
    while (idx < queue.length) {
      const comp = queue[idx++];
      const hit = await scanCompany({ id: comp.id, title: comp.title, website: comp.website!, country_code: comp.country_code });
      scanned++;
      if (hit) {
        found++;
        await supabase.from("listings").update({ careers_url: hit.url }).eq("id", comp.id);
        console.log(`✅ [${found}] ${comp.title} (${comp.country_code}) -> ${hit.url} [${hit.source}]`);
      }
      if (scanned % 250 === 0) {
        console.log(`⏳ Scanned ${scanned}/${queue.length} (${found} boards found)...`);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  console.log(`\nDone! Attached ${found} new verified ATS boards across ${scanned} scanned websites.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
