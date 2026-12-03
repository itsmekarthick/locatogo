import assert from "node:assert/strict";
import test from "node:test";

const base = process.env.ATLAS_TEST_BASE_URL;
const options = { skip: !base && "Set ATLAS_TEST_BASE_URL to a running test instance." };

async function request(path, init) {
  const response = await fetch(new URL(path, base), init);
  return { response, body: await response.json() };
}

test("company pages have exact totals, stable ordering and public cache headers", options, async () => {
  const first = await request("/api/tech-atlas/companies?hub=bengaluru&country=IN&limit=5");
  const second = await request("/api/tech-atlas/companies?hub=bengaluru&country=IN&limit=5&page=1");
  assert.equal(first.response.status, 200);
  assert.equal(second.response.status, 200);
  assert.equal(typeof first.body.total, "number");
  assert.equal(first.body.total, second.body.total);
  assert.match(first.response.headers.get("cache-control"), /public/);
  assert.ok(first.body.companies.length <= 5);
  assert.ok(first.body.companies.every((company) => company.country_code === "IN"));
  const ids = [...first.body.companies, ...second.body.companies].map((company) => company.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(first.body.hasMore, first.body.companies.length < first.body.total);

  const pastEnd = await request(`/api/tech-atlas/companies?hub=bengaluru&country=IN&limit=5&page=${Math.floor(first.body.total / 5) + 1}`);
  assert.equal(pastEnd.response.status, 200);
  assert.equal(pastEnd.body.total, first.body.total);
  assert.deepEqual(pastEnd.body.companies, []);
  assert.equal(pastEnd.body.hasMore, false);
});

test("public Atlas entry points render published companies", { ...options, timeout: 120_000 }, async () => {
  for (const path of ["/map?hub=bengaluru", "/bengaluru", "/bengaluru/whitefield", "/hub/in/bengaluru"]) {
    const response = await fetch(new URL(path, base));
    assert.equal(response.status, 200, path);
    const html = await response.text();
    assert.ok(html.includes("Bengaluru"), path);
    assert.ok(html.includes("data-listing-id="), `${path} requires published Bengaluru test data`);
  }
});

test("company search validates inputs and does not change public results for a caller token", options, async () => {
  for (const query of ["page=-1", "limit=0", "country=INVALID"]) {
    const result = await request(`/api/tech-atlas/companies?${query}`);
    assert.equal(result.response.status, 400, query);
  }
  const escaped = await request(`/api/tech-atlas/companies?q=${encodeURIComponent('x"),status.eq.draft')}&limit=5`);
  assert.equal(escaped.response.status, 200);
  assert.deepEqual(escaped.body.companies, []);

  for (const literal of ["%", "_", "*", "\\", '"']) {
    const result = await request(`/api/tech-atlas/companies?q=${encodeURIComponent(literal)}&limit=30`);
    assert.equal(result.response.status, 200, literal);
    for (const company of result.body.companies) {
      assert.ok(
        [company.title, company.locality, company.city, company.short_description]
          .some((value) => typeof value === "string" && value.includes(literal)),
        `Search for ${JSON.stringify(literal)} returned a nonliteral match`,
      );
    }
  }

  const query = "/api/tech-atlas/companies?q=ServiceNow&limit=5";
  const anonymous = await request(query);
  const suppliedToken = await request(query, { headers: { Authorization: "Bearer not-a-session-token" } });
  assert.equal(anonymous.response.status, 200);
  assert.deepEqual(suppliedToken.body, anonymous.body);

  const clamped = await request(`/api/tech-atlas/companies?q=${encodeURIComponent("no-such-company-locatogo-38174")}&limit=1001`);
  assert.equal(clamped.response.status, 200);
  assert.equal(clamped.body.limit, 1000);
});

test("logo fallback and invalid domains have explicit response semantics", options, async () => {
  const invalid = await fetch(new URL("/api/company-logo?domain=example.com%2Fpath", base));
  assert.equal(invalid.status, 400);
  const missing = await fetch(new URL("/api/company-logo?fallback=none", base));
  assert.equal(missing.status, 404);
  const fallback = await fetch(new URL(`/api/company-logo?title=${encodeURIComponent("<script>alert(1)</script>")}`, base));
  assert.equal(fallback.status, 200);
  assert.equal(fallback.headers.get("x-logo-status"), "missing");
  assert.match(fallback.headers.get("content-security-policy"), /sandbox/);
  assert.doesNotMatch(await fallback.text(), /<script/i);
});
