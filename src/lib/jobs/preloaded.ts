export type CompanyJob = {
  id: string;
  title: string;
  department?: string | null;
  location_name: string | null;
  workplace_type: "on_site" | "hybrid" | "remote" | null;
  experience_level?: string | null;
  salary_range?: string | null;
  apply_url: string;
  posted_at?: string | null;
};

type PreservedFields = Pick<CompanyJob, "department" | "location_name" | "workplace_type" | "experience_level">;
export type PreloadedJobOverrides = Partial<PreservedFields>;

export function getPreloadedJobOverrides(job: PreservedFields): PreloadedJobOverrides | undefined {
  const overrides: PreloadedJobOverrides = {};
  if (!job.department) overrides.department = job.department ?? null;
  if (!job.location_name) overrides.location_name = job.location_name ?? null;
  if (!job.workplace_type) overrides.workplace_type = job.workplace_type ?? null;
  if (!job.experience_level) overrides.experience_level = job.experience_level ?? null;
  return Object.keys(overrides).length > 0 ? overrides : undefined;
}

export function restorePreloadedJob(job: CompanyJob & { preloaded_fields?: PreloadedJobOverrides }): CompanyJob {
  const { preloaded_fields, ...fields } = job;
  return { ...fields, ...preloaded_fields };
}

export function indexJobsByListing<T extends { listing_id?: string | null }>(jobs: readonly T[]): Map<string, T[]> {
  const result = new Map<string, T[]>();
  for (const job of jobs) {
    if (!job.listing_id) continue;
    const existing = result.get(job.listing_id);
    if (existing) existing.push(job);
    else result.set(job.listing_id, [job]);
  }
  return result;
}
