import assert from "node:assert/strict";
import test from "node:test";
import { RefreshGate } from "./refresh-gate.ts";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

function gate(maxEntries = 100) {
  let clock = 0;
  const instance = new RefreshGate({ successTtlMs: 6 * HOUR, baseRetryMs: MINUTE, maxRetryMs: 6 * HOUR, maxEntries, now: () => clock });
  return { instance, advance: (ms) => { clock += ms; } };
}

test("concurrent callers share one run", async () => {
  const { instance } = gate();
  let calls = 0;
  let release;
  const task = () => { calls += 1; return new Promise((resolve) => { release = () => resolve(true); }); };
  const first = instance.run("a", task);
  const second = instance.run("a", task);
  release();
  assert.deepEqual(await Promise.all([first, second]), ["refreshed", "refreshed"]);
  assert.equal(calls, 1);
});

test("a success suppresses reruns until the TTL passes", async () => {
  const { instance, advance } = gate();
  let calls = 0;
  const task = async () => { calls += 1; return true; };
  assert.equal(await instance.run("a", task), "refreshed");
  advance(6 * HOUR - 1);
  assert.equal(await instance.run("a", task), "fresh");
  advance(1);
  assert.equal(await instance.run("a", task), "refreshed");
  assert.equal(calls, 2);
});

test("failures and thrown errors back off exponentially, and a success resets the backoff", async () => {
  const { instance, advance } = gate();
  let calls = 0;
  const failing = async () => { calls += 1; throw new Error("timeout"); };
  assert.equal(await instance.run("a", failing), "failed");
  assert.equal(await instance.run("a", failing), "retry-later");
  advance(MINUTE);
  assert.equal(await instance.run("a", failing), "failed");
  advance(MINUTE);
  assert.equal(await instance.run("a", failing), "retry-later");
  advance(MINUTE);
  assert.equal(await instance.run("a", async () => true), "refreshed");
  advance(6 * HOUR);
  assert.equal(await instance.run("a", async () => false), "failed");
  advance(MINUTE);
  assert.equal(await instance.run("a", async () => true), "refreshed");
  assert.equal(calls, 2);
});

test("memory stays bounded by evicting the oldest keys", async () => {
  const { instance } = gate(2);
  let calls = 0;
  const task = async () => { calls += 1; return true; };
  for (const key of ["a", "b", "c"]) await instance.run(key, task);
  assert.equal(await instance.run("c", task), "fresh");
  assert.equal(await instance.run("a", task), "refreshed");
  assert.equal(calls, 4);
});
