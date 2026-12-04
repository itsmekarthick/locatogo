"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { hubUrl, type HubFilters } from "@/lib/atlas/hub-params";
import { EMPTY_FACETS, hasJobFilters, type JobFacets } from "@/lib/jobs/taxonomy";

const cache = new Map<string, JobFacets>();
const CACHE_LIMIT = 60;

/**
 * Role counts per filter option for the hub's filtered companies, answered by the server. The previous answer stays on
 * screen while loading; `ready` tells whether the counts shown answer the current filters.
 */
export function useJobFacets(filters: HubFilters) {
  // Hiring does not change role counts: only hiring companies have roles.
  const url = useMemo(() => hubUrl("facets", { ...filters, hiring: false }), [filters]);
  const [fetched, setFetched] = useState<{ url: string | null; facets: JobFacets }>({ url: null, facets: EMPTY_FACETS });
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => {
    setFailedUrl(null);
    setAttempt((value) => value + 1);
  }, []);

  const cached = cache.get(url);

  useEffect(() => {
    if (cache.has(url)) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error(`Filter counts request failed (${response.status}).`);
        const facets = (await response.json()) as JobFacets;
        if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value as string);
        cache.set(url, facets);
        setFetched({ url, facets });
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error("Could not load job filter counts:", error);
        setFailedUrl(url);
      }
    }, 120);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [url, attempt]);

  const facets = cached ?? fetched.facets;
  const ready = Boolean(cached) || fetched.url === url;
  const failed = failedUrl === url && !ready;

  return {
    facets,
    loading: !ready && !failed,
    failed,
    retry,
    active: hasJobFilters({ levels: filters.levels, workModes: filters.workModes, categories: filters.categories, freshers: filters.freshers }),
    /** True when the facets on screen answer the current filters. */
    ready,
  };
}
