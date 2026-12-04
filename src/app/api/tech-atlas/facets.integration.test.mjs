import assert from "node:assert/strict";
import test from "node:test";

const base = process.env.ATLAS_TEST_BASE_URL;
const options = { skip: !base && "Set ATLAS_TEST_BASE_URL to a running test instance.", timeout: 60_000 };

async function request(query, headers) {
  const response = await fetch(new URL(`/api/tech-atlas/facets?${query}`, base), { headers });
  return { response, body: await response.json() };
}

test("public facets return real counts independently of the caller's token", options, async () => {
  const query = "hub=bengaluru&country=IN";
  const anonymous = await request(query);
  const suppliedToken = await request(query, { Authorization: "Bearer not-a-session-token" });
  assert.equal(anonymous.response.status, 200);
  assert.equal(suppliedToken.response.status, 200);
  assert.deepEqual(suppliedToken.body, anonymous.body);
  assert.match(anonymous.response.headers.get("cache-control"), /public/);
  assert.ok(anonymous.body.roles > 0, "The test dataset needs active public Bengaluru jobs.");
  for (const counts of [anonymous.body.levels, anonymous.body.workplaces, anonymous.body.categories]) {
    assert.equal(Object.values(counts).reduce((sum, count) => sum + count, 0), anonymous.body.roles);
  }
  assert.ok(anonymous.body.companies > 0 && anonymous.body.companies <= anonymous.body.roles);

  const remote = await request(`${query}&workplace=remote`);
  assert.equal(remote.response.status, 200);
  assert.equal(remote.body.roles, anonymous.body.workplaces.remote ?? 0);
});

test("facets distinguish a genuinely empty scope from an invalid request", options, async () => {
  const empty = await request("hub=no-such-atlas-hub&country=IN");
  assert.equal(empty.response.status, 200);
  assert.deepEqual(empty.body, { levels: {}, workplaces: {}, categories: {}, freshers: 0, roles: 0, companies: 0 });
  const invalid = await request("hub=not%20a%20hub");
  assert.equal(invalid.response.status, 400);
});
