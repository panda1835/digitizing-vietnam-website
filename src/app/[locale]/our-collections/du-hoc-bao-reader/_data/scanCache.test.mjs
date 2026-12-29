// Run as issues.test.mjs says.
import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import "./testHooks.mjs";

const { keepNeighbours, openedIssue, stopNeighbours } = await import(
  "./scanCache.ts"
);

const HALF = 1;
const FULL = 2;

/** The browser's own storage and network, which plain Node lacks. */
let held, asked, connection, answer;
beforeEach(() => {
  held = new Map();
  asked = [];
  connection = {};
  answer = () => new Response("scan");
  const stored = new Map();
  const cacheOf = (copies) => ({
    match: async (url) => copies.get(url)?.clone(),
    put: async (url, response) => void copies.set(url, response),
    keys: async () => [...copies.keys()].map((url) => ({ url })),
    delete: async (request) => copies.delete(request.url ?? request),
  });
  const globals = {
    window: globalThis,
    navigator: { connection },
    localStorage: {
      getItem: (name) => stored.get(name) ?? null,
      setItem: (name, value) => void stored.set(name, value),
    },
    caches: {
      open: async (name) => {
        if (!held.has(name)) held.set(name, new Map());
        return cacheOf(held.get(name));
      },
      keys: async () => [...held.keys()],
      delete: async (name) => held.delete(name),
    },
    fetch: async (url) => {
      asked.push(url);
      return answer(url);
    },
  };
  for (const [name, value] of Object.entries(globals))
    Object.defineProperty(globalThis, name, { value, configurable: true });
});

const service = (file, page) =>
  `https://iiif.digitizingvietnam.com/iiif/2/du-hoc-bao-${file}/image_${page}.jpg`;
const scansOf = (file, count = 5) =>
  Array.from({ length: count }, (_, k) => ({
    service: service(file, k + 1),
    width: 1654,
  }));
const copy = (file, page, size) =>
  `${service(file, page)}/full/${size}/0/default.jpg`;
const issuesHeld = () => [...held.keys()].sort();
/** What the service worker does with a Scan the open Issue shows. */
const show = async (file, page, size) =>
  (await caches.open(`dhb-scans-${file}`)).put(
    copy(file, page, size),
    new Response("scan")
  );

test("only the neighbouring Issues' two Front Scans are fetched", async () => {
  await keepNeighbours([scansOf(30), scansOf(28)], HALF);
  assert.deepEqual(asked, [
    copy(30, 1, "206,"),
    copy(30, 1, "827,"),
    copy(30, 2, "206,"),
    copy(30, 2, "827,"),
    copy(28, 1, "206,"),
    copy(28, 1, "827,"),
    copy(28, 2, "206,"),
    copy(28, 2, "827,"),
  ]);
  assert.deepEqual(issuesHeld(), ["dhb-scans-28", "dhb-scans-30"]);
});

test("copies already on the device are not fetched again", async () => {
  await keepNeighbours([scansOf(30)], HALF);
  asked.length = 0;
  await keepNeighbours([scansOf(30)], HALF);
  assert.deepEqual(asked, []);
});

test("nothing is fetched when the browser asks to save data", async () => {
  connection.saveData = true;
  await keepNeighbours([scansOf(30)], HALF);
  assert.deepEqual(asked, []);
});

test("a change of copy drops the neighbours' old ones", async () => {
  await keepNeighbours([scansOf(30)], HALF);
  await keepNeighbours([scansOf(30)], FULL);
  assert.deepEqual([...held.get("dhb-scans-30").keys()].sort(), [
    copy(30, 1, "206,"),
    copy(30, 1, "full"),
    copy(30, 2, "206,"),
    copy(30, 2, "full"),
  ]);
});

test("a recently opened neighbour keeps every Scan it holds", async () => {
  await openedIssue(scansOf(30), []);
  await show(30, 4, "827,");
  await openedIssue(scansOf(29), [scansOf(30)]);
  await keepNeighbours([scansOf(30)], FULL);
  assert.ok(held.get("dhb-scans-30").has(copy(30, 4, "827,")));
});

test("the three latest Issues and the open one's neighbours stay, the rest go", async () => {
  for (const file of [10, 20, 30, 40]) {
    await openedIssue(scansOf(file), [scansOf(file - 1), scansOf(file + 1)]);
    await show(file, 1, "827,");
    await keepNeighbours([scansOf(file + 1), scansOf(file - 1)], HALF);
  }
  assert.deepEqual(
    issuesHeld(),
    [20, 30, 39, 40, 41].map((file) => `dhb-scans-${file}`)
  );
});

test("a neighbour no longer recent keeps only its Front Scans, even when saving data", async () => {
  connection.saveData = true;
  await openedIssue(scansOf(41), []);
  for (const page of [1, 2, 3, 4]) await show(41, page, "827,");
  for (const file of [10, 20, 40])
    await openedIssue(scansOf(file), [scansOf(file + 1)]);
  assert.deepEqual(
    [...held.get("dhb-scans-41").keys()],
    [copy(41, 1, "827,"), copy(41, 2, "827,")]
  );
});

test("one failed copy doesn't stop the others", async () => {
  answer = (url) =>
    new Response("", { status: url === copy(30, 1, "827,") ? 500 : 200 });
  await keepNeighbours([scansOf(30), scansOf(28)], HALF);
  assert.equal(held.get("dhb-scans-30").has(copy(30, 1, "827,")), false);
  assert.ok(held.get("dhb-scans-30").has(copy(30, 2, "827,")));
  assert.ok(held.get("dhb-scans-28").has(copy(28, 2, "827,")));
});

test("moving on stops the fetching, and the new neighbours take over", async () => {
  answer = () => {
    if (asked.length === 1) stopNeighbours();
    return new Response("scan");
  };
  await keepNeighbours([scansOf(30)], HALF);
  assert.equal(asked.length, 1);

  asked.length = 0;
  let second;
  answer = () => {
    second ??= keepNeighbours([scansOf(50)], HALF);
    return new Response("scan");
  };
  await keepNeighbours([scansOf(30)], HALF);
  await second;
  assert.deepEqual(
    asked.map((url) => /du-hoc-bao-(\d+)/.exec(url)[1]),
    ["30", "50", "50", "50", "50"]
  );
});
