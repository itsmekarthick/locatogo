import assert from "node:assert/strict";
import test from "node:test";
import { CompanyCoverService, extractMetaImageUrl, isSafePublicHttpUrl } from "./company-cover.ts";

const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 1, 0, 72]);

test("isSafePublicHttpUrl rejects local, private, credentialed, and non-HTTP URLs", () => {
  assert.equal(isSafePublicHttpUrl("https://razorpay.com/banner.jpg"), "https://razorpay.com/banner.jpg");
  assert.equal(isSafePublicHttpUrl("http://127.0.0.1/secret.png"), null);
  assert.equal(isSafePublicHttpUrl("http://169.254.169.254/latest/meta-data"), null);
  assert.equal(isSafePublicHttpUrl("https://localhost:3000/test.png"), null);
  assert.equal(isSafePublicHttpUrl("https://user:pass@example.com/a.jpg"), null);
  assert.equal(isSafePublicHttpUrl("file:///etc/passwd"), null);
});

test("extractMetaImageUrl finds safe og:image and skips favicons", () => {
  const html = `
    <html><head>
      <meta property="og:image" content="/favicon.ico" />
      <meta property="twitter:image" content="/assets/hero-banner.jpg" />
    </head></html>
  `;
  assert.equal(extractMetaImageUrl(html, "https://acme.example/about"), "https://acme.example/assets/hero-banner.jpg");
});

test("prefers Google Places photo, keeps API key out of URLs, and caches results", async () => {
  const calls = [];
  const service = new CompanyCoverService(
    async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      calls.push({ url, headers: init?.headers });
      if (url === "https://places.googleapis.com/v1/places:searchText") {
        return new Response(JSON.stringify({ places: [{ id: "p1", photos: [{ name: "places/p1/photos/ph1" }] }] }));
      }
      if (url === "https://places.googleapis.com/v1/places/p1/photos/ph1/media?maxWidthPx=1200&maxHeightPx=720") {
        return new Response(jpeg, { headers: { "content-type": "image/jpeg" } });
      }
      return new Response(null, { status: 404 });
    },
    () => "secret-places-key",
  );

  const company = {
    id: "11111111-1111-4111-8111-111111111111",
    title: "Razorpay",
    city: "Bengaluru",
    latitude: 12.9279,
    longitude: 77.6271,
    website: "https://razorpay.com",
  };
  const [first, second] = await Promise.all([service.get(company), service.get(company)]);
  assert.equal(first.kind, "image");
  assert.equal(first.source, "google-places");
  assert.equal(second.kind, "image");
  assert.equal(calls.length, 2);
  assert.equal(calls[1].url.includes("secret-places-key"), false);
  assert.equal(calls[1].headers["X-Goog-Api-Key"], "secret-places-key");
});

test("falls back from empty Places photos through Wikipedia to company og:image", async () => {
  const service = new CompanyCoverService(
    async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("places.googleapis.com")) {
        return new Response(JSON.stringify({ places: [{ id: "p1" }] }));
      }
      if (url.includes("en.wikipedia.org")) {
        return new Response(
          JSON.stringify({
            query: {
              pages: {
                "1": { thumbnail: { source: "https://upload.wikimedia.org/logo.svg.png" } },
              },
            },
          }),
        );
      }
      if (url === "https://stripe.com/") {
        return new Response('<html><head><meta property="og:image" content="https://stripe.com/hero.jpg" /></head></html>');
      }
      if (url === "https://stripe.com/hero.jpg") {
        return new Response(jpeg, { headers: { "content-type": "image/jpeg" } });
      }
      return new Response(null, { status: 404 });
    },
    () => "secret-places-key",
  );

  const result = await service.get({
    id: "22222222-2222-4222-8222-222222222222",
    title: "Stripe",
    city: "San Francisco",
    website: "https://stripe.com/",
  });
  assert.equal(result.kind, "image");
  assert.equal(result.source, "website-og");
});
