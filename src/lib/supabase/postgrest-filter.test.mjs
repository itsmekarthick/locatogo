import assert from "node:assert/strict";
import test from "node:test";
import { containsLiteralRegex } from "./postgrest-filter.ts";

test("quotes PostgREST expressions and escapes regular expression metacharacters", () => {
  assert.equal(containsLiteralRegex("Acme"), '"Acme"');
  assert.equal(containsLiteralRegex('a"),status.eq.draft'), '"a\\"\\\\),status\\\\.eq\\\\.draft"');
  assert.equal(containsLiteralRegex("50%_off"), '"50%_off"');
  assert.equal(containsLiteralRegex("a*b"), '"a\\\\*b"');
  assert.equal(containsLiteralRegex("a\\b"), '"a\\\\\\\\b"');
});
