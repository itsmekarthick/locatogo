import assert from "node:assert/strict";
import test from "node:test";
import { getVirtualRange } from "./virtual-window.ts";

test("handles empty lists and clamps to the last row", () => {
  assert.deepEqual(getVirtualRange([0], 0, 500, 100), { start: 0, end: 0 });
  assert.deepEqual(getVirtualRange([0, 100, 220, 320], 1000, 200, 0), { start: 2, end: 3 });
});

test("includes variable-height rows intersecting the viewport and overscan", () => {
  const offsets = [0, 100, 220, 320, 520, 620];
  assert.deepEqual(getVirtualRange(offsets, 225, 100, 0), { start: 2, end: 4 });
  assert.deepEqual(getVirtualRange(offsets, 225, 100, 80), { start: 1, end: 4 });
  assert.deepEqual(getVirtualRange(offsets, 0, 100, 0), { start: 0, end: 1 });
});
