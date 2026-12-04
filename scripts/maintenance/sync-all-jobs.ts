import { createClient } from "@supabase/supabase-js";
import * as fs from "fs";
import { boardKey, detectBoard, selectBoardOwners, type Board, type ExternalJob } from "../../src/lib/jobs/boards";
import { fetchJobs } from "../../src/lib/jobs/providers";
import { syncListingJobs, type SyncableCompany } from "../../src/lib/jobs/sync-batch";

const env: Record<string, string> = { ...process.env } as Record<string, string>;
const envFile = fs.existsSync(".env.local") ? ".env.local" : (fs.existsSync(".env") ? ".env" : null);
if (envFile) {
  fs.readFileSync(envFile, "utf8")
    .split(/\r?\n/)
    .forEach((line) => {
      const m = line.match(/^\s*([\w_]+)\s*=\s*(.*)\s*$/);
      if (m) {
        let v = m[2].trim();
        if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
          v = v.slice(1, -1);
        }
        env[m[1]] = v;
      }
    });
}

const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL || "", env.SUPABASE_SERVICE_ROLE_KEY || "", {
  auth: { autoRefreshToken: false, persistSession: false },
});

const MAX_JOBS_PER_COMPANY = 150;

export async function runJobSync(countryCodeOverride?: string) {
  const countryCode = (countryCodeOverride ?? process.env.SYNC_COUNTRY_CODE)?.trim().toUpperCase();
  console.log("===============================================================");
  console.log(`🔄 STARTING AUTOMATED ${countryCode || "GLOBAL"} JOB SYNC & STALE PRUNING`);
  console.log("===============================================================\n");

  const startTime = Date.now();
  const allCompanies: SyncableCompany[] = [];
  const PAGE_SIZE = 1000;
  let lastId: string | null = null;

  // Keyset paging keeps the sweep complete even while listings change underneath it.
  while (true) {
    let query = supabase
      .from("listings")
      .select("id, tenant_id, title, city, country_code, careers_url, website, domain_id, created_at, company_type, latitude, longitude")
      .eq("status", "published")
      .not("careers_url", "is", null)
      .order("id")
      .limit(PAGE_SIZE);
    if (countryCode) query = query.eq("country_code", countryCode);
    if (lastId) query = query.gt("id", lastId);

    const { data, error } = await query;
    if (error || !data) {
      throw new Error(`Failed to load companies: ${error?.message || "no data"}`);
    }

    allCompanies.push(...data);
    if (data.length < PAGE_SIZE) break;
    lastId = data[data.length - 1].id;
  }

  const syncCandidates = allCompanies.filter((c) => {
    if (detectBoard(c.careers_url)) return true;
    const careers = (c.careers_url || "").trim().replace(/\/+$/, "").toLowerCase();
    const website = (c.website || "").trim().replace(/\/+$/, "").toLowerCase();
    return Boolean(careers && careers !== website);
  });
  const atsCompanies = syncCandidates.filter((c) => detectBoard(c.careers_url));
  // A country-scoped run only sees part of a domain, so let each listing resolve its owner from the database.
  const owners = countryCode ? null : selectBoardOwners(atsCompanies);
  const boardRequests = new Map<string, Promise<ExternalJob[]>>();
  const loadBoardJobs = (board: Board, comp?: SyncableCompany) => {
    const scope = board.provider === "workday" && comp?.country_code === "IN" ? "|IN" : "";
    const key = `${boardKey(board)}${scope}`;
    let request = boardRequests.get(key);
    if (!request) {
      request = fetchJobs(board, scope ? { country: "IN" } : undefined);
      boardRequests.set(key, request);
    }
    return request;
  };
  console.log(
    `Found ${allCompanies.length} published companies with URLs (${atsCompanies.length} ATS boards, ${syncCandidates.length - atsCompanies.length} custom career pages)\n`,
  );

  let totalSynced = 0;
  let totalActiveJobs = 0;
  let totalDeactivatedJobs = 0;
  let totalFailed = 0;

  const CHUNK_SIZE = 15;
  for (let i = 0; i < syncCandidates.length; i += CHUNK_SIZE) {
    const chunk = syncCandidates.slice(i, i + CHUNK_SIZE);
    process.stdout.write(`\n[${i + 1}-${Math.min(i + CHUNK_SIZE, syncCandidates.length)}/${syncCandidates.length}] Processing batch of ${chunk.length}... `);

    const results = await Promise.all(
      chunk.map(async (comp) => {
        const isBoard = Boolean(detectBoard(comp.careers_url));
        const res = await syncListingJobs(supabase, comp, {
          maxJobs: MAX_JOBS_PER_COMPANY,
          includeCareerPage: !isBoard,
          ownsBoard: isBoard ? (owners ? owners.has(comp.id) : undefined) : true,
          loadBoardJobs,
        });
        if (!res.synced) {
          totalFailed++;
          console.warn(`\n   ⚠️ Sync error for ${comp.title}: ${res.errorMessage || "unknown"}`);
        }
        return res;
      }),
    );

    let chunkSynced = 0;
    let chunkActive = 0;
    let chunkPruned = 0;

    for (const res of results) {
      if (res.synced) {
        chunkSynced++;
        chunkActive += res.activeJobs;
        chunkPruned += res.deactivatedJobs;
      }
    }

    totalSynced += chunkSynced;
    totalActiveJobs += chunkActive;
    totalDeactivatedJobs += chunkPruned;

    console.log(`✅ ${chunkActive} active (${chunkPruned} pruned) from ${chunkSynced} successful syncs`);
  }

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log("\n===============================================================");
  console.log(`🎉 JOB SYNC COMPLETED in ${elapsed}s`);
  console.log(`🏢 Companies Updated:   ${totalSynced}/${syncCandidates.length}`);
  console.log(`💼 Active Jobs Live:    ${totalActiveJobs}`);
  console.log(`🧹 Stale Roles Pruned:  ${totalDeactivatedJobs}`);
  console.log(`❌ Failed Syncs:        ${totalFailed}`);
  console.log("===============================================================\n");
  return { synced: totalSynced, failed: totalFailed, activeJobs: totalActiveJobs };
}

const isDirectRun = process.argv[1]?.replace(/\\/g, "/").endsWith("/sync-all-jobs.ts");
if (isDirectRun) {
  runJobSync().then(
    (summary) => {
      // Individual ATS boards go down regularly; only fail the run when the database rejected writes broadly.
      if (summary.synced === 0 && summary.failed > 0) process.exitCode = 1;
    },
    (error) => {
      console.error(error);
      process.exitCode = 1;
    },
  );
}
