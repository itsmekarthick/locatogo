const SAFE_HOST_PATTERN = /^[a-z0-9.-]+(?::\d{1,5})?$/i;

function firstHeaderValue(value: string | null): string | null {
  if (!value) return null;
  const first = value.split(",")[0]?.trim();
  return first || null;
}

function isUsableHost(host: string | null): host is string {
  if (!host || !SAFE_HOST_PATTERN.test(host)) return false;
  const hostname = host.split(":")[0]?.toLowerCase();
  return Boolean(hostname && hostname !== "0.0.0.0");
}

function isLocalHost(host: string): boolean {
  const hostname = host.split(":")[0]?.toLowerCase();
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname.endsWith(".localhost");
}

/**
 * Resolves the public origin for a server request, avoiding internal bind addresses
 * like `0.0.0.0:8080` emitted behind Cloud Run and reverse proxies.
 */
export function resolveRequestOrigin(request: Request): string {
  const forwardedHost = firstHeaderValue(request.headers.get("x-forwarded-host"));
  const hostHeader = firstHeaderValue(request.headers.get("host"));
  const forwardedProto = firstHeaderValue(request.headers.get("x-forwarded-proto"));

  const requestUrl = new URL(request.url);
  const urlHost = isUsableHost(requestUrl.host) ? requestUrl.host : null;
  const selectedHost = [forwardedHost, hostHeader, urlHost].find(isUsableHost);

  if (selectedHost) {
    const proto =
      forwardedProto === "http" || forwardedProto === "https"
        ? forwardedProto
        : isLocalHost(selectedHost)
          ? requestUrl.protocol.replace(":", "") || "http"
          : "https";
    return `${proto}://${selectedHost}`;
  }

  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  if (configured) return configured;

  return "https://locatogo.com";
}

/** Ensures post-auth redirect targets stay on a relative same-origin path. */
export function sanitizeNextPath(next: string | null, fallback = "/admin"): string {
  if (!next) return fallback;
  const trimmed = next.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  return trimmed;
}
