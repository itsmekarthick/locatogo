import { detectRasterImageType, readBoundedImage } from "./image-bytes";

const MAX_COVER_BYTES = 2 * 1024 * 1024;
const MAX_HTML_BYTES = 128 * 1024;
const MAX_CACHE_BYTES = 24 * 1024 * 1024;
const MAX_CACHE_ENTRIES = 400;
const MAX_ACTIVE_REQUESTS = 12;
const MAX_WAITING_REQUESTS = 150;

export type CoverSource = "listing-media" | "google-places" | "wikipedia" | "website-og";

export type CompanyCoverInput = {
  id: string;
  title: string;
  city?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  website?: string | null;
  coverUrl?: string | null;
};

export type CompanyCoverResult =
  | { kind: "image"; bytes: Uint8Array; contentType: string; source: CoverSource }
  | { kind: "missing" }
  | { kind: "unavailable" };

type CacheEntry = { result: CompanyCoverResult; expiresAt: number; bytes: number };

const PRIVATE_HOST_RE = /^(?:localhost|.*\.local|.*\.internal|.*\.localhost)$/i;
const PRIVATE_IPV4_RE = /^(?:127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(?:1[6-9]|2\d|3[01])\.)/;

/** Checks whether a URL is an HTTPS/HTTP public host URL safe to fetch server-side. */
export function isSafePublicHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  let parsed: URL;
  try {
    parsed = new URL(value.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  if (parsed.username || parsed.password) return null;

  const host = parsed.hostname.toLowerCase();
  if (!host || host.includes(":") || PRIVATE_HOST_RE.test(host) || PRIVATE_IPV4_RE.test(host)) {
    return null;
  }
  return parsed.toString();
}

const ICON_URL_RE = /(?:favicon|apple-touch-icon|\/icon\.|\.(?:ico|svg)(?:$|[?#]))/i;
const META_IMAGE_PATTERNS = [
  /<meta[^>]+(?:property|name)=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/gi,
  /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']og:image(?::secure_url)?["']/gi,
  /<meta[^>]+(?:property|name)=["']twitter:image(?::src)?["'][^>]+content=["']([^"']+)["']/gi,
  /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']twitter:image(?::src)?["']/gi,
];

/** Extracts the first safe non-icon OpenGraph or Twitter banner URL from an HTML snippet. */
export function extractMetaImageUrl(html: string, baseUrl: string): string | null {
  for (const pattern of META_IMAGE_PATTERNS) {
    pattern.lastIndex = 0;
    for (const match of html.matchAll(pattern)) {
      const raw = match[1]?.trim();
      if (!raw || ICON_URL_RE.test(raw)) continue;
      try {
        const resolved = new URL(raw, baseUrl).toString();
        const safe = isSafePublicHttpUrl(resolved);
        if (safe && !ICON_URL_RE.test(safe)) return safe;
      } catch {
        // Ignore malformed meta image attributes.
      }
    }
  }
  return null;
}

async function readBoundedText(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (total < maxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.byteLength;
    }
    await reader.cancel();
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(Math.min(total, maxBytes));
  let offset = 0;
  for (const chunk of chunks) {
    const remaining = merged.length - offset;
    if (remaining <= 0) break;
    const slice = chunk.byteLength > remaining ? chunk.subarray(0, remaining) : chunk;
    merged.set(slice, offset);
    offset += slice.byteLength;
  }
  return new TextDecoder().decode(merged);
}

/** Resolves and downloads a company cover photo from Places, Wikimedia, or website banners. */
export class CompanyCoverService {
  private cache = new Map<string, CacheEntry>();
  private pending = new Map<string, Promise<CompanyCoverResult>>();
  private cacheBytes = 0;
  private active = 0;
  private waiting: Array<() => void> = [];
  private readonly request: typeof fetch;
  private readonly apiKeyProvider: () => string | undefined;

  constructor(
    request: typeof fetch = fetch,
    apiKeyProvider: () => string | undefined = () =>
      process.env.GOOGLE_PLACES_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY,
  ) {
    this.request = request;
    this.apiKeyProvider = apiKeyProvider;
  }

  async get(company: CompanyCoverInput): Promise<CompanyCoverResult> {
    const cacheKey = company.id;
    const cached = this.cache.get(cacheKey);
    if (cached) {
      this.cache.delete(cacheKey);
      if (cached.expiresAt > Date.now()) {
        this.cache.set(cacheKey, cached);
        return cached.result;
      }
      this.cacheBytes -= cached.bytes;
    }

    const existing = this.pending.get(cacheKey);
    if (existing) return existing;

    const pending = this.load(company).then((result) => {
      const bytes = result.kind === "image" ? result.bytes.byteLength : 0;
      const ttl = result.kind === "image" ? 7 * 86400_000 : result.kind === "missing" ? 6 * 3600_000 : 60_000;
      while (this.cache.size >= MAX_CACHE_ENTRIES || this.cacheBytes + bytes > MAX_CACHE_BYTES) {
        const oldestKey = this.cache.keys().next().value;
        if (!oldestKey) break;
        const oldest = this.cache.get(oldestKey);
        if (oldest) this.cacheBytes -= oldest.bytes;
        this.cache.delete(oldestKey);
      }
      this.cache.set(cacheKey, { result, expiresAt: Date.now() + ttl, bytes });
      this.cacheBytes += bytes;
      return result;
    });
    this.pending.set(cacheKey, pending);
    try {
      return await pending;
    } finally {
      this.pending.delete(cacheKey);
    }
  }

  private async acquire(): Promise<boolean> {
    if (this.active < MAX_ACTIVE_REQUESTS) {
      this.active += 1;
      return true;
    }
    if (this.waiting.length >= MAX_WAITING_REQUESTS) return false;
    await new Promise<void>((resolve) => this.waiting.push(resolve));
    return true;
  }

  private release() {
    const next = this.waiting.shift();
    if (next) next();
    else this.active -= 1;
  }

  private async fetchRaster(
    url: string,
    source: CoverSource,
    headers: Record<string, string> = { Accept: "image/*" },
  ): Promise<CompanyCoverResult | null> {
    try {
      const response = await this.request(url, {
        signal: AbortSignal.timeout(6000),
        redirect: "follow",
        headers,
        cache: "no-store",
      });
      if (!response.ok) {
        await response.body?.cancel();
        return null;
      }
      const bytes = await readBoundedImage(response, MAX_COVER_BYTES);
      const contentType = bytes && detectRasterImageType(bytes);
      if (!bytes || !contentType || contentType === "image/x-icon") return null;
      return { kind: "image", bytes, contentType, source };
    } catch {
      return null;
    }
  }

  private async loadFromGooglePlaces(company: CompanyCoverInput): Promise<CompanyCoverResult | null> {
    const apiKey = this.apiKeyProvider()?.trim();
    if (!apiKey) return null;

    try {
      const textQuery = [company.title, company.city].filter(Boolean).join(" ").trim();
      const body: Record<string, unknown> = { textQuery, maxResultCount: 3 };
      if (typeof company.latitude === "number" && typeof company.longitude === "number") {
        body.locationBias = {
          circle: {
            center: { latitude: company.latitude, longitude: company.longitude },
            radius: 10000.0,
          },
        };
      }

      const searchRes = await this.request("https://places.googleapis.com/v1/places:searchText", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": apiKey,
          "X-Goog-FieldMask": "places.id,places.photos",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(5000),
        cache: "no-store",
      });
      if (!searchRes.ok) {
        await searchRes.body?.cancel();
        return null;
      }
      const data = (await searchRes.json()) as { places?: Array<{ photos?: Array<{ name?: string }> }> };
      const photoName = data.places?.find((place) => place.photos?.length)?.photos?.[0]?.name;
      if (!photoName) return null;

      return await this.fetchRaster(
        `https://places.googleapis.com/v1/${photoName}/media?maxWidthPx=1200&maxHeightPx=720`,
        "google-places",
        { Accept: "image/*", "X-Goog-Api-Key": apiKey },
      );
    } catch {
      return null;
    }
  }

  private async loadFromWikipedia(company: CompanyCoverInput): Promise<CompanyCoverResult | null> {
    const candidates = Array.from(
      new Set([company.title.trim(), [company.title.trim(), company.city?.trim()].filter(Boolean).join(" ")]),
    ).filter(Boolean);

    for (const candidate of candidates) {
      try {
        const res = await this.request(
          `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(candidate)}&prop=pageimages&pithumbsize=1200&redirects=1&format=json`,
          {
            signal: AbortSignal.timeout(4000),
            headers: { Accept: "application/json", "User-Agent": "LocaToGo-Tech-Atlas/1.0" },
            cache: "no-store",
          },
        );
        if (!res.ok) continue;
        const data = (await res.json()) as { query?: { pages?: Record<string, { thumbnail?: { source?: string } }> } };
        const page = data.query?.pages ? Object.values(data.query.pages)[0] : undefined;
        const thumb = page?.thumbnail?.source;
        if (!thumb || /\.svg(?:\?|$)|\.svg\.png/i.test(thumb) || /\blogo\b/i.test(thumb)) continue;
        const safeThumb = isSafePublicHttpUrl(thumb);
        if (!safeThumb) continue;

        const img = await this.fetchRaster(safeThumb, "wikipedia");
        if (img) return img;
      } catch {
        // Continue to next candidate.
      }
    }
    return null;
  }

  private async loadFromWebsiteBanner(website: string | null | undefined): Promise<CompanyCoverResult | null> {
    const safeUrl = isSafePublicHttpUrl(website);
    if (!safeUrl) return null;

    try {
      const res = await this.request(safeUrl, {
        signal: AbortSignal.timeout(4500),
        redirect: "follow",
        headers: { Accept: "text/html,application/xhtml+xml", "User-Agent": "Mozilla/5.0 (compatible; LocaToGoBot/1.0)" },
        cache: "no-store",
      });
      if (!res.ok) {
        await res.body?.cancel();
        return null;
      }
      const html = await readBoundedText(res, MAX_HTML_BYTES);
      const imageUrl = extractMetaImageUrl(html, res.url || safeUrl);
      if (!imageUrl) return null;
      return await this.fetchRaster(imageUrl, "website-og");
    } catch {
      return null;
    }
  }

  private async load(company: CompanyCoverInput): Promise<CompanyCoverResult> {
    if (!(await this.acquire())) return { kind: "unavailable" };

    try {
      const storedUrl = isSafePublicHttpUrl(company.coverUrl);
      if (storedUrl) {
        const stored = await this.fetchRaster(storedUrl, "listing-media");
        if (stored) return stored;
      }

      const fromPlaces = await this.loadFromGooglePlaces(company);
      if (fromPlaces) return fromPlaces;

      const fromWiki = await this.loadFromWikipedia(company);
      if (fromWiki) return fromWiki;

      const fromWebsite = await this.loadFromWebsiteBanner(company.website);
      if (fromWebsite) return fromWebsite;

      return { kind: "missing" };
    } finally {
      this.release();
    }
  }
}

export const companyCoverService = new CompanyCoverService();
