import type { SupabaseClient } from "@supabase/supabase-js";
import { detectBoard, fetchCareerPageJobs, fetchJobs, type ExternalJob } from "./providers";

export interface SyncableCompany {
  id: string;
  tenant_id: string;
  title: string;
  city?: string | null;
  country_code?: string | null;
  careers_url: string | null;
  website: string | null;
}

export interface SyncListingJobsOptions {
  maxJobs?: number;
  includeCareerPage?: boolean;
  updateLastSyncedAt?: boolean;
  defaultDepartment?: string;
}

export interface SyncListingJobsResult {
  synced: boolean;
  activeJobs: number;
  deactivatedJobs: number;
  errorMessage?: string;
}

const CHUNK_SIZE = 100;

/**
 * Fetches live openings for a company listing and synchronizes them to `company_jobs`
 * using batched reads/writes so each company only issues a handful of Supabase requests.
 */
export async function syncListingJobs(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any, any, any>,
  company: SyncableCompany,
  options: SyncListingJobsOptions = {},
): Promise<SyncListingJobsResult> {
  const board = detectBoard(company.careers_url);
  const sourceUrl = company.careers_url || company.website;
  if (!board && !(options.includeCareerPage && sourceUrl)) {
    return { synced: false, activeJobs: 0, deactivatedJobs: 0 };
  }

  let rawJobs: ExternalJob[] = [];
  try {
    rawJobs = board ? await fetchJobs(board) : await fetchCareerPageJobs(sourceUrl!);
  } catch (err) {
    return {
      synced: false,
      activeJobs: 0,
      deactivatedJobs: 0,
      errorMessage: err instanceof Error ? err.message : String(err),
    };
  }

  const provider = board?.provider || "career-page";
  const maxJobs = options.maxJobs ?? 150;
  const deduped = new Map<string, ExternalJob>();
  for (const job of rawJobs) {
    if (!job.title || !job.applyUrl) continue;
    const applyUrl = job.applyUrl.trim();
    if (!applyUrl || applyUrl === "#" || applyUrl === company.website) continue;
    const atsJobId = `${provider}:${job.providerJobId}`;
    if (!deduped.has(atsJobId)) {
      deduped.set(atsJobId, job);
      if (deduped.size >= maxJobs) break;
    }
  }

  const { data: existingRows, error: selectErr } = await supabase
    .from("company_jobs")
    .select("id, ats_job_id, is_active")
    .eq("listing_id", company.id);

  if (selectErr) {
    return { synced: false, activeJobs: 0, deactivatedJobs: 0, errorMessage: selectErr.message };
  }

  const existingByAtsId = new Map<string, string>();
  const staleIds: string[] = [];
  for (const row of existingRows || []) {
    if (row.ats_job_id) existingByAtsId.set(row.ats_job_id, row.id);
    if (row.is_active && (!row.ats_job_id || !deduped.has(row.ats_job_id))) {
      staleIds.push(row.id);
    }
  }

  const nowIso = new Date().toISOString();
  const fallbackLocation =
    company.city || company.country_code
      ? `${company.city || "Remote"}, ${company.country_code || ""}`.trim()
      : "Unspecified";

  const toInsert: Record<string, unknown>[] = [];
  const toUpdate: Record<string, unknown>[] = [];

  for (const [atsJobId, job] of deduped.entries()) {
    const baseRow: Record<string, unknown> = {
      tenant_id: company.tenant_id,
      listing_id: company.id,
      title: job.title.trim(),
      department: job.department || options.defaultDepartment || "Engineering",
      location_name: job.locationName || fallbackLocation,
      workplace_type: job.workplaceType || "hybrid",
      experience_level: "mid",
      apply_url: job.applyUrl.trim(),
      ats_job_id: atsJobId,
      posted_at: job.postedAt || nowIso,
      is_active: true,
    };
    if (options.updateLastSyncedAt) {
      baseRow.last_synced_at = nowIso;
    }

    const existingId = existingByAtsId.get(atsJobId);
    if (existingId) {
      toUpdate.push({ id: existingId, ...baseRow });
    } else {
      toInsert.push(baseRow);
    }
  }

  for (let i = 0; i < toInsert.length; i += CHUNK_SIZE) {
    const { error } = await supabase.from("company_jobs").insert(toInsert.slice(i, i + CHUNK_SIZE));
    if (error) return { synced: false, activeJobs: 0, deactivatedJobs: 0, errorMessage: error.message };
  }

  for (let i = 0; i < toUpdate.length; i += CHUNK_SIZE) {
    const { error } = await supabase.from("company_jobs").upsert(toUpdate.slice(i, i + CHUNK_SIZE), { onConflict: "id" });
    if (error) return { synced: false, activeJobs: 0, deactivatedJobs: 0, errorMessage: error.message };
  }

  for (let i = 0; i < staleIds.length; i += CHUNK_SIZE) {
    const { error } = await supabase
      .from("company_jobs")
      .update({ is_active: false })
      .in("id", staleIds.slice(i, i + CHUNK_SIZE));
    if (error) return { synced: false, activeJobs: 0, deactivatedJobs: 0, errorMessage: error.message };
  }

  await supabase
    .from("listings")
    .update({ active_jobs_count: deduped.size, updated_at: nowIso })
    .eq("id", company.id);

  return { synced: true, activeJobs: deduped.size, deactivatedJobs: staleIds.length };
}
