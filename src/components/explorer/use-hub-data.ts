"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { HubCompany, MapFeature, MapPin } from "@/lib/atlas/hub-model";
import { hubUrl, SUMMARY_URL, type HubFilters, type HubInitialData, type HubStatsResponse } from "@/lib/atlas/hub-params";

// Client side of the hub engine. Responses are cached by URL (filters are serialized in a fixed order), the previous
// answer of the same hub stays on screen while the next one loads, and a server-rendered first answer can be seeded so
// nothing is fetched on first paint.
//
// Versioning: every hub answer carries the `version` of the server dataset it came from (a hash of the hub's companies,
// their job counts and positions). After a job sync the data — and so the version — changes. The client notices in
// three places: the one-time check of the server-rendered seed (`useSeedCheck`), a list page whose version differs
// from the first page, and a 409 for cluster members. Each drops the hub's cached answers and loads them again.

const RESPONSE_LIMIT = 300;
/** Answers older than this are asked for again, so a tab left open picks up new syncs. */
const RESPONSE_TTL_MS = 5 * 60_000;
const responses = new Map<string, { at: number; data: unknown }>();
const inFlight = new Map<string, Promise<unknown>>();
/** Server-rendered answers found to be stale; they are fetched again instead of read from the seed. */
const discarded = new Set<string>();

export class HubRequestError extends Error {
  constructor(readonly status: number) {
    super(`Hub request failed (${status}).`);
  }
}

function remember(url: string, data: unknown) {
  responses.delete(url);
  responses.set(url, { at: Date.now(), data });
  if (responses.size > RESPONSE_LIMIT) responses.delete(responses.keys().next().value as string);
}

export function seedHubResponse(url: string, data: unknown) {
  if (!responses.has(url)) remember(url, data);
}

export function peekHubResponse<T>(url: string): T | undefined {
  return responses.get(url)?.data as T | undefined;
}

/** True if the cached answer is recent enough to use without asking the server again. */
function isFresh(url: string) {
  const entry = responses.get(url);
  return entry !== undefined && Date.now() - entry.at <= RESPONSE_TTL_MS;
}

/** Fetches a hub projection once per URL; callers that abort only stop waiting, other callers still get the answer. */
export function fetchHub<T>(url: string, signal?: AbortSignal): Promise<T> {
  if (isFresh(url)) return Promise.resolve(peekHubResponse<T>(url) as T);
  let request = inFlight.get(url) as Promise<T> | undefined;
  if (!request) {
    request = fetch(url).then(async (response) => {
      if (!response.ok) throw new HubRequestError(response.status);
      const data = (await response.json()) as T;
      remember(url, data);
      return data;
    }).finally(() => inFlight.delete(url));
    inFlight.set(url, request);
  }
  if (!signal) return request;
  return new Promise<T>((resolve, reject) => {
    const abort = () => reject(new DOMException("Aborted", "AbortError"));
    if (signal.aborted) return abort();
    signal.addEventListener("abort", abort, { once: true });
    request!.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
  });
}

/** The hub an answer belongs to; a previous answer is only shown while loading if it describes the same hub. */
const hubOf = (url: string | null) => (url ? new URL(url, "http://hub.local").searchParams.get("hub") : null);

/** Drops every cached and seeded answer of a hub (and the all-hub summary) so the next reads load the new data. */
export function forgetHubAnswers(hub: string, seed?: HubSeed) {
  const affected = (url: string) => url === SUMMARY_URL || hubOf(url) === hub;
  for (const url of [...responses.keys()]) if (affected(url)) responses.delete(url);
  for (const url of seed?.keys() ?? []) if (affected(url)) discarded.add(url);
  generation += 1;
  for (const listener of listeners) listener();
}

/** Bumped whenever answers are forgotten, so every mounted resource reloads what it lost. */
let generation = 0;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const getGeneration = () => generation;
const useHubGeneration = () => useSyncExternalStore(subscribe, getGeneration, getGeneration);

/**
 * Server-rendered answers can be older than the live data: hub pages are prerendered at build time and regenerated per
 * Cloud Run instance. Once after hydration the seeded stats are compared with a live answer; if the version differs,
 * `onChanged` runs (it should call `forgetHubAnswers`) and the live stats are kept.
 */
export function useSeedCheck(initial: HubInitialData | null | undefined, onChanged: () => void) {
  const onChangedRef = useRef(onChanged);
  useEffect(() => {
    onChangedRef.current = onChanged;
  });
  useEffect(() => {
    if (!initial) return;
    const url = hubUrl("stats", initial.filters);
    const controller = new AbortController();
    fetch(url, { cache: "no-store", signal: controller.signal })
      .then((response) => (response.ok ? (response.json() as Promise<HubStatsResponse>) : null))
      .then((live) => {
        if (!live || live.version === initial.stats.version) return;
        onChangedRef.current();
        remember(url, live);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [initial]);
}

/** One hub projection. `data` keeps the last answer of the same hub during loading; `ready` says it answers the current URL. */
export function useHubResource<T>(url: string | null, { delayMs = 0, seed }: { delayMs?: number; seed?: HubSeed } = {}) {
  const generation = useHubGeneration();
  const read = (key: string | null) =>
    key ? peekHubResponse<T>(key) ?? (discarded.has(key) ? undefined : (seed?.get(key) as T | undefined)) : undefined;
  const [state, setState] = useState<{ url: string | null; data: T | undefined }>(() => ({ url, data: read(url) }));
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const cached = read(url);

  useEffect(() => {
    // A stale cached answer stays on screen while it is refreshed.
    if (!url || isFresh(url)) return;
    const seeded = discarded.has(url) || peekHubResponse(url) !== undefined ? undefined : seed?.get(url);
    if (seeded !== undefined) {
      seedHubResponse(url, seeded);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetchHub<T>(url, controller.signal)
        .then((data) => setState({ url, data }))
        .catch((error) => {
          if (controller.signal.aborted) return;
          console.error("Hub request failed:", error);
          setFailedUrl(url);
        });
    }, delayMs);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [url, attempt, delayMs, seed, generation]);

  const retry = useCallback(() => {
    setFailedUrl(null);
    setAttempt((value) => value + 1);
  }, []);

  const ready = cached !== undefined;
  return {
    data: cached ?? (hubOf(state.url) === hubOf(url) ? state.data : undefined),
    ready,
    failed: !ready && failedUrl === url && url !== null,
    retry,
  };
}

export type { HubStatsResponse, HubPageResponse } from "@/lib/atlas/hub-params";
import type { HubPageResponse } from "@/lib/atlas/hub-params";

/** The sorted companies of a hub, loaded page by page as the list scrolls. Restarts if the data changes underneath. */
export function useHubList(filters: HubFilters, sort: string, pageSize = 50, seed?: HubSeed) {
  const pageUrl = useCallback(
    (page: number, version?: string) =>
      hubUrl("list", filters, { sort, offset: page * pageSize, limit: pageSize, ...(version ? { v: version } : {}) }),
    [filters, sort, pageSize],
  );
  const firstUrl = pageUrl(0);
  const first = useHubResource<HubPageResponse>(firstUrl, { seed });
  const [extra, setExtra] = useState<{ firstUrl: string; version: string; pages: HubCompany[][] }>({ firstUrl, version: "", pages: [] });
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);
  const loadingRef = useRef(false);

  const { data: firstPage, ready: firstReady, retry: retryFirst } = first;
  // Later pages only extend the first page they were loaded for (same filters and same dataset version).
  const pages = useMemo(
    () => (extra.firstUrl === firstUrl && extra.version === firstPage?.version ? extra.pages : []),
    [extra, firstUrl, firstPage?.version],
  );
  const items = useMemo(() => (firstPage ? [firstPage.items, ...pages].flat() : []), [firstPage, pages]);
  const total = firstPage?.total ?? 0;

  const loadMore = useCallback(() => {
    if (!firstReady || !firstPage || loadingRef.current || items.length >= total) return;
    loadingRef.current = true;
    setLoadingMore(true);
    setMoreFailed(false);
    const nextPage = pages.length + 1;
    const version = firstPage.version;
    fetchHub<HubPageResponse>(pageUrl(nextPage, version))
      .then((page) => {
        if (page.version !== version) {
          // The dataset changed between pages; drop the stale first page so the list restarts consistently.
          responses.delete(firstUrl);
          discarded.add(firstUrl);
          setExtra({ firstUrl: "", version: "", pages: [] });
          retryFirst();
          return;
        }
        setExtra((current) => {
          const sameChain = current.firstUrl === firstUrl && current.version === version;
          const pages = sameChain ? current.pages : [];
          return { firstUrl, version, pages: pages.length === nextPage - 1 ? [...pages, page.items] : pages };
        });
      })
      .catch((error) => {
        console.error("Could not load more companies:", error);
        setMoreFailed(true);
      })
      .finally(() => {
        loadingRef.current = false;
        setLoadingMore(false);
      });
  }, [firstReady, retryFirst, firstPage, items.length, total, pages.length, pageUrl, firstUrl]);

  return {
    items: first.ready ? items : firstPage?.items ?? [],
    total,
    ready: first.ready,
    failed: first.failed,
    retry: first.retry,
    loadingMore,
    moreFailed,
    loadMore,
  };
}

export type { ClusterBox } from "@/lib/atlas/hub-params";
import type { ClusterBox } from "@/lib/atlas/hub-params";

/** Where the map's clusters come from: an exact server projection of the hub, or a local index for small sets. */
export type ClusterSource = {
  /** Changes whenever the features for the same box and zoom would change. */
  key: string;
  peek(bbox: ClusterBox, zoom: number): MapFeature[] | undefined;
  load(bbox: ClusterBox, zoom: number, signal: AbortSignal): Promise<MapFeature[]>;
  leaves(clusterId: number, offset: number, limit: number): Promise<{ total: number; items: Pick<MapPin, "id" | "title">[] }>;
};

/** Widens a viewport to whole map tiles plus a margin, so small pans reuse an answer and URLs repeat across users. */
export function snapClusterBox([west, south, east, north]: ClusterBox, zoom: number): ClusterBox {
  const step = 360 / 2 ** Math.max(0, Math.min(22, zoom));
  const marginX = Math.max(step, (east - west) / 2);
  const marginY = Math.max(step / 2, (north - south) / 2);
  const snap = (value: number, direction: "down" | "up", unit: number) =>
    (direction === "down" ? Math.floor(value / unit) : Math.ceil(value / unit)) * unit;
  return [
    Math.max(-180, snap(west - marginX, "down", step)),
    Math.max(-85, snap(south - marginY, "down", step / 2)),
    Math.min(180, snap(east + marginX, "up", step)),
    Math.min(85, snap(north + marginY, "up", step / 2)),
  ].map((value) => Math.round(value * 1e6) / 1e6) as ClusterBox;
}

const contains = (outer: ClusterBox, inner: ClusterBox) =>
  outer[0] <= inner[0] && outer[1] <= inner[1] && outer[2] >= inner[2] && outer[3] >= inner[3];

type AnsweredBox = { box: ClusterBox; zoom: number; features: MapFeature[] };

/** Server-rendered answers by URL. Kept per explorer instead of in the shared cache, which also exists during SSR. */
export type HubSeed = ReadonlyMap<string, unknown>;

export function hubSeed(initial: HubInitialData | null | undefined): HubSeed {
  const seed = new Map<string, unknown>();
  if (!initial) return seed;
  const { filters, summary, stats, list } = initial;
  if (summary) seed.set(SUMMARY_URL, summary);
  seed.set(hubUrl("stats", filters), stats);
  seed.set(hubUrl("list", filters, { sort: list.sort, offset: 0, limit: list.limit }), list.page);
  return seed;
}

/**
 * Clusters of every company matching the filters, computed by the server for the requested map area. Answers are
 * kept per area so panning inside an answered area and zooming back need no request.
 */
export function createHubClusterSource(
  filters: HubFilters,
  initial?: HubInitialData["clusters"],
  onStale?: () => void,
): ClusterSource {
  const key = hubUrl("clusters", filters);
  const answered: AnsweredBox[] = initial ? [{ box: initial.box, zoom: initial.zoom, features: initial.features }] : [];
  let version: string | undefined = initial?.version;
  const urlFor = (box: ClusterBox, zoom: number) =>
    hubUrl("clusters", filters, { west: box[0], south: box[1], east: box[2], north: box[3], zoom, v: version });
  const keep = (box: ClusterBox, zoom: number, features: MapFeature[]) => {
    answered.unshift({ box, zoom, features });
    if (answered.length > 24) answered.pop();
    return features;
  };

  return {
    key,
    peek(bbox, zoom) {
      const hit = answered.find((entry) => entry.zoom === zoom && contains(entry.box, bbox));
      if (hit) return hit.features;
      const box = snapClusterBox(bbox, zoom);
      const url = urlFor(box, zoom);
      const cached = isFresh(url) ? peekHubResponse<{ version: string; features: MapFeature[] }>(url) : undefined;
      if (!cached || (version && cached.version !== version)) return undefined;
      version = cached.version;
      return keep(box, zoom, cached.features);
    },
    async load(bbox, zoom, signal) {
      const box = snapClusterBox(bbox, zoom);
      const data = await fetchHub<{ version: string; features: MapFeature[] }>(urlFor(box, zoom), signal);
      if (version && data.version !== version) {
        // Areas answered earlier came from another dataset; their cluster ids and counts no longer fit together.
        answered.length = 0;
        onStale?.();
      }
      version = data.version;
      return keep(box, zoom, data.features);
    },
    async leaves(clusterId, offset, limit) {
      try {
        // Cluster ids only mean something within the dataset that produced them; the server answers 409 otherwise.
        return await fetchHub(hubUrl("leaves", filters, { cluster: clusterId, offset, limit, v: version }));
      } catch (error) {
        if (error instanceof HubRequestError && error.status === 409) onStale?.();
        throw error;
      }
    },
  };
}
