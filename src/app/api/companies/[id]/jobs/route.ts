import { NextResponse } from "next/server";
import { z } from "zod";
import { detectBoard, findBoardOwner } from "@/lib/jobs/boards";
import { fetchJobs } from "@/lib/jobs/providers";
import { RefreshGate } from "@/lib/jobs/refresh-gate";
import { syncListingJobs } from "@/lib/jobs/sync-batch";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabasePublicClient } from "@/lib/supabase/public";

const JOB_COLUMNS =
  "id, title, department, location_name, workplace_type, experience_level, salary_range, apply_url, posted_at";
// The job sync stores at most 150 roles per listing, so one bounded read returns every stored role.
const MAX_JOBS = 500;
// Cloud Run only guarantees CPU while the request is open, so the live fetch must finish (or abort) inside it.
const LIVE_FETCH_TIMEOUT_MS = 8_000;
const MINUTE = 60_000;

const liveRefresh = new RefreshGate({
  successTtlMs: 6 * 60 * MINUTE,
  baseRetryMs: MINUTE,
  maxRetryMs: 6 * 60 * MINUTE,
  maxEntries: 5_000,
});

const paramsSchema = z.object({ id: z.string().uuid() });

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

/** Fetches the owner listing's ATS board and stores it through `sync_listing_jobs`, like the scheduled sync. */
async function refreshFromBoard(ownerId: string): Promise<boolean> {
  const admin = createSupabaseAdminClient();
  const { data: owner, error } = await admin
    .from("listings")
    .select("id, tenant_id, title, city, country_code, careers_url, website, domain_id")
    .eq("id", ownerId)
    .eq("status", "published")
    .maybeSingle();
  if (error || !owner) return false;

  const signal = AbortSignal.timeout(LIVE_FETCH_TIMEOUT_MS);
  const result = await syncListingJobs(admin, owner, {
    ownsBoard: true,
    loadBoardJobs: async (board) => {
      try {
        return await fetchJobs(board, {
          signal,
          city: owner.city ?? undefined,
          country: owner.country_code ?? undefined,
        });
      } catch (err) {
        // A board that no longer exists has no roles; only transient errors should be retried.
        if (err instanceof Error && /returned 404\b/.test(err.message)) return [];
        throw err;
      }
    },
  });
  if (!result.synced) console.warn(`Live job refresh failed for ${ownerId}:`, result.errorMessage);
  return result.synced;
}

/**
 * Stored open roles for a company listing. Roles are written by the job sync; when several listings of a company
 * in one hub share an ATS board, the sync stores the roles once on the owning listing, so the other listings read
 * them from there. When the owner has no stored roles yet, its board is fetched live (bounded to the request) and
 * stored through the same sync path, throttled per instance by `liveRefresh`.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const parsed = paramsSchema.safeParse(await params);
  if (!parsed.success) return NextResponse.json({ error: "Invalid company id." }, { status: 400 });

  const supabase = createSupabasePublicClient();
  const { data: listing, error: listingError } = await supabase
    .from("listings")
    .select("id, domain_id, careers_url, created_at, company_type, latitude, longitude")
    .eq("id", parsed.data.id)
    .eq("status", "published")
    .maybeSingle();
  if (listingError) {
    console.error("Company jobs listing error:", listingError);
    return NextResponse.json({ error: "Could not load roles." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
  if (!listing) return NextResponse.json({ error: "Company not found." }, { status: 404 });

  let ownerId = listing.id;
  const board = detectBoard(listing.careers_url);
  if (board && listing.domain_id) {
    const { data: siblings, error } = await supabase
      .from("listings")
      .select("id, careers_url, created_at, company_type, latitude, longitude")
      .eq("domain_id", listing.domain_id)
      .eq("status", "published")
      .ilike("careers_url", `%${escapeLike(board.token)}%`)
      .limit(200);
    if (!error && siblings) ownerId = findBoardOwner(board, siblings) ?? listing.id;
  }

  const readRoles = (client = supabase) =>
    client
      .from("company_jobs")
      .select(JOB_COLUMNS)
      .eq("listing_id", ownerId)
      .eq("is_active", true)
      .order("posted_at", { ascending: false })
      .order("id")
      .limit(MAX_JOBS);

  let { data: jobs, error } = await readRoles();
  if (error) {
    console.error("Company jobs error:", error);
    return NextResponse.json({ error: "Could not load roles." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }

  // Unavailable means the board could not be read right now; the client shows that instead of "no roles".
  let refresh: "unavailable" | null = null;
  if ((jobs ?? []).length === 0 && board && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const outcome = await liveRefresh.run(ownerId, () => refreshFromBoard(ownerId));
    if (outcome === "refreshed" || outcome === "fresh") {
      // The cached empty read predates the live sync, so read the stored roles uncached.
      ({ data: jobs, error } = await readRoles(createSupabasePublicClient({ revalidate: false })));
      if (error) {
        console.error("Company jobs error:", error);
        return NextResponse.json({ error: "Could not load roles." }, { status: 500, headers: { "Cache-Control": "no-store" } });
      }
    } else if (outcome === "failed" || outcome === "retry-later") {
      refresh = "unavailable";
    }
  }

  const roles = jobs ?? [];
  return NextResponse.json(
    { jobs: roles, allJobs: roles, total: roles.length, sharedFrom: ownerId === listing.id ? null : ownerId, refresh },
    { headers: { "Cache-Control": refresh ? "no-store" : "public, s-maxage=300, stale-while-revalidate=600" } },
  );
}
