// Run with: node --test "src/app/[[]locale]/our-collections/nu-gioi-chung-reader/_data/*.test.mjs"
// (--test reads paths as globs, so "[locale]" must be escaped as "[[]locale]".)
import { registerHooks } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";

// Next resolves "@/" and extensionless imports; plain Node needs telling.
const SRC = new URL("../../../../../", import.meta.url).href;
registerHooks({
  resolve(specifier, context, next) {
    const named = specifier.startsWith("@/")
      ? SRC + specifier.slice(2)
      : specifier;
    if (!/^(\.|file:)/.test(named)) return next(named, context);
    try {
      return next(named, context);
    } catch {
      return next(`${named}.ts`, context);
    }
  },
});
const { search, stepFrom, fieldsOf } = await import("./search.ts");

let nextId = 1;
const item = ({
  muc = "Văn uyển",
  title = "Bài",
  authors = [],
  markdown = "",
}) => ({
  id: nextId++,
  muc,
  title,
  authors,
  markdown,
  regions: [],
});

/** What each Hit of a Result covers in its field. */
const hitTexts = (result) =>
  result.hits.map(
    (hit) =>
      `${hit.field}:${fieldsOf(result.item)[hit.field].slice(
        hit.start,
        hit.end
      )}`
  );

test("case and diacritics are ignored, đ counting as d, and Hits point at the original text", () => {
  const one = item({ markdown: "Chị em ta phải lo HỌC HÀNH cho Đời." });
  const found = search([{ so: 1, items: [one] }], "hoc hanh", 1);
  assert.deepEqual(hitTexts(found.groups[0].results[0]), ["text:HỌC HÀNH"]);
  const d = search([{ so: 1, items: [one] }], "doi", 1);
  assert.deepEqual(hitTexts(d.groups[0].results[0]), ["text:Đời"]);
});

test("Hits in decomposed text cover each letter's marks", () => {
  const one = item({ markdown: "Bài ca khuyên nữ giới".normalize("NFD") });
  const found = search([{ so: 1, items: [one] }], "nu gioi", 1);
  assert.deepEqual(
    hitTexts(found.groups[0].results[0]).map((each) => each.normalize("NFC")),
    ["text:nữ giới"]
  );
});

test("several words match only together and in order, as one Hit", () => {
  const together = item({ markdown: "Cái thế-lực của nữ giới." });
  const apart = item({ markdown: "Thế nào cũng có lực." });
  const reversed = item({ markdown: "Lực thế." });
  const acrossFields = item({ title: "Thế", markdown: "Lực." });
  const issues = [{ so: 1, items: [together, apart, reversed, acrossFields] }];
  const found = search(issues, "Thế lực", 1);
  assert.equal(found.resultCount, 1);
  assert.deepEqual(hitTexts(found.groups[0].results[0]), ["text:thế-lực"]);
});

test("Hits are found in the title, the header line and the text as rendered", () => {
  const one = item({
    muc: "Gia chánh",
    title: "Cách nấu cơm",
    authors: ["Nguyễn Thị Cơm"],
    markdown: "Nấu **cơm** cho ngon (1).\n\n[^1]: Cơm tấm.",
  });
  const found = search([{ so: 1, items: [one] }], "com", 1);
  assert.deepEqual(hitTexts(found.groups[0].results[0]), [
    "title:cơm",
    "header:Cơm",
    "text:cơm",
    "text:Cơm",
  ]);
  assert.equal(fieldsOf(one).header, "Gia chánh · Nguyễn Thị Cơm");
  assert.equal(fieldsOf(one).text, "Nấu cơm cho ngon (1).\n(1) Cơm tấm.");
});

test("a title the text already shows is not counted again", () => {
  const one = item({
    title: "Bài ca khuyên…",
    markdown: "## BÀI CA KHUYÊN nữ giới\n\nHãy nghe.",
  });
  const found = search([{ so: 1, items: [one] }], "khuyen", 1);
  const [result] = found.groups[0].results;
  assert.deepEqual(hitTexts(result), ["text:KHUYÊN"]);
  assert.equal(result.inTitle, true);
});

test("within an Issue, Results with the query in their title come first", () => {
  const inText = item({ title: "Thơ", markdown: "Nói về con gái." });
  const inTitle = item({ title: "Con gái nên học", markdown: "Thơ." });
  const found = search([{ so: 1, items: [inText, inTitle] }], "con gai", 1);
  assert.deepEqual(
    found.groups[0].results.map(({ item }) => item.id),
    [inTitle.id, inText.id]
  );
});

test("Results are grouped by Issue, the open Issue first and then in issue order", () => {
  const issues = [1, 2, 3].map((so) => ({
    so,
    items: [item({ markdown: `Số ${so}: phụ nữ.` })],
  }));
  const found = search(issues, "phu nu", 2);
  assert.deepEqual(
    found.groups.map(({ so }) => so),
    [2, 1, 3]
  );
  assert.equal(found.resultCount, 3);
  assert.equal(found.issueCount, 3);
});

test("a query under 2 characters, or one found nowhere, has no Results", () => {
  const issues = [{ so: 1, items: [item({ markdown: "a b c đ" })] }];
  for (const query of ["", " ", "a", "đ", '"a"', "khong co"]) {
    const found = search(issues, query, 1);
    assert.deepEqual(
      [found.groups, found.resultCount, found.hitCount, found.steps],
      [[], 0, 0, []],
      query
    );
  }
});

test("steps visit every Hit across articles and Issues, wrapping both ways", () => {
  const first = item({ title: "Một", markdown: "Gái đảm, gái hiền." });
  const second = item({ title: "Hai", markdown: "Con gái." });
  const other = item({ title: "Ba", markdown: "Gái." });
  const found = search(
    [
      { so: 1, items: [other] },
      { so: 2, items: [first, second] },
    ],
    "gai",
    2
  );
  assert.deepEqual(found.steps, [
    { so: 2, id: first.id, hit: 0 },
    { so: 2, id: first.id, hit: 1 },
    { so: 2, id: second.id, hit: 0 },
    { so: 1, id: other.id, hit: 0 },
  ]);
  assert.equal(found.hitCount, 4);
  assert.equal(stepFrom(found, 3, 1), 0);
  assert.equal(stepFrom(found, 0, -1), 3);
  assert.equal(stepFrom(found, 1, 1), 2);
});

test("Latin must start and end a word, but Hán and Nôm are found anywhere", () => {
  const one = item({ markdown: "Gia chánh: hạnh-kiểm, Khánh-hội, anh. 女界鐘" });
  const issues = [{ so: 1, items: [one] }];
  assert.deepEqual(hitTexts(search(issues, "hanh", 1).groups[0].results[0]), [
    "text:hạnh",
  ]);
  assert.equal(search(issues, "an", 1).resultCount, 0);
  assert.deepEqual(hitTexts(search(issues, "界鐘", 1).groups[0].results[0]), [
    "text:界鐘",
  ]);
});

test("a phrase spans spaces, hyphens and line breaks, but not the text's punctuation", () => {
  const broken = item({ markdown: "Cái thế\nlực ấy." });
  const sentence = item({ markdown: "Đã đến lúc tính thế. Lực lượng ta còn ít." });
  const found = search([{ so: 1, items: [broken, sentence] }], "the luc", 1);
  assert.deepEqual(found.groups[0].results.map(hitTexts), [["text:thế\nlực"]]);
});

test("quotes and punctuation in the query are ignored, and lone letters kept", () => {
  const one = item({ markdown: "Ông A làm thế-lực." });
  const issues = [{ so: 1, items: [one] }];
  for (const query of ['"thế lực"', "Thế, lực.", "ông a lam"])
    assert.equal(search(issues, query, 1).resultCount, 1, query);
});

test("a title is only taken as shown when the text opens with it", () => {
  const one = item({ title: "Anh", markdown: "Ông Khánh và anh ấy." });
  const inside = item({ title: "Thơ", markdown: "Gia-khánh thơ." });
  const found = search([{ so: 1, items: [one, inside] }], "anh", 1);
  assert.deepEqual(found.groups[0].results.map(hitTexts), [
    ["title:Anh", "text:anh"],
  ]);
  const short = search([{ so: 1, items: [inside] }], "tho", 1);
  assert.deepEqual(hitTexts(short.groups[0].results[0]), [
    "title:Thơ",
    "text:thơ",
  ]);
});
