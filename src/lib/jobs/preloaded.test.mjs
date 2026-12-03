import assert from "node:assert/strict";
import test from "node:test";
import { getPreloadedJobOverrides, indexJobsByListing, restorePreloadedJob } from "./preloaded.ts";

test("indexes preloaded jobs by listing without changing their order", () => {
  const jobs = [
    { id: "first", listing_id: "one" },
    { id: "other", listing_id: "two" },
    { id: "second", listing_id: "one" },
    { id: "unassigned" },
  ];
  const indexed = indexJobsByListing(jobs);
  assert.deepEqual(indexed.get("one"), [jobs[0], jobs[2]]);
  assert.deepEqual(indexed.get("two"), [jobs[1]]);
  assert.equal(indexed.size, 2);
});

test("restores original nullable job fields for company drawers", () => {
  const raw = { department: null, location_name: "", workplace_type: null, experience_level: null };
  const overrides = getPreloadedJobOverrides(raw);
  const job = {
    id: "job",
    title: "Engineer",
    apply_url: "https://example.com/jobs/1",
    department: "Engineering",
    location_name: "Remote",
    workplace_type: "hybrid",
    experience_level: "mid",
    preloaded_fields: overrides,
  };
  const restored = restorePreloadedJob(job);
  assert.deepEqual(
    { department: restored.department, location_name: restored.location_name, workplace_type: restored.workplace_type, experience_level: restored.experience_level },
    raw,
  );
  assert.equal("preloaded_fields" in restored, false);
  assert.equal(getPreloadedJobOverrides({ department: "Design", location_name: "Toronto", workplace_type: "remote", experience_level: "senior" }), undefined);
});
