import assert from "node:assert/strict";
import test from "node:test";
import { HubDataset } from "./hub-model.ts";

const WORLD = [-180, -85, 180, 85];

// A deterministic hub: 600 companies around Bengaluru, a third of them hiring, across three sectors.
function company(i, overrides = {}) {
  return {
    id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
    latitude: 12.9 + ((i * 37) % 300) / 1000,
    longitude: 77.5 + ((i * 53) % 300) / 1000,
    title: `Company ${i}`,
    slug: `company-${i}`,
    website: null,
    company_type: ["product_saas", "gcc", "ai_ml"][i % 3],
    funding_stage: null,
    active_jobs_count: i % 3 === 0 ? (i % 7) + 1 : 0,
    locality: null,
    city: "Bengaluru",
    employee_range: null,
    short_description: null,
    tech_stack: [],
    address_line_1: "",
    careers_url: null,
    founded_year: null,
    country_code: "IN",
    ...overrides,
  };
}
const companies = Array.from({ length: 600 }, (_, i) => company(i));

test("clusters at every zoom account for every company exactly once", () => {
  const view = new HubDataset(companies).view(null, false);
  for (const zoom of [3, 8, 11, 13, 16]) {
    const total = view.clusters(WORLD, zoom).reduce((sum, f) => sum + (f.kind === "cluster" ? f.count : 1), 0);
    assert.equal(total, companies.length, `zoom ${zoom}`);
  }
});

test("stats are exact and sector chips stay faceted under a type filter", () => {
  const dataset = new HubDataset(companies);
  const all = dataset.view(null, false).stats();
  assert.equal(all.companies, 600);
  assert.equal(all.hiring, companies.filter((c) => c.active_jobs_count > 0).length);
  assert.equal(all.roles, companies.reduce((sum, c) => sum + c.active_jobs_count, 0));

  const gcc = dataset.view("gcc", false).stats();
  assert.equal(gcc.companies, 200);
  assert.deepEqual(gcc.sectors, all.sectors);
  assert.deepEqual(all.sectors, { all: 600, product_saas: 200, gcc: 200, ai_ml: 200 });

  const hiring = dataset.view(null, true).stats();
  assert.equal(hiring.companies, all.hiring);
  assert.equal(hiring.sectors.all, all.hiring);
});

test("pages tile the sorted list without gaps or duplicates", () => {
  const view = new HubDataset(companies).view(null, false);
  const seen = [];
  for (let offset = 0; offset < 600; offset += 50) {
    const page = view.page("jobs", offset, 50);
    assert.equal(page.total, 600);
    seen.push(...page.items.map((c) => c.id));
  }
  assert.equal(new Set(seen).size, 600);
  assert.deepEqual(seen, view.sorted("jobs").map((c) => c.id));
  const counts = view.sorted("jobs").map((c) => c.active_jobs_count);
  assert.deepEqual(counts, [...counts].sort((a, b) => b - a));
});

test("cluster leaves page through exactly the cluster's companies", () => {
  const view = new HubDataset(companies).view(null, false);
  const cluster = view.clusters(WORLD, 3).find((f) => f.kind === "cluster");
  assert.ok(cluster);
  const ids = new Set();
  for (let offset = 0; offset < cluster.count; offset += 50) {
    const page = view.leaves(cluster.id, offset, 50);
    assert.equal(page.total, cluster.count);
    page.items.forEach((pin) => ids.add(pin.id));
  }
  assert.equal(ids.size, cluster.count);
  assert.deepEqual(view.leaves(-1, 0, 50), { total: 0, items: [] });
});

test("the version changes when any field a projection reads changes", () => {
  const before = new HubDataset(companies).version;
  assert.equal(new HubDataset(companies.map((c) => ({ ...c }))).version, before);
  const edits = {
    active_jobs_count: (c) => c.active_jobs_count + 1,
    latitude: (c) => c.latitude + 0.001,
    title: () => "Renamed Co",
    company_type: () => "fintech",
    funding_stage: () => "Series B",
    tech_stack: () => ["go"],
    website: () => "https://renamed.example",
    short_description: () => "new pitch",
  };
  for (const [field, edit] of Object.entries(edits)) {
    const changed = companies.map((c, i) => (i === 10 ? { ...c, [field]: edit(c) } : c));
    assert.notEqual(new HubDataset(changed).version, before, field);
  }
});
