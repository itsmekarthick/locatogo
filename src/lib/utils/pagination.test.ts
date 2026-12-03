import assert from "node:assert/strict";
import { getPaginationRange, paginateItems, parsePositivePage } from "./pagination";

assert.equal(parsePositivePage(undefined), 1);
assert.equal(parsePositivePage("0"), 1);
assert.equal(parsePositivePage("-3"), 1);
assert.equal(parsePositivePage("abc"), 1);
assert.equal(parsePositivePage("2"), 2);
assert.equal(parsePositivePage("9", 4), 4);

const sample = Array.from({ length: 12 }, (_, idx) => idx + 1);
const page1 = paginateItems(sample, 1, 6);
assert.deepEqual(page1.items, [1, 2, 3, 4, 5, 6]);
assert.equal(page1.totalPages, 2);
assert.equal(page1.startIndex, 1);
assert.equal(page1.endIndex, 6);

const page2 = paginateItems(sample, 2, 6);
assert.deepEqual(page2.items, [7, 8, 9, 10, 11, 12]);
assert.equal(page2.page, 2);
assert.equal(page2.startIndex, 7);
assert.equal(page2.endIndex, 12);

const clamped = paginateItems(sample, 99, 6);
assert.equal(clamped.page, 2);
assert.deepEqual(clamped.items, [7, 8, 9, 10, 11, 12]);

const empty = paginateItems([], 3, 6);
assert.equal(empty.totalPages, 1);
assert.equal(empty.startIndex, 0);
assert.equal(empty.endIndex, 0);
assert.deepEqual(empty.items, []);

assert.deepEqual(getPaginationRange(1, 2), [1, 2]);
assert.deepEqual(getPaginationRange(1, 10), [1, 2, "ellipsis", 10]);
assert.deepEqual(getPaginationRange(5, 10), [1, "ellipsis", 4, 5, 6, "ellipsis", 10]);
assert.deepEqual(getPaginationRange(10, 10), [1, "ellipsis", 9, 10]);

console.log("pagination.test.ts passed");
