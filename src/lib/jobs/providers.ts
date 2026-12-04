import { detectBoard, type Board, type ExternalJob } from "./boards";

export { canonicalBoardUrl, detectBoard, type Board, type ExternalJob, type JobProvider } from "./boards";

const CAREER_PATHS = ["/careers", "/jobs", "/work-with-us", "/join-us", "/career"];

function workplaceType(text: string): ExternalJob["workplaceType"] {
  const value = text.toLowerCase();
  if (value.includes("remote") || value.includes("work from home")) return "remote";
  if (value.includes("hybrid") || value.includes("flexible")) return "hybrid";
  return "on_site";
}

function stringValue(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function timestampValue(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  const str = stringValue(value);
  if (!str) return null;
  const parsedMs = Date.parse(str);
  return Number.isFinite(parsedMs) ? new Date(parsedMs).toISOString() : null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Parses Workday's relative `postedOn` strings (e.g. "Posted Today", "Posted 30+ Days Ago") into an ISO timestamp.
 */
export function parseWorkdayPostedOn(value: unknown, nowMs: number = Date.now()): string | null {
  const text = stringValue(value);
  if (!text) return null;
  if (/posted\s+today/i.test(text)) return new Date(nowMs).toISOString();
  if (/posted\s+yesterday/i.test(text)) return new Date(nowMs - DAY_MS).toISOString();
  const plusDays = text.match(/posted\s+(\d+)\+\s+days?\s+ago/i);
  if (plusDays) return new Date(nowMs - (Number(plusDays[1]) + 1) * DAY_MS).toISOString();
  const exactDays = text.match(/posted\s+(\d+)\s+days?\s+ago/i);
  if (exactDays) return new Date(nowMs - Number(exactDays[1]) * DAY_MS).toISOString();
  return timestampValue(text);
}

function locationText(value: unknown): string {
  if (Array.isArray(value)) {
    return value.map(locationText).filter((location) => location !== "Unspecified").join("; ") || "Unspecified";
  }
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return "Unspecified";
  const location = value as Record<string, unknown>;
  const address = location.address;
  if (address && typeof address === "object") {
    const fields = address as Record<string, unknown>;
    return [fields.addressLocality, fields.addressRegion, fields.addressCountry]
      .map(stringValue)
      .filter(Boolean)
      .join(", ") || "Unspecified";
  }
  return stringValue(location.name) || "Unspecified";
}

function jsonLdBlocks(html: string): unknown[] {
  const blocks: unknown[] = [];
  const pattern = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  for (const match of html.matchAll(pattern)) {
    try {
      blocks.push(JSON.parse(match[1].trim()));
    } catch {
      // Ignore malformed JSON-LD blocks and continue with valid page data.
    }
  }
  return blocks;
}

function jobPostingNodes(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.flatMap(jobPostingNodes);
  if (!value || typeof value !== "object") return [];
  const node = value as Record<string, unknown>;
  const type = node["@type"];
  const nodes = type === "JobPosting" || (Array.isArray(type) && type.includes("JobPosting")) ? [node] : [];
  return nodes.concat(jobPostingNodes(node["@graph"]));
}

export function parseJobPostingJsonLd(html: string, pageUrl: string): ExternalJob[] {
  const jobs: ExternalJob[] = [];
  const seen = new Set<string>();
  for (const block of jsonLdBlocks(html)) {
    for (const job of jobPostingNodes(block)) {
      const title = stringValue(job.title);
      if (!title) continue;
      const rawApplyUrl = stringValue(job.url);
      if (!rawApplyUrl) continue;
      let applyUrl = rawApplyUrl;
      try {
        applyUrl = new URL(rawApplyUrl, pageUrl).toString();
      } catch {
        continue;
      }
      const providerJobId = applyUrl;
      if (seen.has(providerJobId)) continue;
      seen.add(providerJobId);
      const location = locationText(job.jobLocation);
      const remote = stringValue(job.jobLocationType) || "";
      jobs.push({
        providerJobId,
        title,
        department: stringValue(job.occupationalCategory) || stringValue(job.department),
        locationName: location,
        workplaceType: workplaceType(`${location} ${remote}`),
        applyUrl,
        postedAt: stringValue(job.datePosted),
      });
    }
  }
  return jobs;
}

async function getJson(url: string, signal?: AbortSignal): Promise<any> {
  const timeout = AbortSignal.timeout(20_000);
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "LocaToGo-Tech-Atlas/1.0" },
    signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
    next: { revalidate: 0 },
  });
  if (!response.ok) throw new Error(`Provider returned ${response.status}`);
  return response.json();
}

async function getHtml(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: { Accept: "text/html,application/xhtml+xml", "User-Agent": "LocaToGo-Tech-Atlas/1.0" },
    signal: AbortSignal.timeout(5_000),
    next: { revalidate: 0 },
  });
  if (!response.ok) throw new Error(`Career page returned ${response.status}`);
  return response.text();
}

function normalizeWebsite(value: string): URL | null {
  try {
    return new URL(value.startsWith("http") ? value : `https://${value}`);
  } catch {
    return null;
  }
}

function linkedUrls(html: string, pageUrl: string): string[] {
  const urls = new Set<string>();
  const pattern = /(?:href|src|action|data-url)=["']([^"']+)["']/gi;
  for (const match of html.matchAll(pattern)) {
    try {
      urls.add(new URL(match[1], pageUrl).toString());
    } catch {
      // Ignore malformed links.
    }
  }
  const embeddedAts =
    /https?:\/\/[a-z0-9.-]*(?:greenhouse\.io|lever\.co|ashbyhq\.com|smartrecruiters\.com|workable\.com|recruitee\.com|myworkdayjobs\.com|myworkdaysite\.com|ats\.rippling\.com|pinpointhq\.com|breezy\.hr|applytojob\.com|careers-page\.com|careers\.kula\.ai|zohorecruit\.(?:in|com|eu|com\.au))\/[^\s"'<>\\)]+/gi;
  for (const match of html.matchAll(embeddedAts)) {
    urls.add(match[0]);
  }
  return [...urls];
}

export async function fetchCareerPageJobs(value: string | null | undefined): Promise<ExternalJob[]> {
  if (!value) return [];
  const source = normalizeWebsite(value);
  if (!source) return [];
  const bareHost = source.hostname.replace(/^www\./, "");
  const candidates = new Set<string>([
    source.toString(),
    new URL("/", source).toString(),
    `https://careers.${bareHost}`,
    `https://jobs.${bareHost}`,
  ]);
  for (const path of CAREER_PATHS) candidates.add(new URL(path, source).toString());
  const pages = await Promise.allSettled([...candidates].map(async (url) => ({ url, html: await getHtml(url) })));
  const jobs: ExternalJob[] = [];
  const seen = new Set<string>();
  for (const page of pages) {
    if (page.status !== "fulfilled") continue;
    for (const link of linkedUrls(page.value.html, page.value.url)) {
      const board = detectBoard(link);
      if (!board) continue;
      try {
        for (const job of await fetchJobs(board)) {
          if (seen.has(job.providerJobId)) continue;
          seen.add(job.providerJobId);
          jobs.push(job);
        }
      } catch {
        // Continue with other career links and JSON-LD on the page.
      }
    }
    for (const job of parseJobPostingJsonLd(page.value.html, page.value.url)) {
      if (seen.has(job.providerJobId)) continue;
      seen.add(job.providerJobId);
      jobs.push(job);
    }
    if (page.value.html.includes("/recruit/")) {
      try {
        const origin = new URL(page.value.url).origin;
        for (const job of await fetchZohoRecruit(`${new URL(origin).host}/jobs/Careers`)) {
          if (seen.has(job.providerJobId)) continue;
          seen.add(job.providerJobId);
          jobs.push(job);
        }
      } catch {
        // Not a Zoho Recruit portal.
      }
    }
  }
  return jobs;
}

async function fetchGreenhouse(token: string, signal?: AbortSignal): Promise<ExternalJob[]> {
  const data = await getJson(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(token)}/jobs?content=true`, signal);
  return (data.jobs || []).map((job: any) => ({
    providerJobId: String(job.id),
    title: job.title,
    department: job.departments?.[0]?.name || null,
    locationName: job.location?.name || "Remote",
    workplaceType: workplaceType(`${job.title} ${job.location?.name || ""}`),
    applyUrl: job.absolute_url,
    postedAt: stringValue(job.first_published) || stringValue(job.updated_at),
  }));
}

async function fetchLever(token: string, signal?: AbortSignal): Promise<ExternalJob[]> {
  const isEu = token.startsWith("jobs.eu.lever.co/");
  const slug = isEu ? token.slice("jobs.eu.lever.co/".length) : token;
  const apiHost = isEu ? "api.eu.lever.co" : "api.lever.co";
  const jobs: ExternalJob[] = [];
  for (let skip = 0; ; skip += 100) {
    const data = await getJson(`https://${apiHost}/v0/postings/${encodeURIComponent(slug)}?mode=json&skip=${skip}`, signal);
    if (!Array.isArray(data) || data.length === 0) break;
    jobs.push(...data.map((job: any) => ({
      providerJobId: String(job.id),
      title: job.text,
      department: job.categories?.team || job.categories?.department || null,
      locationName: job.categories?.location || job.workplaceType || "Remote",
      workplaceType: workplaceType(`${job.text} ${job.categories?.location || ""} ${job.workplaceType || ""}`),
      applyUrl: job.hostedUrl || job.applyUrl,
      postedAt: timestampValue(job.createdAt),
    })));
    if (data.length < 100) break;
  }
  return jobs;
}

async function fetchAshby(token: string, signal?: AbortSignal): Promise<ExternalJob[]> {
  const data = await getJson(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(token)}`, signal);
  return (data.jobs || []).map((job: any) => ({
    providerJobId: String(job.jobUrl || job.applyUrl || job.title),
    title: job.title,
    department: job.department || job.team || null,
    locationName: job.location || (job.isRemote ? "Remote" : "Unspecified"),
    workplaceType: workplaceType(`${job.title} ${job.location || ""}`),
    applyUrl: job.applyUrl || job.jobUrl,
    postedAt: stringValue(job.publishedAt),
  }));
}

import { jobMatchesLocation } from "@/lib/jobs/location-matcher";

export type FetchJobsOptions = {
  city?: string;
  country?: string;
  /** Aborts every provider request, e.g. to bound a fetch to the lifetime of an HTTP request. */
  signal?: AbortSignal;
};

async function fetchSmartRecruiters(token: string, options?: FetchJobsOptions): Promise<ExternalJob[]> {
  const jobs: ExternalJob[] = [];
  const targetCity = options?.city?.trim();

  // If city is specified, attempt targeted city queries first
  if (targetCity) {
    const cityQueries: string[] = [targetCity];
    const lower = targetCity.toLowerCase();
    if (lower.includes("bangalore") || lower.includes("bengaluru")) {
      cityQueries.push("Bengaluru", "Bangalore");
    }

    const seenIds = new Set<string>();
    for (const cq of Array.from(new Set(cityQueries))) {
      try {
        const data = await getJson(
          `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(token)}/postings?city=${encodeURIComponent(cq)}&limit=100`,
          options?.signal,
        );
        const page = data.content || [];
        for (const job of page) {
          if (!seenIds.has(String(job.id))) {
            seenIds.add(String(job.id));
            jobs.push({
              providerJobId: String(job.id),
              title: job.name,
              department: job.department?.label || null,
              locationName: job.location?.city
                ? [job.location.city, job.location.country].filter(Boolean).join(", ")
                : "Unspecified",
              workplaceType: workplaceType(`${job.name} ${job.location?.city || ""}`),
              applyUrl: job.ref || `https://jobs.smartrecruiters.com/${token}/${job.id}`,
              postedAt: stringValue(job.releasedDate),
            });
          }
        }
      } catch (err) {
        console.warn(`SmartRecruiters query error for ${cq}:`, err);
      }
    }

    if (jobs.length > 0) {
      return jobs;
    }
  }

  // Fallback to general paginated postings
  for (let offset = 0; offset < 300; offset += 100) {
    const countryParam = options?.country ? `&country=${encodeURIComponent(options.country)}` : "";
    const data = await getJson(
      `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(token)}/postings?limit=100&offset=${offset}${countryParam}`,
      options?.signal,
    );
    const page = data.content || [];
    jobs.push(
      ...page.map((job: any) => ({
        providerJobId: String(job.id),
        title: job.name,
        department: job.department?.label || null,
        locationName: job.location?.city
          ? [job.location.city, job.location.country].filter(Boolean).join(", ")
          : "Unspecified",
        workplaceType: workplaceType(`${job.name} ${job.location?.city || ""}`),
        applyUrl: job.ref || `https://jobs.smartrecruiters.com/${token}/${job.id}`,
        postedAt: stringValue(job.releasedDate),
      }))
    );
    if (page.length < 100) break;
  }

  // If a target city was requested, prioritize jobs matching that city
  if (targetCity) {
    jobs.sort((a, b) => {
      const aMatch = jobMatchesLocation(a.locationName, targetCity) ? 1 : 0;
      const bMatch = jobMatchesLocation(b.locationName, targetCity) ? 1 : 0;
      return bMatch - aMatch;
    });
  }

  return jobs;
}

async function fetchWorkable(token: string, signal?: AbortSignal): Promise<ExternalJob[]> {
  const data = await getJson(`https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(token)}`, signal);
  return (data.jobs || []).map((job: any) => {
    const location =
      [job.city, job.state, job.country].map(stringValue).filter(Boolean).join(", ") ||
      (job.telecommuting ? "Remote" : "Unspecified");
    const applyUrl = stringValue(job.url) || stringValue(job.shortlink) || `https://apply.workable.com/${token}/j/${job.shortcode}`;
    return {
      providerJobId: String(job.shortcode || applyUrl),
      title: job.title,
      department: stringValue(job.department),
      locationName: location,
      workplaceType: job.telecommuting ? "remote" : workplaceType(`${job.title} ${location}`),
      applyUrl,
      postedAt: stringValue(job.published_on) || stringValue(job.created_at),
    };
  });
}

async function fetchRecruitee(token: string, signal?: AbortSignal): Promise<ExternalJob[]> {
  const data = await getJson(`https://${encodeURIComponent(token)}.recruitee.com/api/offers/`, signal);
  return (data.offers || []).map((job: any) => {
    const location =
      stringValue(job.location) ||
      [job.city, job.country].map(stringValue).filter(Boolean).join(", ") ||
      (job.remote ? "Remote" : "Unspecified");
    return {
      providerJobId: String(job.id || job.slug || job.careers_url),
      title: job.title,
      department: stringValue(job.department),
      locationName: location,
      workplaceType: job.remote ? "remote" : job.hybrid ? "hybrid" : workplaceType(`${job.title} ${location}`),
      applyUrl: stringValue(job.careers_url) || `https://${token}.recruitee.com/o/${job.slug}`,
      postedAt: stringValue(job.published_at) || stringValue(job.created_at),
    };
  });
}

let workdayQueue: Promise<void> = Promise.resolve();
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function withWorkdayThrottle<T>(task: () => Promise<T>): Promise<T> {
  const previous = workdayQueue;
  let release!: () => void;
  workdayQueue = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    return await task();
  } finally {
    await delay(250);
    release();
  }
}

async function fetchWorkday(token: string, options?: FetchJobsOptions): Promise<ExternalJob[]> {
  const slashIdx = token.indexOf("/");
  if (slashIdx <= 0) return [];
  const host = token.slice(0, slashIdx);
  const rest = token.slice(slashIdx + 1);
  let tenant = host.split(".")[0];
  let site = rest;
  let applyBase = `https://${host}/en-US/${site}`;

  if (rest.startsWith("recruiting/")) {
    const parts = rest.split("/").filter(Boolean);
    if (parts.length < 3) return [];
    tenant = parts[1];
    site = parts[2];
    applyBase = `https://${host}/recruiting/${tenant}/${site}`;
  }
  if (!tenant || !site) return [];

  const endpoint = `https://${host}/wday/cxs/${encodeURIComponent(tenant)}/${encodeURIComponent(site)}/jobs`;
  const searchText = options?.country?.toUpperCase() === "IN" ? "India" : options?.city || "";
  const jobs: ExternalJob[] = [];
  const pageLimit = 20;

  return withWorkdayThrottle(async () => {
    for (let offset = 0; offset < 120; offset += pageLimit) {
      let res: Response | null = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        const timeout = AbortSignal.timeout(10_000);
        const signal = options?.signal ? AbortSignal.any([timeout, options.signal]) : timeout;
        res = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
          },
          body: JSON.stringify({ appliedFacets: {}, limit: pageLimit, offset, searchText }),
          signal,
        });
        if (res.status !== 429) break;
        await delay(1200 * (attempt + 1));
      }
      if (!res || !res.ok) {
        if (offset > 0) break;
        throw new Error(`Provider returned ${res?.status ?? 503}`);
      }
      const data = await res.json();
      const page = Array.isArray(data.jobPostings) ? data.jobPostings : [];
      for (const job of page) {
        const title = stringValue(job.title);
        const externalPath = stringValue(job.externalPath);
        if (!title || !externalPath) continue;
        const location = stringValue(job.locationsText) || "Unspecified";
        const reqId = Array.isArray(job.bulletFields) ? stringValue(job.bulletFields[0]) : null;
        jobs.push({
          providerJobId: reqId || externalPath,
          title,
          department: null,
          locationName: location,
          workplaceType: workplaceType(`${title} ${location}`),
          applyUrl: `${applyBase}${externalPath}`,
          postedAt: parseWorkdayPostedOn(job.postedOn),
        });
      }
      if (page.length < pageLimit || jobs.length >= (data.total ?? jobs.length)) break;
      await delay(150);
    }

    return jobs;
  });
}

async function fetchRippling(token: string, signal?: AbortSignal): Promise<ExternalJob[]> {
  const data = await getJson(
    `https://api.rippling.com/platform/api/ats/v2/board/${encodeURIComponent(token)}/jobs`,
    signal,
  );
  const items = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
  return items
    .filter((job: any) => stringValue(job?.name) && stringValue(job?.url))
    .map((job: any) => {
      const locs = Array.isArray(job.locations) ? job.locations : [];
      const location =
        locs
          .map((loc: any) => stringValue(loc?.name))
          .filter(Boolean)
          .join("; ") || "Unspecified";
      const rawWork = stringValue(locs[0]?.workplaceType) || "";
      const mappedWork: ExternalJob["workplaceType"] =
        rawWork === "REMOTE"
          ? "remote"
          : rawWork === "HYBRID"
            ? "hybrid"
            : workplaceType(`${job.name} ${location}`);
      return {
        providerJobId: String(job.id || job.url),
        title: String(job.name).trim(),
        department: stringValue(job.department?.displayName) || stringValue(job.department?.name),
        locationName: location,
        workplaceType: mappedWork,
        applyUrl: String(job.url).trim(),
        postedAt: timestampValue(job.createdAt || job.publishedAt),
      };
    });
}

async function fetchPinpoint(token: string, signal?: AbortSignal): Promise<ExternalJob[]> {
  const data = await getJson(`https://${encodeURIComponent(token)}.pinpointhq.com/postings.json`, signal);
  const postings = Array.isArray(data?.data) ? data.data : [];
  return postings
    .filter((job: any) => stringValue(job?.title) && stringValue(job?.url))
    .map((job: any) => {
      const location =
        stringValue(job.location?.name) ||
        [job.location?.city, job.location?.province].map(stringValue).filter(Boolean).join(", ") ||
        "Unspecified";
      const rawWork = (stringValue(job.workplace_type) || "").toLowerCase();
      const mappedWork: ExternalJob["workplaceType"] =
        rawWork === "remote"
          ? "remote"
          : rawWork === "hybrid"
            ? "hybrid"
            : workplaceType(`${job.title} ${location} ${rawWork}`);
      return {
        providerJobId: String(job.id || job.url),
        title: String(job.title).trim(),
        department: stringValue(job.job?.department?.name) || stringValue(job.department?.name),
        locationName: location,
        workplaceType: mappedWork,
        applyUrl: String(job.url).trim(),
        postedAt: timestampValue(job.published_at || job.created_at),
      };
    });
}

async function fetchBreezy(token: string, signal?: AbortSignal): Promise<ExternalJob[]> {
  const data = await getJson(`https://${encodeURIComponent(token)}.breezy.hr/json`, signal);
  const items = Array.isArray(data) ? data : [];
  return items
    .filter((job: any) => stringValue(job?.name) && stringValue(job?.url))
    .map((job: any) => {
      const location =
        stringValue(job.location?.name) ||
        [job.location?.city, job.location?.state?.id, job.location?.country?.name]
          .map(stringValue)
          .filter(Boolean)
          .join(", ") ||
        (job.location?.is_remote ? "Remote" : "Unspecified");
      return {
        providerJobId: String(job.id || job.friendly_id || job.url),
        title: String(job.name).trim(),
        department: stringValue(job.department),
        locationName: location,
        workplaceType: job.location?.is_remote ? "remote" : workplaceType(`${job.name} ${location}`),
        applyUrl: String(job.url).trim(),
        postedAt: timestampValue(job.published_date),
      };
    });
}

async function fetchZohoRecruit(token: string, signal?: AbortSignal): Promise<ExternalJob[]> {
  const marker = token.indexOf("/jobs/");
  const host = marker > 0 ? token.slice(0, marker) : token;
  const pagename = marker > 0 ? token.slice(marker + "/jobs/".length) : "Careers";
  const data = await getJson(
    `https://${host}/recruit/v2/public/Job_Openings?pagename=${encodeURIComponent(pagename)}`,
    signal,
  );
  const rows = Array.isArray(data?.data) ? data.data : [];
  return rows
    .filter((job: any) => stringValue(job?.Posting_Title || job?.Job_Opening_Name))
    .map((job: any) => {
      const title = stringValue(job.Posting_Title) || stringValue(job.Job_Opening_Name) || "Open Role";
      const location =
        [job.City, job.State, job.Country].map(stringValue).filter(Boolean).join(", ") ||
        (job.Is_Remote ? "Remote" : "Unspecified");
      const id = String(job.id || job.Job_Opening_ID || title);
      const applyUrl =
        stringValue(job.$url) || `https://${host}/jobs/${encodeURIComponent(pagename)}/${encodeURIComponent(id)}`;
      return {
        providerJobId: id,
        title,
        department: stringValue(job.Department) || stringValue(job.Industry),
        locationName: location,
        workplaceType: job.Is_Remote ? "remote" : workplaceType(`${title} ${location}`),
        applyUrl,
        postedAt: timestampValue(job.Modified_Time || job.Date_Opened || job.Created_Time),
      };
    });
}

async function fetchJazzHr(token: string, signal?: AbortSignal): Promise<ExternalJob[]> {
  const timeout = AbortSignal.timeout(15_000);
  const res = await fetch(`https://${encodeURIComponent(token)}.applytojob.com/apply`, {
    headers: { Accept: "text/html,application/xhtml+xml", "User-Agent": "LocaToGo-Tech-Atlas/1.0" },
    signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
    next: { revalidate: 0 },
  });
  if (!res.ok) throw new Error(`Provider returned ${res.status}`);
  const html = await res.text();
  const blockPattern =
    /<li[^>]*list-group-item[^>]*>[\s\S]*?<a[^>]+href=["'](https:\/\/[^"']+\.applytojob\.com\/apply\/([a-zA-Z0-9]+)\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:fa-map-marker[^>]*><\/i>\s*([^<\n]+))?[\s\S]*?<\/li>/gi;
  const jobs: ExternalJob[] = [];
  const seen = new Set<string>();
  for (const m of html.matchAll(blockPattern)) {
    const applyUrl = m[1].trim();
    const id = m[2].trim();
    const title = m[3].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const location = (m[4] || "Unspecified").replace(/\s+/g, " ").trim() || "Unspecified";
    if (!title || seen.has(id)) continue;
    seen.add(id);
    jobs.push({
      providerJobId: id,
      title,
      department: null,
      locationName: location,
      workplaceType: workplaceType(`${title} ${location}`),
      applyUrl,
      postedAt: null,
    });
  }
  return jobs;
}

async function fetchManatal(token: string, signal?: AbortSignal): Promise<ExternalJob[]> {
  const timeout = AbortSignal.timeout(15_000);
  const res = await fetch(`https://${encodeURIComponent(token)}.careers-page.com/`, {
    headers: { Accept: "text/html,application/xhtml+xml", "User-Agent": "LocaToGo-Tech-Atlas/1.0" },
    signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
    next: { revalidate: 0 },
  });
  if (!res.ok) throw new Error(`Provider returned ${res.status}`);
  const html = await res.text();
  const linkRe = /<a[^>]+href=["'](\/jobs\/([a-f0-9-]+))["'][^>]*class=["'][^"']*job-title-link[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi;
  const jobs: ExternalJob[] = [];
  const seen = new Set<string>();
  for (const m of html.matchAll(linkRe)) {
    const path = m[1];
    const id = m[2];
    const title = m[3].replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
    if (!title || seen.has(id)) continue;
    seen.add(id);
    jobs.push({
      providerJobId: id,
      title,
      department: null,
      locationName: "Unspecified",
      workplaceType: workplaceType(title),
      applyUrl: `https://${token}.careers-page.com${path}`,
      postedAt: null,
    });
  }
  return jobs;
}

async function fetchKula(token: string, signal?: AbortSignal): Promise<ExternalJob[]> {
  const timeout = AbortSignal.timeout(15_000);
  const res = await fetch(`https://careers.kula.ai/${encodeURIComponent(token)}?jobs=true`, {
    headers: { Accept: "text/html,application/xhtml+xml", "User-Agent": "Mozilla/5.0" },
    signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
    next: { revalidate: 0 },
  });
  if (!res.ok) throw new Error(`Provider returned ${res.status}`);
  const html = await res.text();
  const slugPattern = new RegExp(`/${token.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\$&")}/(\\d+-[a-z0-9-]+)`, "gi");
  const seen = new Set<string>();
  const jobs: ExternalJob[] = [];
  for (const m of html.matchAll(slugPattern)) {
    const slug = m[1];
    if (seen.has(slug)) continue;
    seen.add(slug);
    const id = slug.split("-")[0];
    const windowStart = Math.max(0, (m.index ?? 0) - 40);
    const snippet = html.slice(windowStart, (m.index ?? 0) + 500);
    const pTexts = [...snippet.matchAll(/<p[^>]*>([^<]+)<\/p>/gi)].map((p) => p[1].trim()).filter(Boolean);
    const title =
      pTexts.find((t) => !/^apply now$/i.test(t) && t.length > 3) ||
      slug
        .slice(id.length + 1)
        .replace(/-/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
    jobs.push({
      providerJobId: id,
      title,
      department: null,
      locationName: "Unspecified",
      workplaceType: workplaceType(title),
      applyUrl: `https://careers.kula.ai/${token}/${slug}?jobs=true`,
      postedAt: null,
    });
  }
  return jobs;
}

export async function fetchJobs(board: Board, options?: FetchJobsOptions): Promise<ExternalJob[]> {
  let list: ExternalJob[] = [];
  switch (board.provider) {
    case "greenhouse":
      list = await fetchGreenhouse(board.token, options?.signal);
      break;
    case "lever":
      list = await fetchLever(board.token, options?.signal);
      break;
    case "ashby":
      list = await fetchAshby(board.token, options?.signal);
      break;
    case "smartrecruiters":
      list = await fetchSmartRecruiters(board.token, options);
      break;
    case "workable":
      list = await fetchWorkable(board.token, options?.signal);
      break;
    case "recruitee":
      list = await fetchRecruitee(board.token, options?.signal);
      break;
    case "workday":
      list = await fetchWorkday(board.token, options);
      break;
    case "rippling":
      list = await fetchRippling(board.token, options?.signal);
      break;
    case "pinpoint":
      list = await fetchPinpoint(board.token, options?.signal);
      break;
    case "breezy":
      list = await fetchBreezy(board.token, options?.signal);
      break;
    case "zohorecruit":
      list = await fetchZohoRecruit(board.token, options?.signal);
      break;
    case "jazzhr":
      list = await fetchJazzHr(board.token, options?.signal);
      break;
    case "manatal":
      list = await fetchManatal(board.token, options?.signal);
      break;
    case "kula":
      list = await fetchKula(board.token, options?.signal);
      break;
  }

  if (options?.city) {
    const city = options.city;
    list.sort((a, b) => {
      const aMatch = jobMatchesLocation(a.locationName, city) ? 1 : 0;
      const bMatch = jobMatchesLocation(b.locationName, city) ? 1 : 0;
      return bMatch - aMatch;
    });
  }

  return list;
}

