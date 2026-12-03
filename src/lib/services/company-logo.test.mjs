import assert from "node:assert/strict";
import test from "node:test";
import { CompanyLogoService, logoImageType, normalizeLogoDomain } from "./company-logo.ts";

const png = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0, 0, 0, 0, 0]);

test("accepts hostnames only and normalizes international domains", () => {
  assert.equal(normalizeLogoDomain("München.DE"), "xn--mnchen-3ya.de");
  assert.equal(normalizeLogoDomain("https://example.com/path"), null);
  assert.equal(normalizeLogoDomain("example.com/path"), null);
  assert.equal(normalizeLogoDomain("example.com?domain=evil.com"), null);
  assert.equal(normalizeLogoDomain("example.com\u0000evil.com"), null);
  assert.equal(normalizeLogoDomain("localhost"), null);
  assert.equal(normalizeLogoDomain("example.com@evil.com"), null);
  assert.equal(normalizeLogoDomain("-bad.example"), null);
});

test("recognizes raster image signatures rather than trusting headers", () => {
  assert.equal(logoImageType(png), "image/png");
  assert.equal(logoImageType(new TextEncoder().encode("<svg onload='x'>")), null);
  assert.equal(logoImageType(Uint8Array.from([0, 0, 1, 0])), null);
});

test("deduplicates and caches a domain's requests", async () => {
  let requests = 0;
  const service = new CompanyLogoService(async (url) => {
    requests += 1;
    assert.equal(url, "https://icons.duckduckgo.com/ip3/example.com.ico");
    return new Response(png, { headers: { "content-type": "text/plain" } });
  });
  const [first, second] = await Promise.all([service.get("example.com"), service.get("example.com")]);
  assert.equal(first.kind, "image");
  assert.equal(second.kind, "image");
  assert.equal((await service.get("example.com")).kind, "image");
  assert.equal(requests, 1);
});

test("caches missing logos and rejects oversized or non-image responses", async () => {
  let missingRequests = 0;
  const missing = new CompanyLogoService(async () => {
    missingRequests += 1;
    return new Response(null, { status: 404 });
  });
  assert.equal((await missing.get("missing.example")).kind, "missing");
  assert.equal((await missing.get("missing.example")).kind, "missing");
  assert.equal(missingRequests, 1);

  const originalWarn = console.warn;
  console.warn = () => {};
  try {
    const oversized = new CompanyLogoService(async () => new Response(png, {
      headers: { "content-length": String(256 * 1024 + 1) },
    }));
    const invalid = new CompanyLogoService(async () => new Response("<html>not an image</html>"));
    assert.equal((await oversized.get("large.example")).kind, "unavailable");
    assert.equal((await invalid.get("invalid.example")).kind, "unavailable");
  } finally {
    console.warn = originalWarn;
  }
});
