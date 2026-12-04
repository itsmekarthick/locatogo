import assert from "node:assert/strict";
import test from "node:test";
import { buildSyncPayload, detectBoard, filterRecentJobs, findBoardOwner, isJobWithinMaxAge, selectBoardOwners } from "./boards.ts";
import { parseWorkdayPostedOn } from "./providers.ts";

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

test("detectBoard supports Workable, Recruitee, Workday, and Greenhouse embed URLs", () => {
  assert.deepEqual(detectBoard("https://boards.greenhouse.io/embed/job_board?for=razorpay"), {
    provider: "greenhouse",
    token: "razorpay",
  });
  assert.deepEqual(detectBoard("https://apply.workable.com/serko-ltd/j/2BD3D4F4DE/apply"), {
    provider: "workable",
    token: "serko-ltd",
  });
  assert.equal(detectBoard("https://apply.workable.com/j/2BD3D4F4DE"), null);
  assert.deepEqual(detectBoard("https://personio.recruitee.com/"), {
    provider: "recruitee",
    token: "personio",
  });
  assert.deepEqual(
    detectBoard("https://ffive.wd5.myworkdayjobs.com/en-US/f5jobs/job/San-Jose/SDE_RP1"),
    { provider: "workday", token: "ffive.wd5.myworkdayjobs.com/f5jobs" },
  );
});

test("detectBoard supports EU Greenhouse/Lever, Workdaysite, Rippling, Pinpoint, Breezy, and Zoho Recruit", () => {
  assert.deepEqual(detectBoard("https://job-boards.eu.greenhouse.io/acme"), { provider: "greenhouse", token: "acme" });
  assert.deepEqual(detectBoard("https://jobs.eu.lever.co/acme"), {
    provider: "lever",
    token: "jobs.eu.lever.co/acme",
  });
  assert.deepEqual(
    detectBoard("https://wd5.myworkdaysite.com/recruiting/microchiphr/External/job/TX/Engineer_R1"),
    { provider: "workday", token: "wd5.myworkdaysite.com/recruiting/microchiphr/External" },
  );
  assert.deepEqual(detectBoard("https://ats.rippling.com/overland-ai/jobs/123"), {
    provider: "rippling",
    token: "overland-ai",
  });
  assert.deepEqual(detectBoard("https://wolve.pinpointhq.com/en/postings/123"), {
    provider: "pinpoint",
    token: "wolve",
  });
  assert.deepEqual(detectBoard("https://connexa.breezy.hr/"), { provider: "breezy", token: "connexa" });
  assert.deepEqual(detectBoard("https://sedintechnologies.zohorecruit.in/jobs/Careers"), {
    provider: "zohorecruit",
    token: "sedintechnologies.zohorecruit.in/jobs/Careers",
  });
  assert.deepEqual(detectBoard("https://bodyspec.applytojob.com/apply/713BRrix4G/Business-Ops"), {
    provider: "jazzhr",
    token: "bodyspec",
  });
  assert.deepEqual(detectBoard("https://mudrex.careers-page.com/"), { provider: "manatal", token: "mudrex" });
  assert.deepEqual(detectBoard("https://careers.kula.ai/cashfree?jobs=true"), { provider: "kula", token: "cashfree" });
});

test("buildSyncPayload prioritizes local India and city roles on multi-region boards", () => {
  const mk = (id, loc) => ({
    providerJobId: id,
    title: `Role ${id}`,
    department: "Engineering",
    locationName: loc,
    workplaceType: "hybrid",
    applyUrl: `https://jobs.test/${id}`,
    postedAt: null,
  });
  const mixed = [
    ...Array.from({ length: 10 }, (_, idx) => mk(`us-${idx}`, "San Francisco, CA")),
    mk("hyd-1", "Hyderabad, India"),
    mk("blr-1", "Bengaluru, India"),
  ];
  const payload = buildSyncPayload(
    { website: "https://global.test", city: "Bengaluru", country_code: "IN" },
    "greenhouse",
    mixed,
    { maxJobs: 5 },
  );
  assert.deepEqual(
    payload.map((row) => row.ats_job_id),
    ["greenhouse:blr-1", "greenhouse:hyd-1"],
  );
});

test("buildSyncPayload excludes jobs posted more than 30 days ago while keeping undated jobs", () => {
  const now = Date.parse("2026-12-04T12:00:00Z");
  const mk = (id, postedAt) => ({
    providerJobId: id,
    title: `Role ${id}`,
    department: "Engineering",
    locationName: "Bengaluru, India",
    workplaceType: "hybrid",
    applyUrl: `https://jobs.test/${id}`,
    postedAt,
  });

  const jobs = [
    mk("fresh", "2026-11-20T00:00:00Z"),
    mk("boundary", "2026-11-04T12:00:00Z"),
    mk("stale", "2026-11-04T11:59:59Z"),
    mk("ancient", "2025-01-01T00:00:00Z"),
    mk("undated", null),
  ];

  assert.equal(isJobWithinMaxAge("2026-11-04T12:00:00Z", 30, now), true);
  assert.equal(isJobWithinMaxAge("2026-11-04T11:59:59Z", 30, now), false);
  assert.equal(filterRecentJobs(jobs, 30, now).length, 3);

  const payload = buildSyncPayload(
    { website: "https://global.test", city: "Bengaluru", country_code: "IN" },
    "greenhouse",
    jobs,
    { maxJobs: 10, now },
  );
  assert.deepEqual(
    payload.map((row) => row.ats_job_id),
    ["greenhouse:fresh", "greenhouse:boundary", "greenhouse:undated"],
  );
});

test("parseWorkdayPostedOn converts Workday relative labels and treats 30+ Days Ago as stale", () => {
  const now = Date.parse("2026-12-04T12:00:00Z");
  assert.equal(parseWorkdayPostedOn("Posted Today", now), "2026-12-04T12:00:00.000Z");
  assert.equal(parseWorkdayPostedOn("Posted Yesterday", now), "2026-12-03T12:00:00.000Z");
  assert.equal(parseWorkdayPostedOn("Posted 14 Days Ago", now), "2026-11-20T12:00:00.000Z");
  assert.equal(isJobWithinMaxAge(parseWorkdayPostedOn("Posted 14 Days Ago", now), 30, now), true);
  const thirtyPlus = parseWorkdayPostedOn("Posted 30+ Days Ago", now);
  assert.equal(thirtyPlus, "2026-11-03T12:00:00.000Z");
  assert.equal(isJobWithinMaxAge(thirtyPlus, 30, now), false);
  assert.equal(parseWorkdayPostedOn(null, now), null);
});
