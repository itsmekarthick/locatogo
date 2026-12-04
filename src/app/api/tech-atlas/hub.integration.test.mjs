import assert from "node:assert/strict";
import test from "node:test";

const base = process.env.ATLAS_TEST_BASE_URL;
const options = { skip: !base && "Set ATLAS_TEST_BASE_URL to a running test instance.", timeout: 60_000 };

async function hub(query) {
  const response = await fetch(new URL(`/api/tech-atlas/hub?hub=bengaluru&${query}`, base));
  return { response, body: await response.json() };
}

test("cluster members are only served for the dataset version that produced the cluster id", options, async () => {
  const clusters = await hub("view=clusters&west=76&south=12&east=79&north=14&zoom=8");
  assert.equal(clusters.response.status, 200);
  const cluster = clusters.body.features.find((feature) => feature.kind === "cluster");
  assert.ok(cluster, "The test dataset needs a Bengaluru cluster at zoom 8.");
  const { version } = clusters.body;

  const current = await hub(`view=leaves&cluster=${cluster.id}&limit=5&v=${version}`);
  assert.equal(current.response.status, 200);
  assert.equal(current.body.total, cluster.count);

  const stale = await hub(`view=leaves&cluster=${cluster.id}&limit=5&v=0-stale`);
  assert.equal(stale.response.status, 409);
  assert.equal(stale.body.version, version);
  assert.equal(stale.response.headers.get("cache-control"), "no-store");

  const invalid = await hub(`view=leaves&cluster=${cluster.id}&v=${encodeURIComponent("not a version")}`);
  assert.equal(invalid.response.status, 400);
});

test("a stale version on other views still answers with the current dataset", options, async () => {
  const fresh = await hub("view=stats");
  const stale = await hub("view=stats&v=0-stale");
  assert.equal(stale.response.status, 200);
  assert.equal(stale.body.version, fresh.body.version);
  assert.equal(stale.body.companies, fresh.body.companies);
});

test("hub jobs view filters to the selected hub location by default and validates location scope", options, async () => {
  const chennaiLocal = await fetch(new URL("/api/tech-atlas/hub?hub=chennai&view=jobs&limit=50", base));
  assert.equal(chennaiLocal.status, 200);
  const localBody = await chennaiLocal.json();
  for (const job of localBody.jobs) {
    assert.match(job.location_name || "", /chennai|madras|omr|sholinganallur|taramani|siruseri|guindy|perungudi|tidel|guduvanchery|thoraipakkam|karapakkam|velachery|adyar|nungambakkam|ambattur|porur|tambaram|navalur/i);
  }

  const chennaiAll = await fetch(new URL("/api/tech-atlas/hub?hub=chennai&view=jobs&location=all&limit=50", base));
  assert.equal(chennaiAll.status, 200);
  const allBody = await chennaiAll.json();
  assert.ok(allBody.total >= localBody.total);

  const invalidLocation = await fetch(new URL("/api/tech-atlas/hub?hub=chennai&view=jobs&location=mars", base));
  assert.equal(invalidLocation.status, 400);
});
