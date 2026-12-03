import { domainToASCII } from "node:url";

const MAX_IMAGE_BYTES = 256 * 1024;
const MAX_CACHE_BYTES = 16 * 1024 * 1024;
const MAX_CACHE_ENTRIES = 1000;
const MAX_ACTIVE_REQUESTS = 16;
const MAX_WAITING_REQUESTS = 200;

export type CompanyLogoResult =
  | { kind: "image"; bytes: Uint8Array; contentType: string }
  | { kind: "missing" }
  | { kind: "unavailable" };

type CacheEntry = { result: CompanyLogoResult; expiresAt: number; bytes: number };

export function normalizeLogoDomain(value: string): string | null {
  const input = value.trim().toLowerCase();
  if (/[\/\\:@?#%\s\u0000-\u001f\u007f]/u.test(input)) return null;
  const domain = domainToASCII(input).replace(/\.$/, "");
  const label = "[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?";
  return domain.length <= 253 && new RegExp(`^(?:${label}\\.)+${label}$`).test(domain) ? domain : null;
}

export function logoImageType(bytes: Uint8Array): string | null {
  if (bytes.length < 16) return null;
  if (bytes[0] === 0 && bytes[1] === 0 && bytes[2] === 1 && bytes[3] === 0) return "image/x-icon";
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value)) return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  const header = String.fromCharCode(...bytes.slice(0, 12));
  if (header.startsWith("GIF87a") || header.startsWith("GIF89a")) return "image/gif";
  if (header.startsWith("RIFF") && header.slice(8, 12) === "WEBP") return "image/webp";
  return null;
}

async function readImage(response: Response): Promise<Uint8Array | null> {
  const length = Number(response.headers.get("content-length"));
  if (length > MAX_IMAGE_BYTES) {
    await response.body?.cancel();
    return null;
  }
  if (!response.body) return null;

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_IMAGE_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export class CompanyLogoService {
  private cache = new Map<string, CacheEntry>();
  private pending = new Map<string, Promise<CompanyLogoResult>>();
  private cacheBytes = 0;
  private active = 0;
  private waiting: Array<() => void> = [];
  private readonly request: typeof fetch;

  constructor(request: typeof fetch = fetch) {
    this.request = request;
  }

  async get(domain: string): Promise<CompanyLogoResult> {
    const cached = this.cache.get(domain);
    if (cached) {
      this.cache.delete(domain);
      if (cached.expiresAt > Date.now()) {
        this.cache.set(domain, cached);
        return cached.result;
      }
      this.cacheBytes -= cached.bytes;
    }

    const existing = this.pending.get(domain);
    if (existing) return existing;

    const pending = this.load(domain).then((result) => {
      const bytes = result.kind === "image" ? result.bytes.byteLength : 0;
      const ttl = result.kind === "image" ? 7 * 86400_000 : result.kind === "missing" ? 3600_000 : 30_000;
      while (this.cache.size >= MAX_CACHE_ENTRIES || this.cacheBytes + bytes > MAX_CACHE_BYTES) {
        const oldestKey = this.cache.keys().next().value;
        if (!oldestKey) break;
        const oldest = this.cache.get(oldestKey);
        if (oldest) this.cacheBytes -= oldest.bytes;
        this.cache.delete(oldestKey);
      }
      this.cache.set(domain, { result, expiresAt: Date.now() + ttl, bytes });
      this.cacheBytes += bytes;
      return result;
    });
    this.pending.set(domain, pending);
    try {
      return await pending;
    } finally {
      this.pending.delete(domain);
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

  private async fetchFromProvider(url: string, domain: string): Promise<CompanyLogoResult> {
    try {
      const response = await this.request(url, {
        signal: AbortSignal.timeout(5000),
        redirect: "follow",
        headers: { Accept: "image/*" },
        cache: "no-store",
      });
      if (response.status === 404) {
        await response.body?.cancel();
        return { kind: "missing" };
      }
      if (!response.ok) {
        await response.body?.cancel();
        return { kind: "unavailable" };
      }
      const bytes = await readImage(response);
      const contentType = bytes && logoImageType(bytes);
      if (!bytes || !contentType) {
        return { kind: "unavailable" };
      }
      return { kind: "image", bytes, contentType };
    } catch (error) {
      console.warn("[company-logo] Provider request failed.", {
        domain,
        error: error instanceof Error ? error.message : String(error),
      });
      return { kind: "unavailable" };
    }
  }

  private async load(domain: string): Promise<CompanyLogoResult> {
    if (!await this.acquire()) {
      console.warn("[company-logo] Provider request queue is full.");
      return { kind: "unavailable" };
    }

    try {
      // Try crisp 128px Google S2 favicon first, then fall back to DuckDuckGo ip3 icon.
      const primary = await this.fetchFromProvider(
        `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`,
        domain,
      );
      if (primary.kind === "image") return primary;

      const secondary = await this.fetchFromProvider(
        `https://icons.duckduckgo.com/ip3/${encodeURIComponent(domain)}.ico`,
        domain,
      );
      if (secondary.kind === "image") return secondary;

      return primary.kind === "missing" && secondary.kind === "missing"
        ? { kind: "missing" }
        : { kind: "unavailable" };
    } finally {
      this.release();
    }
  }
}

export const companyLogoService = new CompanyLogoService();
