import type { SupabaseClient } from "@supabase/supabase-js";
import {
  buildSyncPayload,
  DEFAULT_MAX_JOB_AGE_DAYS,
  detectBoard,
  filterRecentJobs,
  findBoardOwner,
  type Board,
  type ExternalJob,
} from "./boards";
import { fetchCareerPageJobs, fetchJobs } from "./providers";

export { boardKey, buildSyncPayload, compareBoardOwners, findBoardOwner, selectBoardOwners } from "./boards";
export type { SyncJobPayload } from "./boards";

export interface SyncableCompany {
  id: string;
  tenant_id: string;
  title: string;
  city?: string | null;
  country_code?: string | null;
  careers_url: string | null;
  website: string | null;
  domain_id?: string | null;
  created_at?: string | null;
  company_type?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export interface SyncListingJobsOptions {
  maxJobs?: number;
  /** Excludes roles whose known `postedAt` exceeds this age in days (defaults to 30; pass `null` to disable). */
  maxAgeDays?: number | null;
  includeCareerPage?: boolean;
  defaultDepartment?: string;
  /**
   * Whether this listing stores the roles of its ATS board. When omitted it is resolved from the database:
   * several listings of one company inside a domain must not each store the same roles.
   */
  ownsBoard?: boolean;
  /** Shared board fetcher so a sweep downloads each ATS board once. */
  loadBoardJobs?: (board: Board, company?: SyncableCompany) => Promise<ExternalJob[]>;
}

export interface SyncListingJobsResult {
  synced: boolean;
  activeJobs: number;
  deactivatedJobs: number;
  reportedJobs: number;
  ownsBoard: boolean;
  errorMessage?: string;
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

async function resolveBoardOwnership(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any, any, any>,
  company: SyncableCompany,
  board: Board,
): Promise<boolean> {
  let domainId = company.domain_id;
  if (domainId === undefined) {
    const { data, error } = await supabase.from("listings").select("domain_id").eq("id", company.id).maybeSingle();
    if (error) throw new Error(error.message);
    domainId = data?.domain_id ?? null;
  }
  if (!domainId) return true;

  const { data, error } = await supabase
    .from("listings")
    .select("id, careers_url, created_at, company_type, latitude, longitude")
    .eq("domain_id", domainId)
    .eq("status", "published")
    .ilike("careers_url", `%${escapeLike(board.token)}%`)
    .limit(200);
  if (error) throw new Error(error.message);

  const rows = data || [];
  if (!rows.some((row) => row.id === company.id)) return true;
  return findBoardOwner(board, rows) === company.id;
}

/**
 * Fetches live openings for a listing and replaces its stored roles in one transaction (`sync_listing_jobs`),
 * which also keeps `active_jobs_count` equal to the stored active roles.
 */
export async function syncListingJobs(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any, any, any>,
  company: SyncableCompany,
  options: SyncListingJobsOptions = {},
): Promise<SyncListingJobsResult> {
  const board = detectBoard(company.careers_url);
  const sourceUrl = company.careers_url || company.website;
  const failed = (errorMessage?: string, ownsBoard = true): SyncListingJobsResult => ({
    synced: false,
    activeJobs: 0,
    deactivatedJobs: 0,
    reportedJobs: 0,
    ownsBoard,
    errorMessage,
  });
  if (!board && !(options.includeCareerPage && sourceUrl)) return failed();

  let ownsBoard = true;
  let rawJobs: ExternalJob[] = [];
  try {
    if (board) {
      ownsBoard = options.ownsBoard ?? (await resolveBoardOwnership(supabase, company, board));
      if (ownsBoard) {
        rawJobs = await (options.loadBoardJobs
          ? options.loadBoardJobs(board, company)
          : fetchJobs(board, {
              city: company.city ?? undefined,
              country: company.country_code ?? undefined,
            }));
      }
    } else {
      rawJobs = await fetchCareerPageJobs(sourceUrl!);
    }
  } catch (err) {
    return failed(err instanceof Error ? err.message : String(err), ownsBoard);
  }

  const maxAgeDays = options.maxAgeDays === undefined ? DEFAULT_MAX_JOB_AGE_DAYS : options.maxAgeDays;
  const nowMs = Date.now();
  const payload = ownsBoard
    ? buildSyncPayload(company, board?.provider || "career-page", rawJobs, { ...options, maxAgeDays, now: nowMs })
    : [];
  const reportedJobs = ownsBoard ? filterRecentJobs(rawJobs, maxAgeDays, nowMs).length : 0;

  const { data, error } = await supabase.rpc("sync_listing_jobs", {
    p_listing_id: company.id,
    p_jobs: payload,
    p_reported_total: reportedJobs,
  });
  if (error) return failed(error.message, ownsBoard);

  const result = (data || {}) as { active?: number; closed?: number };
  return {
    synced: true,
    activeJobs: result.active ?? 0,
    deactivatedJobs: result.closed ?? 0,
    reportedJobs,
    ownsBoard,
  };
}
