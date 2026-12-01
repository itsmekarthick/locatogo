import { createClient } from "@supabase/supabase-js";
import * as fs from "fs";
import { detectBoard } from "../../src/lib/jobs/providers";
import { syncListingJobs } from "../../src/lib/jobs/sync-batch";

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
  const allCompanies: Array<{
    id: string;
    tenant_id: string;
    title: string;
    city: string | null;
    country_code: string | null;
    careers_url: string | null;
    website: string | null;
  }> = [];
  let offset = 0;
  const PAGE_SIZE = 1000;

  while (true) {
    let query = supabase
      .from("listings")
      .select("id, tenant_id, title, city, country_code, careers_url, website")
      .eq("status", "published")
      .not("careers_url", "is", null)
      .order("title")
      .range(offset, offset + PAGE_SIZE - 1);
    if (countryCode) query = query.eq("country_code", countryCode);

    const { data, error } = await query;
    if (error || !data) {
      console.error("Failed to load companies:", error);
      break;
    }

    allCompanies.push(...data);
    if (data.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }

  const atsCompanies = allCompanies.filter((c) => detectBoard(c.careers_url));
  console.log(`Found ${allCompanies.length} published companies with URLs (${atsCompanies.length} with verified ATS boards)\n`);

  let totalSynced = 0;
  let totalActiveJobs = 0;
  let totalDeactivatedJobs = 0;

  const CHUNK_SIZE = 15;
  for (let i = 0; i < atsCompanies.length; i += CHUNK_SIZE) {
    const chunk = atsCompanies.slice(i, i + CHUNK_SIZE);
    process.stdout.write(`\n[${i + 1}-${Math.min(i + CHUNK_SIZE, atsCompanies.length)}/${atsCompanies.length}] Processing batch of ${chunk.length}... `);

    const results = await Promise.all(
      chunk.map(async (comp) => {
        const res = await syncListingJobs(supabase, comp, {
          maxJobs: MAX_JOBS_PER_COMPANY,
          updateLastSyncedAt: true,
        });
        if (!res.synced && res.errorMessage) {
          console.warn(`\n   ⚠️ ATS error for ${comp.title}: ${res.errorMessage}`);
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
  console.log(`🏢 Companies Updated:   ${totalSynced}/${atsCompanies.length}`);
  console.log(`💼 Active Jobs Live:    ${totalActiveJobs}`);
  console.log(`🧹 Stale Roles Pruned:  ${totalDeactivatedJobs}`);
  console.log("===============================================================\n");
}

const isDirectRun = process.argv[1]?.replace(/\\/g, "/").endsWith("/sync-all-jobs.ts");
if (isDirectRun) {
  runJobSync().catch(console.error);
}
