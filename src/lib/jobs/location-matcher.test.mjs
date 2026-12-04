import assert from "node:assert/strict";
import test from "node:test";
import { jobMatchesLocation, normalizeCityKey } from "./location-matcher.ts";

test("normalizeCityKey maps hub aliases consistently", () => {
  assert.equal(normalizeCityKey("Chennai"), "chennai");
  assert.equal(normalizeCityKey("Madras"), "chennai");
  assert.equal(normalizeCityKey("Bengaluru"), "bangalore");
  assert.equal(normalizeCityKey("Delhi NCR"), "delhi");
});

test("jobMatchesLocation isolates Chennai jobs and rejects non-Chennai cities", () => {
  for (const valid of [
    "Chennai",
    "Chennai, in",
    "India - Chennai",
    "Chennai/Pune, in",
    "Sholinganallur, OMR",
    "Thoraipakkam",
    "Guindy Industrial Estate",
  ]) {
    assert.equal(jobMatchesLocation(valid, "Chennai"), true, `Expected Chennai match for ${valid}`);
  }

  for (const other of [
    "Pune, in",
    "IND PUNE FL7",
    "Mumbai, in",
    "Gurgaon, in",
    "Bengaluru, Karnataka, India",
    "Hyderabad, in",
    "Chicago, IL or Remote, US",
    null,
    "",
  ]) {
    assert.equal(jobMatchesLocation(other, "Chennai"), false, `Did not expect Chennai match for ${String(other)}`);
  }
});

test("jobMatchesLocation avoids short-abbreviation substring false positives", () => {
  assert.equal(jobMatchesLocation("Maharashtra, India", "Boston"), false);
  assert.equal(jobMatchesLocation("Madras", "Boston"), false);
  assert.equal(jobMatchesLocation("Taiwan", "Seattle"), false);
  assert.equal(jobMatchesLocation("Ottawa, Canada", "Seattle"), false);
  assert.equal(jobMatchesLocation("Tamil Nadu, India", "Chicago"), false);
  assert.equal(jobMatchesLocation("London, UK", "Toronto"), false);
  assert.equal(jobMatchesLocation("Seattle, WA", "Seattle"), true);
  assert.equal(jobMatchesLocation("Waltham, MA", "Boston"), true);
});
