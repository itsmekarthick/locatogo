import assert from "node:assert/strict";
import { resolveRequestOrigin, sanitizeNextPath } from "./request-origin";

function makeRequest(url: string, headers: Record<string, string> = {}): Request {
  return new Request(url, { headers });
}

// Cloud Run sets request.url host to 0.0.0.0:8080 while forwarding public host headers.
assert.equal(
  resolveRequestOrigin(
    makeRequest("https://0.0.0.0:8080/auth/callback?code=abc", {
      "x-forwarded-host": "locatogo.com",
      "x-forwarded-proto": "https",
    }),
  ),
  "https://locatogo.com",
);

assert.equal(
  resolveRequestOrigin(
    makeRequest("http://0.0.0.0:8080/auth/callback", {
      host: "locatogo-xyz-uc.a.run.app",
    }),
  ),
  "https://locatogo-xyz-uc.a.run.app",
);

// Local development preserves localhost and http protocol.
assert.equal(
  resolveRequestOrigin(makeRequest("http://localhost:3000/auth/callback", { host: "localhost:3000" })),
  "http://localhost:3000",
);

// Rejects malformed forwarded host headers and falls back safely.
assert.equal(
  resolveRequestOrigin(
    makeRequest("https://0.0.0.0:8080/auth/callback", {
      "x-forwarded-host": "evil.com/phish",
    }),
  ),
  process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "") || "https://locatogo.com",
);

// Sanitizes post-auth redirect paths against open redirects.
assert.equal(sanitizeNextPath("/dashboard?view=matches"), "/dashboard?view=matches");
assert.equal(sanitizeNextPath("//evil.com"), "/admin");
assert.equal(sanitizeNextPath("https://evil.com"), "/admin");
assert.equal(sanitizeNextPath(null), "/admin");

console.log("request-origin.test.ts passed");
