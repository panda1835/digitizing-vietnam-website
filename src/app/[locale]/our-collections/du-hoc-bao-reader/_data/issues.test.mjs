// Run with: node --test "src/app/[[]locale]/our-collections/du-hoc-bao-reader/_data/*.test.mjs"
// (--test reads paths as globs, so "[locale]" must be escaped as "[[]locale]".)
import test from "node:test";
import assert from "node:assert/strict";
import "./testHooks.mjs";

const {
  entryHelp,
  findIssue,
  formatIssueDate,
  pageRanges,
  placeFrom,
  queryFor,
} = await import("./issues.ts");

const dated = (date, han = null) => ({ date, han });

test("a Western date shows only the parts printed", () => {
  const cases = [
    ["1927-09-01", "1/9/1927", "1 September 1927"],
    ["1932-03", "3/1932", "March 1932"],
    ["1932", "1932", "1932"],
  ];
  for (const [date, vi, en] of cases) {
    assert.equal(formatIssueDate(dated(date), "vi"), vi);
    assert.equal(formatIssueDate(dated(date), "en"), en);
  }
});

test("a Hán date is written out only when there is no Western one", () => {
  const han = { year: 4, month: 2 };
  assert.equal(
    formatIssueDate(dated(null, han), "vi"),
    "tháng 2 năm Bảo Đại thứ 4"
  );
  assert.equal(
    formatIssueDate(dated(null, han), "en"),
    "month 2, Bảo Đại year 4"
  );
  assert.equal(formatIssueDate(dated("1932-03", han), "vi"), "3/1932");
});

test("an unreadable Hán month is left out, and an undated Issue has no date", () => {
  const han = { year: 5, month: null };
  assert.equal(formatIssueDate(dated(null, han), "vi"), "năm Bảo Đại thứ 5");
  assert.equal(formatIssueDate(dated(null, han), "en"), "Bảo Đại year 5");
  assert.equal(formatIssueDate(dated(null), "vi"), null);
  assert.equal(formatIssueDate(dated(null), "en"), null);
});

test("links name an Issue by its Số, or by its File where the Số is unknown", () => {
  assert.equal(queryFor("so-29", null), "?so=29");
  assert.equal(queryFor("so-27-28", null), "?so=27-28");
  assert.equal(queryFor("file-74", null), "?so=file-74");
  assert.equal(queryFor("so-29", "p9-1"), "?so=29&id=p9-1");
});

const contents = ["so-3", "so-27-28", "so-29", "file-74"].map((key) => ({
  key,
  items: [],
}));
const open = (query) => {
  const place = placeFrom(new URLSearchParams(query));
  return [findIssue(contents, place.so)?.key, place.id];
};

test("a link opens the Issue and Item it names", () => {
  for (const { key } of contents) {
    assert.deepEqual(open(queryFor(key, null)), [key, null]);
    assert.deepEqual(open(queryFor(key, "p9-1")), [key, "p9-1"]);
  }
});

test("a link naming no Issue opens the first, and a missing one is not found", () => {
  assert.deepEqual(open(""), ["so-3", null]);
  assert.deepEqual(open("?id=p9-1"), ["so-3", "p9-1"]);
  for (const so of ["8", "27", "74", "", "so-29"])
    assert.deepEqual(open(`?so=${so}`), [undefined, null], so);
});

test("missing Printed Pages are given as ranges where they run on", () => {
  assert.equal(pageRanges([25, 26, 27, 28]), "25–28");
  assert.equal(pageRanges([10]), "10");
  assert.equal(pageRanges([3, 4, 9, 12, 13, 14]), "3–4, 9, 12–14");
});

test("an entry of the printed Mục lục that can't all be read is helped by its Item's title", () => {
  const items = [
    { id: "p15-1", muc: "Bài Quốc ngữ", title: "Giá trị của thanh niên" },
    { id: "p13-1", muc: "Bài chữ Hán", title: "□□□ (chữ Hán)" },
  ];
  const help = (title, item) => entryHelp({ title, item }, items);
  assert.equal(help("□□□ — id —", "p15-1"), "Giá trị của thanh niên");
  assert.equal(help("Giá trị thanh niên", "p15-1"), null);
  assert.equal(help("□□□ (chữ Hán)", "p13-1"), null);
  assert.equal(help("□□□", null), null);
});
