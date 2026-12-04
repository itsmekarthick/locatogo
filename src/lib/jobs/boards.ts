import { jobMatchesLocation } from "./location-matcher";

export type JobProvider =
  | "greenhouse"
  | "lever"
  | "ashby"
  | "smartrecruiters"
  | "workable"
  | "recruitee"
  | "workday"
  | "rippling"
  | "pinpoint"
  | "breezy"
  | "zohorecruit"
  | "jazzhr"
  | "manatal"
  | "kula";

export type ExternalJob = {
  providerJobId: string;
  title: string;
  department: string | null;
  locationName: string;
  workplaceType: "on_site" | "hybrid" | "remote";
  applyUrl: string;
  postedAt: string | null;
};

export type Board = { provider: JobProvider; token: string };

const LOCALE_SEGMENT_RE = /^[a-z]{2}(?:-[A-Z]{2})?$/;
const WORKDAY_SKIP_SEGMENTS = new Set(["job", "jobs", "search", "login", "apply", "wday", "cxs"]);
const INDIA_LOCATION_RE =
  /\b(india|bengaluru|bangalore|hyderabad|pune|mumbai|chennai|delhi|noida|gurugram|gurgaon|kolkata|kochi|karnataka|maharashtra|telangana|tamil nadu|remote\s*[-–]?\s*india)\b/i;

export const DEFAULT_MAX_JOB_AGE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Returns true when a job has no known posting date or was posted within `maxAgeDays` days.
 */
export function isJobWithinMaxAge(
  postedAt: string | null | undefined,
  maxAgeDays: number = DEFAULT_MAX_JOB_AGE_DAYS,
  nowMs: number = Date.now(),
): boolean {
  if (!postedAt) return true;
  const parsedMs = Date.parse(postedAt);
  if (!Number.isFinite(parsedMs)) return true;
  return nowMs - parsedMs <= maxAgeDays * DAY_MS;
}

/**
 * Excludes jobs known to have been posted more than `maxAgeDays` days ago.
 */
export function filterRecentJobs(
  rawJobs: readonly ExternalJob[],
  maxAgeDays: number | null = DEFAULT_MAX_JOB_AGE_DAYS,
  nowMs: number = Date.now(),
): ExternalJob[] {
  if (maxAgeDays == null) return [...rawJobs];
  return rawJobs.filter((job) => isJobWithinMaxAge(job.postedAt, maxAgeDays, nowMs));
}

const ZOHO_SKIP_SUBDOMAINS = new Set(["www", "recruit", "accounts", "help", "creator"]);
const PINPOINT_SKIP_SUBDOMAINS = new Set(["www", "app", "api", "cdn", "assets"]);
const BREEZY_SKIP_SUBDOMAINS = new Set(["www", "app", "api", "cdn", "help"]);

export function detectBoard(value: string | null | undefined): Board | null {
  if (!value) return null;
  let url: URL;
  try {
    url = new URL(value.startsWith("http") ? value : `https://${value}`);
  } catch {
    return null;
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const segments = url.pathname.split("/").filter(Boolean);
  const token = segments[0] || null;

  if (
    host === "boards.greenhouse.io" ||
    host === "job-boards.greenhouse.io" ||
    host === "boards.eu.greenhouse.io" ||
    host === "job-boards.eu.greenhouse.io"
  ) {
    if (token === "embed") {
      const embedded = url.searchParams.get("for")?.trim();
      return embedded ? { provider: "greenhouse", token: embedded } : null;
    }
    return token ? { provider: "greenhouse", token } : null;
  }
  if (host === "jobs.lever.co") return token ? { provider: "lever", token } : null;
  if (host === "jobs.eu.lever.co") return token ? { provider: "lever", token: `${host}/${token}` } : null;
  if (host === "jobs.ashbyhq.com") return token ? { provider: "ashby", token } : null;
  if (host === "api.ashbyhq.com" && segments[0] === "posting-api" && segments[1] === "job-board" && segments[2]) {
    return { provider: "ashby", token: segments[2] };
  }
  if (host === "careers.smartrecruiters.com" || host === "jobs.smartrecruiters.com") {
    return token && token.toLowerCase() !== "my-applications" ? { provider: "smartrecruiters", token } : null;
  }
  if (host === "apply.workable.com") {
    return token && !["j", "api", "widget"].includes(token.toLowerCase())
      ? { provider: "workable", token }
      : null;
  }
  if (host.endsWith(".recruitee.com")) {
    const subdomain = host.slice(0, -".recruitee.com".length);
    return subdomain && subdomain !== "www" ? { provider: "recruitee", token: subdomain } : null;
  }
  if (/^[a-z0-9-]+\.wd\d+\.myworkdayjobs\.com$/.test(host)) {
    const idx = segments[0] && LOCALE_SEGMENT_RE.test(segments[0]) ? 1 : 0;
    const site = segments[idx];
    if (site && !WORKDAY_SKIP_SEGMENTS.has(site.toLowerCase())) {
      return { provider: "workday", token: `${host}/${site}` };
    }
    return null;
  }
  if (/^wd\d+\.myworkdaysite\.com$/.test(host) && segments[0] === "recruiting" && segments[1] && segments[2]) {
    return { provider: "workday", token: `${host}/recruiting/${segments[1]}/${segments[2]}` };
  }
  if (host === "ats.rippling.com") {
    const idx = segments[0] && LOCALE_SEGMENT_RE.test(segments[0]) ? 1 : 0;
    const slug = segments[idx];
    return slug && slug !== "api" ? { provider: "rippling", token: slug } : null;
  }
  if (host.endsWith(".pinpointhq.com")) {
    const subdomain = host.slice(0, -".pinpointhq.com".length);
    return subdomain && !PINPOINT_SKIP_SUBDOMAINS.has(subdomain) ? { provider: "pinpoint", token: subdomain } : null;
  }
  if (host.endsWith(".breezy.hr")) {
    const subdomain = host.slice(0, -".breezy.hr".length);
    return subdomain && !BREEZY_SKIP_SUBDOMAINS.has(subdomain) ? { provider: "breezy", token: subdomain } : null;
  }
  if (/^[a-z0-9-]+\.zohorecruit\.(in|com|eu|com\.au)$/.test(host)) {
    const subdomain = host.split(".")[0];
    if (!ZOHO_SKIP_SUBDOMAINS.has(subdomain)) {
      const pagename = segments[0]?.toLowerCase() === "jobs" && segments[1] ? segments[1] : "Careers";
      return { provider: "zohorecruit", token: `${host}/jobs/${pagename}` };
    }
    return null;
  }
  if (host.endsWith(".applytojob.com")) {
    const subdomain = host.slice(0, -".applytojob.com".length);
    return subdomain && subdomain !== "www" && subdomain !== "app" ? { provider: "jazzhr", token: subdomain } : null;
  }
  if (host.endsWith(".careers-page.com")) {
    const subdomain = host.slice(0, -".careers-page.com".length);
    return subdomain && subdomain !== "www" ? { provider: "manatal", token: subdomain } : null;
  }
  if (host === "careers.kula.ai") {
    return token && !["api", "static", "assets"].includes(token.toLowerCase()) ? { provider: "kula", token } : null;
  }
  return null;
}

export function canonicalBoardUrl(board: Board): string {
  switch (board.provider) {
    case "greenhouse":
      return `https://boards.greenhouse.io/${board.token}`;
    case "lever":
      return board.token.startsWith("jobs.eu.lever.co/") ? `https://${board.token}` : `https://jobs.lever.co/${board.token}`;
    case "ashby":
      return `https://jobs.ashbyhq.com/${board.token}`;
    case "smartrecruiters":
      return `https://careers.smartrecruiters.com/${board.token}`;
    case "workable":
      return `https://apply.workable.com/${board.token}`;
    case "recruitee":
      return `https://${board.token}.recruitee.com`;
    case "workday": {
      const recruitingIdx = board.token.indexOf("/recruiting/");
      if (recruitingIdx > 0) return `https://${board.token}`;
      const slashIdx = board.token.indexOf("/");
      return `https://${board.token.slice(0, slashIdx)}/en-US/${board.token.slice(slashIdx + 1)}`;
    }
    case "rippling":
      return `https://ats.rippling.com/${board.token}/jobs`;
    case "pinpoint":
      return `https://${board.token}.pinpointhq.com`;
    case "breezy":
      return `https://${board.token}.breezy.hr`;
    case "zohorecruit":
      return `https://${board.token}`;
    case "jazzhr":
      return `https://${board.token}.applytojob.com/apply`;
    case "manatal":
      return `https://${board.token}.careers-page.com`;
    case "kula":
      return `https://careers.kula.ai/${board.token}`;
  }
}

export function boardKey(board: Board): string {
  return `${board.provider}:${board.token.toLowerCase()}`;
}

export type BoardOwnerCandidate = {
  id: string;
  careers_url?: string | null;
  domain_id?: string | null;
  created_at?: string | null;
  company_type?: string | null;
  latitude?: number | null;
  longitude?: number | null;
};

/** Listings visible in the atlas win, then the oldest listing, then the lowest id, so every run picks the same owner. */
export function compareBoardOwners(a: BoardOwnerCandidate, b: BoardOwnerCandidate): number {
  const visible = (c: BoardOwnerCandidate) => (c.company_type && c.latitude != null && c.longitude != null ? 0 : 1);
  return (
    visible(a) - visible(b) ||
    (a.created_at || "").localeCompare(b.created_at || "") ||
    a.id.localeCompare(b.id)
  );
}

/** Returns the id of the listing that stores the roles of `board` among listings of one domain. */
export function findBoardOwner(board: Board, listings: readonly BoardOwnerCandidate[]): string | null {
  const key = boardKey(board);
  let owner: BoardOwnerCandidate | null = null;
  for (const listing of listings) {
    const listingBoard = detectBoard(listing.careers_url);
    if (!listingBoard || boardKey(listingBoard) !== key) continue;
    if (!owner || compareBoardOwners(listing, owner) < 0) owner = listing;
  }
  return owner?.id ?? null;
}

/**
 * Picks the listing that stores the roles for each (domain, ATS board) pair, so a company with several listings in
 * one hub contributes its roles once. Returns the owning listing ids.
 */
export function selectBoardOwners(listings: readonly BoardOwnerCandidate[]): Set<string> {
  const owners = new Map<string, BoardOwnerCandidate>();
  for (const listing of listings) {
    const board = detectBoard(listing.careers_url);
    if (!board) continue;
    const key = `${listing.domain_id || listing.id}|${boardKey(board)}`;
    const current = owners.get(key);
    if (!current || compareBoardOwners(listing, current) < 0) owners.set(key, listing);
  }
  return new Set(Array.from(owners.values(), (listing) => listing.id));
}

export interface SyncJobPayload {
  ats_job_id: string;
  title: string;
  department: string | null;
  location_name: string;
  workplace_type: ExternalJob["workplaceType"] | null;
  apply_url: string;
  posted_at: string | null;
}

function prioritizeJobsForCompany(
  rawJobs: readonly ExternalJob[],
  company: { city?: string | null; country_code?: string | null },
): readonly ExternalJob[] {
  let jobs = rawJobs;

  if (company.country_code?.toUpperCase() === "IN" && rawJobs.length > 0) {
    const inJobs = rawJobs.filter(
      (job) =>
        INDIA_LOCATION_RE.test(job.locationName || "") ||
        (company.city ? jobMatchesLocation(job.locationName, company.city) : false),
    );
    // Keep multi-region global ATS boards focused on local country roles when capped at maxJobs.
    if (inJobs.length > 0 && rawJobs.length >= 10 && inJobs.length / rawJobs.length < 0.7) {
      jobs = inJobs;
    }
  }

  if (company.city && jobs.length > 1) {
    const city = company.city;
    jobs = [...jobs].sort((a, b) => {
      const aMatch = jobMatchesLocation(a.locationName, city) ? 1 : 0;
      const bMatch = jobMatchesLocation(b.locationName, city) ? 1 : 0;
      return bMatch - aMatch;
    });
  }

  return jobs;
}

/** Normalizes fetched roles into the `sync_listing_jobs` payload: recent roles, one per ATS id and per apply URL. */
export function buildSyncPayload(
  company: { website?: string | null; city?: string | null; country_code?: string | null },
  provider: string,
  rawJobs: readonly ExternalJob[],
  options: { maxJobs?: number; defaultDepartment?: string; maxAgeDays?: number | null; now?: number } = {},
): SyncJobPayload[] {
  const maxJobs = options.maxJobs ?? 150;
  const maxAgeDays = options.maxAgeDays === undefined ? DEFAULT_MAX_JOB_AGE_DAYS : options.maxAgeDays;
  const recentJobs = filterRecentJobs(rawJobs, maxAgeDays, options.now ?? Date.now());
  const fallbackLocation =
    company.city || company.country_code
      ? `${company.city || "Remote"}, ${company.country_code || ""}`.trim()
      : "Unspecified";
  const seenIds = new Set<string>();
  const seenUrls = new Set<string>();
  const payload: SyncJobPayload[] = [];

  for (const job of prioritizeJobsForCompany(recentJobs, company)) {
    const title = job.title?.trim();
    const applyUrl = job.applyUrl?.trim();
    if (!title || !applyUrl || applyUrl === "#" || applyUrl === company.website) continue;
    const atsJobId = `${provider}:${job.providerJobId}`;
    if (seenIds.has(atsJobId) || seenUrls.has(applyUrl)) continue;
    seenIds.add(atsJobId);
    seenUrls.add(applyUrl);
    payload.push({
      ats_job_id: atsJobId,
      title,
      department: job.department || options.defaultDepartment || null,
      location_name: job.locationName || fallbackLocation,
      workplace_type: job.workplaceType || null,
      apply_url: applyUrl,
      posted_at: job.postedAt,
    });
    if (payload.length >= maxJobs) break;
  }
  return payload;
}
