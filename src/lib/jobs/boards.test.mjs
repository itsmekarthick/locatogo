import assert from "node:assert/strict";
import test from "node:test";
import { buildSyncPayload, detectBoard, findBoardOwner, selectBoardOwners } from "./boards.ts";

const listing = (id, overrides = {}) => ({
  id,
  domain_id: "bangalore",
  careers_url: "https://boards.greenhouse.io/acme",
  created_at: "2026-01-01T00:00:00Z",
  company_type: "product_saas",
  latitude: 12.9,
  longitude: 77.6,
  ...overrides,
});

test("one listing per domain stores the roles of a shared ATS board", () => {
  const owners = selectBoardOwners([
    listing("b", { careers_url: "https://job-boards.greenhouse.io/ACME/" }),
    listing("a", { created_at: "2026-02-01T00:00:00Z" }),
    listing("c", { domain_id: "pune" }),
    listing("d", { careers_url: "https://jobs.lever.co/acme" }),
  ]);
  assert.deepEqual([...owners].sort(), ["b", "c", "d"]);
});

test("a listing visible on the map owns the board before an older hidden one", () => {
  const board = detectBoard("https://boards.greenhouse.io/acme");
  const owner = findBoardOwner(board, [
    listing("old-hidden", { created_at: "2020-01-01T00:00:00Z", latitude: null }),
    listing("visible"),
    listing("other-board", { careers_url: "https://boards.greenhouse.io/other", created_at: "2019-01-01T00:00:00Z" }),
  ]);
  assert.equal(owner, "visible");
});

test("sync payload keeps one role per ATS id and apply URL", () => {
  const job = (providerJobId, applyUrl, title = "Backend Engineer") => ({
    providerJobId,
    title,
    department: null,
    locationName: "",
    workplaceType: "remote",
    applyUrl,
    postedAt: null,
  });
  const payload = buildSyncPayload(
    { website: "https://acme.test", city: "Bengaluru", country_code: "IN" },
    "greenhouse",
    [
      job("1", "https://jobs.test/1"),
      job("1", "https://jobs.test/other"),
      job("2", " https://jobs.test/1 "),
      job("3", "https://acme.test"),
      job("4", "#"),
      job("5", "https://jobs.test/5", "  "),
      job("6", "https://jobs.test/6"),
    ],
    { maxJobs: 10 },
  );
  assert.deepEqual(
    payload.map((row) => [row.ats_job_id, row.apply_url]),
    [
      ["greenhouse:1", "https://jobs.test/1"],
      ["greenhouse:6", "https://jobs.test/6"],
    ],
  );
  assert.equal(payload[0].location_name, "Bengaluru, IN");
});
