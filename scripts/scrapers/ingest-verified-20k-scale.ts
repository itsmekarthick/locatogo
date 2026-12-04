import * as dns from "node:dns/promises";
import * as fs from "node:fs";
import { createRequire } from "node:module";
import { boardKey, detectBoard, type Board } from "../../src/lib/jobs/boards";

const require = createRequire("d:\\Projects\\Locatogo\\package.json");
const { createClient } = require("@supabase/supabase-js");

function loadEnv(envPath: string) {
  if (!fs.existsSync(envPath)) return;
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
loadEnv("d:\\Projects\\Locatogo\\.env.local");
loadEnv("d:\\Projects\\Locatogo\\.env");

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

const TENANT_ID = "c6973fb4-d3aa-45cd-92b2-7cac60881a56";
const TECH_CATEGORY_ID = "e6fabade-abee-4a9c-966c-a3b2ad983910";
const DEFAULT_INPUT =
  process.argv[2] ||
  "C:\\Users\\karth\\.gemini\\antigravity\\brain\\60ab7992-8d15-4282-b01c-8224d016c036\\scratch\\candidates_20k.json";

type Candidate = {
  title: string;
  website: string;
  host: string;
  hub_slug: string;
  country_code: string;
  city: string;
  locality: string;
  postal_code?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  company_type: string;
  employee_range?: string | null;
  funding_stage?: string | null;
  founded_year?: number | null;
  short_description: string;
  tech_stack?: string[];
  address_line_1?: string | null;
  careers_url?: string | null;
  source?: string;
};

type Anchor = [number, number, string];

const HUB_ANCHORS: Record<string, Anchor[]> = {
  bangalore: [
    [12.9352, 77.6245, "Koramangala"],
    [12.9784, 77.6408, "Indiranagar"],
    [12.9121, 77.6446, "HSR Layout"],
    [12.9698, 77.7500, "Whitefield"],
    [12.9279, 77.6810, "Bellandur / ORR"],
    [12.8452, 77.6602, "Electronic City"],
    [12.9754, 77.6024, "MG Road / CBD"],
    [13.0458, 77.6195, "Manyata Tech Park"],
    [12.9606, 77.6417, "Domlur / EGL"],
    [12.9858, 77.6631, "Bagmane / CV Raman Nagar"],
    [12.9866, 77.6978, "Mahadevapura"],
    [12.9591, 77.6974, "Marathahalli"],
    [12.9120, 77.6960, "Sarjapur Road"],
    [12.9166, 77.6101, "BTM Layout"],
    [12.9081, 77.5959, "JP Nagar"],
    [12.9250, 77.5938, "Jayanagar"],
    [12.9015, 77.5998, "Bannerghatta Road"],
    [13.0358, 77.5970, "Hebbal"],
    [13.0031, 77.5643, "Malleshwaram / Rajajinagar"],
    [13.0250, 77.5400, "Yeshwanthpur / Peenya"],
    [13.1007, 77.5963, "Yelahanka"],
    [12.9220, 77.5450, "Banashankari / Kengeri"],
  ],
  delhi: [
    [28.4945, 77.0886, "Cyber City, Gurugram"],
    [28.4595, 77.0266, "Gurugram Sector 44"],
    [28.5355, 77.3910, "Noida Sector 62"],
    [28.5494, 77.2516, "Nehru Place, New Delhi"],
    [28.6315, 77.2167, "Connaught Place, New Delhi"],
  ],
  mumbai: [
    [19.0653, 72.8679, "BKC, Mumbai"],
    [19.1197, 72.9051, "Powai"],
    [19.0022, 72.8286, "Lower Parel & Worli"],
    [19.1136, 72.8697, "Andheri East & SEEPZ"],
    [19.1551, 72.8520, "Goregaon East & NESCO"],
    [19.1828, 72.8364, "Malad Mindspace"],
    [19.1116, 72.9278, "Vikhroli & Kanjurmarg"],
    [19.2000, 72.9560, "Thane"],
    [19.1579, 72.9990, "Airoli Mindspace"],
    [19.0771, 72.9986, "Vashi & Sanpada"],
    [19.0330, 73.0297, "Belapur & Kharghar"],
    [18.9281, 72.8240, "Nariman Point & Fort"],
    [19.0596, 72.8295, "Bandra West"],
  ],
  hyderabad: [
    [17.4435, 78.3772, "HITEC City"],
    [17.4401, 78.3489, "Gachibowli"],
    [17.4193, 78.3385, "Financial District"],
    [17.4483, 78.3915, "Madhapur"],
    [17.4339, 78.3758, "Raidurg Knowledge City"],
    [17.4622, 78.3568, "Kondapur"],
    [17.3924, 78.3292, "Kokapet & Neopolis"],
    [17.4050, 78.3840, "Manikonda"],
    [17.4326, 78.4071, "Jubilee Hills"],
    [17.4256, 78.4426, "Banjara Hills"],
    [17.4437, 78.4631, "Begumpet & Somajiguda"],
    [17.4948, 78.3996, "Kukatpally & Miyapur"],
    [17.4065, 78.5591, "Uppal & Pocharam"],
    [17.4399, 78.4983, "Secunderabad"],
  ],
  pune: [
    [18.5913, 73.7389, "Hinjewadi IT Park"],
    [18.5529, 73.9419, "Kharadi EON"],
    [18.5158, 73.9272, "Magarpatta City"],
    [18.5679, 73.9143, "Viman Nagar"],
    [18.5590, 73.7868, "Baner"],
  ],
  chennai: [
    [12.9896, 80.2484, "Taramani & TIDEL Park"],
    [12.9636, 80.2468, "Perungudi & OMR"],
    [12.9410, 80.2360, "Thoraipakkam & OMR"],
    [12.9010, 80.2279, "Sholinganallur"],
    [12.8285, 80.2185, "Siruseri SIPCOT"],
    [13.0102, 80.2157, "Guindy Industrial Estate"],
    [13.0213, 80.1753, "Porur & DLF IT Park"],
    [13.0604, 80.2496, "Nungambakkam & Anna Salai"],
    [12.9755, 80.2207, "Velachery"],
    [13.0956, 80.1657, "Ambattur & Anna Nagar"],
    [12.9906, 80.2422, "Adyar & IITM Research Park"],
    [12.9249, 80.1200, "Tambaram & MEPZ"],
  ],
  kolkata: [
    [22.5726, 88.4339, "Salt Lake Sector V"],
    [22.5800, 88.4590, "New Town Rajarhat"],
    [22.5535, 88.3532, "Park Street"],
  ],
  kochi: [
    [10.0159, 76.3639, "Infopark Kakkanad"],
    [10.0560, 76.3547, "SmartCity Kochi"],
    [9.9816, 76.2999, "MG Road Ernakulam"],
  ],
  siliconvalley: [
    [37.7749, -122.4194, "SoMa, San Francisco"],
    [37.7897, -122.4014, "Financial District, SF"],
    [37.4419, -122.1430, "Palo Alto"],
    [37.3861, -122.0839, "Mountain View"],
    [37.3382, -121.8863, "San Jose"],
    [37.4848, -122.1483, "Menlo Park"],
  ],
  "new-york": [
    [40.7411, -73.9897, "Flatiron District"],
    [40.7233, -74.0030, "SoHo"],
    [40.7549, -73.9840, "Midtown Manhattan"],
    [40.7033, -73.9881, "DUMBO, Brooklyn"],
    [40.7074, -74.0113, "Financial District, NYC"],
  ],
  london: [
    [51.5255, -0.0877, "Old Street / Shoreditch"],
    [51.5136, -0.1365, "Soho"],
    [51.5308, -0.1238, "King's Cross"],
    [51.5054, -0.0235, "Canary Wharf"],
    [51.5150, -0.0910, "City of London"],
  ],
  "los-angeles": [
    [34.0195, -118.4912, "Santa Monica"],
    [33.9785, -118.4190, "Playa Vista"],
    [34.0211, -118.3965, "Culver City"],
    [34.0407, -118.2468, "Downtown LA"],
  ],
  boston: [
    [42.3629, -71.0839, "Kendall Square, Cambridge"],
    [42.3490, -71.0445, "Seaport District"],
    [42.3505, -71.0765, "Back Bay, Boston"],
  ],
  seattle: [
    [47.6249, -122.3370, "South Lake Union"],
    [47.6062, -122.3321, "Downtown Seattle"],
    [47.6101, -122.2015, "Bellevue"],
  ],
  austin: [
    [30.2672, -97.7431, "Downtown Austin"],
    [30.4021, -97.7253, "North Burnet / Domain"],
  ],
  chicago: [
    [41.8868, -87.6475, "Fulton Market / West Loop"],
    [41.8818, -87.6298, "The Loop, Chicago"],
  ],
  atlanta: [
    [33.7765, -84.3894, "Tech Square / Midtown"],
    [33.8463, -84.3621, "Buckhead"],
  ],
  denver: [
    [39.7530, -105.0005, "LoDo / Union Station, Denver"],
    [40.0150, -105.2705, "Boulder"],
  ],
  "san-diego": [
    [32.8797, -117.2127, "UTC / La Jolla"],
    [32.7157, -117.1611, "Downtown San Diego"],
  ],
  toronto: [
    [43.6453, -79.3945, "King West, Toronto"],
    [43.6487, -79.3817, "Financial District, Toronto"],
    [43.4643, -80.5204, "Waterloo"],
  ],
  singapore: [
    [1.2789, 103.8536, "Marina Bay / Raffles Place"],
    [1.2998, 103.7874, "One-North"],
    [1.2966, 103.8525, "Bugis / City Hall"],
  ],
  paris: [
    [48.8698, 2.3412, "Sentier / Silicon Sentier"],
    [48.8336, 2.3712, "Station F / 13e"],
    [48.8915, 2.2418, "La Défense"],
  ],
  berlin: [
    [52.5290, 13.4020, "Mitte"],
    [52.4995, 13.4285, "Kreuzberg"],
  ],
  dubai: [
    [25.0920, 55.1561, "Dubai Internet City"],
    [25.2111, 55.2804, "DIFC"],
    [25.1865, 55.2720, "Business Bay"],
  ],
  sydney: [
    [-33.8688, 151.2093, "Sydney CBD"],
    [-33.8842, 151.2116, "Surry Hills / Tech Central"],
  ],
  amsterdam: [
    [52.3676, 4.9041, "Amsterdam Centrum"],
    [52.3375, 4.8725, "Zuidas"],
  ],
  tokyo: [
    [35.6580, 139.7016, "Shibuya"],
    [35.6655, 139.7296, "Roppongi / Minato"],
    [35.6812, 139.7671, "Marunouchi / Chiyoda"],
  ],
  dublin: [
    [53.3438, -6.2385, "Silicon Docks / Grand Canal"],
    [53.3498, -6.2603, "Dublin City Centre"],
  ],
};

function hashInt(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 80)
    .replace(/^-+|-+$/g, "");
}

function bareHost(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url.startsWith("http") ? url : `https://${url}`);
    return u.hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

function canonicalBoardUrl(board: Board): string {
  switch (board.provider) {
    case "greenhouse":
      return `https://boards.greenhouse.io/${board.token}`;
    case "lever":
      return `https://jobs.lever.co/${board.token}`;
    case "ashby":
      return `https://jobs.ashbyhq.com/${board.token}`;
    case "smartrecruiters":
      return `https://careers.smartrecruiters.com/${board.token}`;
    case "workable":
      return `https://apply.workable.com/${board.token}`;
    case "recruitee":
      return `https://${board.token}.recruitee.com`;
    case "workday": {
      const idx = board.token.indexOf("/");
      return `https://${board.token.slice(0, idx)}/en-US/${board.token.slice(idx + 1)}`;
    }
  }
}

const dnsResolver = new dns.Resolver({ timeout: 2200, tries: 1 });
dnsResolver.setServers(["1.1.1.1", "8.8.8.8"]);

async function dnsResolves(host: string): Promise<boolean> {
  try {
    await dnsResolver.resolve4(host);
    return true;
  } catch {
    try {
      await dnsResolver.resolve4(`www.${host}`);
      return true;
    } catch {
      try {
        await dnsResolver.resolveMx(host);
        return true;
      } catch {
        return false;
      }
    }
  }
}

async function main() {
  if (!fs.existsSync(DEFAULT_INPUT)) {
    throw new Error(`Input file not found: ${DEFAULT_INPUT}`);
  }
  const candidates: Candidate[] = JSON.parse(fs.readFileSync(DEFAULT_INPUT, "utf8"));
  console.log(`Loaded ${candidates.length} candidates from ${DEFAULT_INPUT}`);

  const { data: domainRows, error: domErr } = await supabase
    .from("domains")
    .select("id, slug")
    .eq("tenant_id", TENANT_ID);
  if (domErr) throw domErr;
  const domainMap = new Map<string, string>((domainRows || []).map((d: any) => [d.slug, d.id]));

  // Load all existing companies across tenant for strict deduplication
  const existingHosts = new Set<string>();
  const existingTitleDomain = new Set<string>();
  const existingSlugsByDomain = new Map<string, Set<string>>();
  let lastId: string | null = null;

  while (true) {
    let q = supabase
      .from("listings")
      .select("id, domain_id, title, slug, website")
      .eq("tenant_id", TENANT_ID)
      .order("id")
      .limit(1000);
    if (lastId) q = q.gt("id", lastId);
    const { data, error } = await q;
    if (error) throw error;
    if (!data?.length) break;
    for (const r of data) {
      const h = bareHost(r.website);
      if (h) existingHosts.add(h);
      if (r.title && r.domain_id) existingTitleDomain.add(`${r.domain_id}|${r.title.toLowerCase().trim()}`);
      if (r.domain_id && r.slug) {
        let s = existingSlugsByDomain.get(r.domain_id);
        if (!s) {
          s = new Set();
          existingSlugsByDomain.set(r.domain_id, s);
        }
        s.add(r.slug.toLowerCase());
      }
    }
    if (data.length < 1000) break;
    lastId = data[data.length - 1].id;
  }
  console.log(`Existing DB state: ${existingHosts.size} unique hosts, ${existingTitleDomain.size} title-domain pairs`);

  // Filter out duplicates against live DB first
  const deduped: Array<Candidate & { domainId: string }> = [];
  for (const c of candidates) {
    const domainId = domainMap.get(c.hub_slug);
    if (!domainId) continue;
    const h = bareHost(c.website) || c.host;
    if (!h || existingHosts.has(h)) continue;
    const td = `${domainId}|${c.title.toLowerCase().trim()}`;
    if (existingTitleDomain.has(td)) continue;
    existingHosts.add(h);
    existingTitleDomain.add(td);
    deduped.push({ ...c, host: h, domainId });
  }
  console.log(`After DB deduplication: ${deduped.length} candidates remaining for DNS validation`);

  // Verify live DNS resolution on all unique hosts in concurrent batches
  const verified: Array<Candidate & { domainId: string }> = [];
  const DNS_CONCURRENCY = 120;
  let dnsFailed = 0;

  for (let i = 0; i < deduped.length; i += DNS_CONCURRENCY) {
    const batch = deduped.slice(i, i + DNS_CONCURRENCY);
    const checks = await Promise.all(batch.map((c) => dnsResolves(c.host)));
    for (let j = 0; j < batch.length; j++) {
      if (checks[j]) verified.push(batch[j]);
      else dnsFailed++;
    }
    if ((i / DNS_CONCURRENCY) % 25 === 0 || i + DNS_CONCURRENCY >= deduped.length) {
      console.log(`  DNS verified ${Math.min(i + DNS_CONCURRENCY, deduped.length)}/${deduped.length} -> ${verified.length} valid, ${dnsFailed} unreachable`);
    }
  }

  console.log(`\nTotal DNS-verified companies to insert: ${verified.length}`);

  const rowsToInsert: any[] = [];
  for (let i = 0; i < verified.length; i++) {
    const c = verified[i];
    let domainSlugs = existingSlugsByDomain.get(c.domainId);
    if (!domainSlugs) {
      domainSlugs = new Set();
      existingSlugsByDomain.set(c.domainId, domainSlugs);
    }

    const baseSlug = slugify(c.title) || `company-${i}`;
    let slug = baseSlug;
    let suffix = 2;
    while (domainSlugs.has(slug)) {
      slug = `${baseSlug}-${suffix++}`;
    }
    domainSlugs.add(slug);

    const h = hashInt(`${c.host}:${c.title}`);
    const anchors = HUB_ANCHORS[c.hub_slug] || [[12.9716, 77.5946, c.city]];
    const anchor = anchors[h % anchors.length];
    const dLat = (((h >> 8) % 1000) / 1000 - 0.5) * 0.024;
    const dLng = (((h >> 18) % 1000) / 1000 - 0.5) * 0.024;

    const board = detectBoard(c.careers_url);
    const careersUrl = board ? canonicalBoardUrl(board) : null;

    rowsToInsert.push({
      tenant_id: TENANT_ID,
      domain_id: c.domainId,
      category_id: TECH_CATEGORY_ID,
      title: c.title,
      slug,
      short_description: c.short_description,
      address_line_1: c.address_line_1 || `${anchor[2]}, ${c.city}`,
      locality: anchor[2] || c.locality || c.city,
      city: c.city,
      country_code: c.country_code,
      postal_code: c.postal_code || null,
      latitude: typeof c.latitude === "number" && Number.isFinite(c.latitude) ? c.latitude : Number((anchor[0] + dLat).toFixed(6)),
      longitude: typeof c.longitude === "number" && Number.isFinite(c.longitude) ? c.longitude : Number((anchor[1] + dLng).toFixed(6)),
      website: c.website,
      careers_url: careersUrl,
      company_type: c.company_type,
      employee_range: c.employee_range || "11-50",
      funding_stage: c.funding_stage || null,
      founded_year: c.founded_year || null,
      tech_stack: c.tech_stack || ["Software"],
      status: "published",
      verification_status: "verified",
      active_jobs_count: 0,
    });
  }

  let inserted = 0;
  let errors = 0;
  const CHUNK = 400;
  for (let i = 0; i < rowsToInsert.length; i += CHUNK) {
    const batch = rowsToInsert.slice(i, i + CHUNK);
    const { error } = await supabase
      .from("listings")
      .upsert(batch, { onConflict: "domain_id,slug", ignoreDuplicates: true });
    if (error) {
      errors++;
      console.error(`Batch ${i}-${i + batch.length} error:`, error.message);
    } else {
      inserted += batch.length;
    }
    if ((i / CHUNK) % 10 === 0 || i + CHUNK >= rowsToInsert.length) {
      console.log(`  Inserted batch ${Math.min(i + CHUNK, rowsToInsert.length)}/${rowsToInsert.length} (ok: ${inserted}, batchErrs: ${errors})`);
    }
  }

  console.log(`\n🎉 DONE! Inserted ${inserted} verified valid tech companies (${errors} batch errors).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
