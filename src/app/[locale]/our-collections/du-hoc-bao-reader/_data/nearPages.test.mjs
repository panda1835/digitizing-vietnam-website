// Run as issues.test.mjs says.
import test from "node:test";
import assert from "node:assert/strict";
import "./testHooks.mjs";

const { nearPages } = await import("./nearPages.ts");

/** Six sheets 1000 tall, 10 apart, scrolled down by `scrolled`. */
const sheets = (scrolled) =>
  Array.from({ length: 6 }, (_, k) => ({
    top: k * 1010 - scrolled,
    bottom: k * 1010 + 1000 - scrolled,
  }));

test("the pages in view are told from those within one more view's height", () => {
  assert.deepEqual(nearPages(sheets(0), 800), { seen: [1], near: [1, 2] });
  assert.deepEqual(nearPages(sheets(2500), 800), {
    seen: [3, 4],
    near: [2, 3, 4, 5],
  });
  assert.deepEqual(nearPages(sheets(3030), 800), {
    seen: [4],
    near: [3, 4, 5],
  });
});

test("a view of several small sheets sees them all", () => {
  assert.deepEqual(nearPages(sheets(0), 3000), {
    seen: [1, 2, 3],
    near: [1, 2, 3, 4, 5, 6],
  });
});
