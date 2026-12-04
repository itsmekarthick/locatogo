export type JobProvider = "greenhouse" | "lever" | "ashby" | "smartrecruiters";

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

function tokenFromPath(url: URL): string | null {
  return url.pathname.split("/").filter(Boolean)[0] || null;
}

export function detectBoard(value: string | null | undefined): Board | null {
  if (!value) return null;
  let url: URL;
  try {
    url = new URL(value.startsWith("http") ? value : `https://${value}`);
  } catch {
    return null;
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const token = tokenFromPath(url);
  if (!token) return null;
  if ((host === "boards.greenhouse.io" || host === "job-boards.greenhouse.io") && token !== "embed") {
    return { provider: "greenhouse", token };
  }
  if (host === "jobs.lever.co") return { provider: "lever", token };
  if (host === "jobs.ashbyhq.com") return { provider: "ashby", token };
  if (host === "careers.smartrecruiters.com" || host === "jobs.smartrecruiters.com") {
    return { provider: "smartrecruiters", token };
  }
  return null;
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

/** Normalizes fetched roles into the `sync_listing_jobs` payload: one role per ATS id and per apply URL. */
export function buildSyncPayload(
  company: { website?: string | null; city?: string | null; country_code?: string | null },
  provider: string,
  rawJobs: readonly ExternalJob[],
  options: { maxJobs?: number; defaultDepartment?: string } = {},
): SyncJobPayload[] {
  const maxJobs = options.maxJobs ?? 150;
  const fallbackLocation =
    company.city || company.country_code
      ? `${company.city || "Remote"}, ${company.country_code || ""}`.trim()
      : "Unspecified";
  const seenIds = new Set<string>();
  const seenUrls = new Set<string>();
  const payload: SyncJobPayload[] = [];

  for (const job of rawJobs) {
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
