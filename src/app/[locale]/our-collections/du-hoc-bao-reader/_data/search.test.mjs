// Run as issues.test.mjs says.
import test from "node:test";
import assert from "node:assert/strict";
import "./testHooks.mjs";

const { search, showsTitle, stepFrom, fieldsOf } = await import("./search.ts");

let nextId = 1;
const item = ({
  muc = "Văn uyển",
  title = "Bài",
  authors = [],
  markdown = "",
}) => ({
  id: `p${nextId++}-1`,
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
  const found = search([{ key: "so-1", items: [one] }], "hoc hanh", "so-1");
  assert.deepEqual(hitTexts(found.groups[0].results[0]), ["text:HỌC HÀNH"]);
  const d = search([{ key: "so-1", items: [one] }], "doi", "so-1");
  assert.deepEqual(hitTexts(d.groups[0].results[0]), ["text:Đời"]);
});

test("Hits in decomposed text cover each letter's marks", () => {
  const one = item({ markdown: "Bài ca khuyên nữ giới".normalize("NFD") });
  const found = search([{ key: "so-1", items: [one] }], "nu gioi", "so-1");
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
  const issues = [
    { key: "so-1", items: [together, apart, reversed, acrossFields] },
  ];
  const found = search(issues, "Thế lực", "so-1");
  assert.equal(found.resultCount, 1);
  assert.deepEqual(hitTexts(found.groups[0].results[0]), ["text:thế-lực"]);
});

test("Hits are found in the title, the header line and the text as rendered", () => {
  const one = item({
    muc: "Gia chánh",
    title: "Cách nấu cơm",
    authors: ["Nguyễn Thị Cơm"],
    markdown: "Nấu **cơm** cho ngon.\n\n| | |\n|---|---|\n| Cơm tấm | 1$00 |",
  });
  const found = search([{ key: "so-1", items: [one] }], "com", "so-1");
  assert.deepEqual(hitTexts(found.groups[0].results[0]), [
    "title:cơm",
    "header:Cơm",
    "text:cơm",
    "text:Cơm",
  ]);
  assert.equal(fieldsOf(one).header, "Gia chánh · Nguyễn Thị Cơm");
  assert.equal(fieldsOf(one).text, "Nấu cơm cho ngon.\nCơm tấm\n1$00");
});

test("a title the text already shows is not counted again", () => {
  const one = item({
    title: "Bài ca khuyên…",
    markdown: "## BÀI CA KHUYÊN nữ giới\n\nHãy nghe.",
  });
  const found = search([{ key: "so-1", items: [one] }], "khuyen", "so-1");
  const [result] = found.groups[0].results;
  assert.deepEqual(hitTexts(result), ["text:KHUYÊN"]);
  assert.equal(result.inTitle, true);
});

test("within an Issue, Results with the query in their title come first", () => {
  const inText = item({ title: "Thơ", markdown: "Nói về con gái." });
  const inTitle = item({ title: "Con gái nên học", markdown: "Thơ." });
  const found = search(
    [{ key: "so-1", items: [inText, inTitle] }],
    "con gai",
    "so-1"
  );
  assert.deepEqual(
    found.groups[0].results.map(({ item }) => item.id),
    [inTitle.id, inText.id]
  );
});

test("Results are grouped by Issue, the open Issue first and then in issue order", () => {
  const issues = ["so-1", "so-2", "file-74"].map((key) => ({
    key,
    items: [item({ markdown: `${key}: phụ nữ.` })],
  }));
  const found = search(issues, "phu nu", "so-2");
  assert.deepEqual(
    found.groups.map(({ key }) => key),
    ["so-2", "so-1", "file-74"]
  );
  assert.equal(found.resultCount, 3);
  assert.equal(found.issueCount, 3);
});

test("a query under 2 characters, or one found nowhere, has no Results", () => {
  const issues = [{ key: "so-1", items: [item({ markdown: "a b c đ" })] }];
  for (const query of ["", " ", "a", "đ", '"a"', "khong co"]) {
    const found = search(issues, query, "so-1");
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
      { key: "so-1", items: [other] },
      { key: "so-2", items: [first, second] },
    ],
    "gai",
    "so-2"
  );
  assert.deepEqual(found.steps, [
    { key: "so-2", id: first.id, hit: 0 },
    { key: "so-2", id: first.id, hit: 1 },
    { key: "so-2", id: second.id, hit: 0 },
    { key: "so-1", id: other.id, hit: 0 },
  ]);
  assert.equal(found.hitCount, 4);
  assert.equal(stepFrom(found, 3, 1), 0);
  assert.equal(stepFrom(found, 0, -1), 3);
  assert.equal(stepFrom(found, 1, 1), 2);
});

test("Latin must start and end a word, but Hán and Nôm are found anywhere", () => {
  const one = item({
    markdown: "Gia chánh: hạnh-kiểm, Khánh-hội, anh. 女界鐘",
  });
  const issues = [{ key: "so-1", items: [one] }];
  assert.deepEqual(
    hitTexts(search(issues, "hanh", "so-1").groups[0].results[0]),
    ["text:hạnh"]
  );
  assert.equal(search(issues, "an", "so-1").resultCount, 0);
  assert.deepEqual(
    hitTexts(search(issues, "界鐘", "so-1").groups[0].results[0]),
    ["text:界鐘"]
  );
});

test("a phrase spans spaces, hyphens and line breaks, but not the text's punctuation", () => {
  const broken = item({ markdown: "Cái thế\nlực ấy." });
  const sentence = item({
    markdown: "Đã đến lúc tính thế. Lực lượng ta còn ít.",
  });
  const found = search(
    [{ key: "so-1", items: [broken, sentence] }],
    "the luc",
    "so-1"
  );
  assert.deepEqual(found.groups[0].results.map(hitTexts), [["text:thế\nlực"]]);
});

test("quotes and punctuation in the query are ignored, and lone letters kept", () => {
  const one = item({ markdown: "Ông A làm thế-lực." });
  const issues = [{ key: "so-1", items: [one] }];
  for (const query of ['"thế lực"', "Thế, lực.", "ông a lam"])
    assert.equal(search(issues, query, "so-1").resultCount, 1, query);
});

test("a title is only taken as shown when the text opens with it", () => {
  const one = item({ title: "Anh", markdown: "Ông Khánh và anh ấy." });
  const inside = item({ title: "Thơ", markdown: "Gia-khánh thơ." });
  const found = search([{ key: "so-1", items: [one, inside] }], "anh", "so-1");
  assert.deepEqual(found.groups[0].results.map(hitTexts), [
    ["title:Anh", "text:anh"],
  ]);
  const short = search([{ key: "so-1", items: [inside] }], "tho", "so-1");
  assert.deepEqual(hitTexts(short.groups[0].results[0]), [
    "title:Thơ",
    "text:thơ",
  ]);
});

const textsFound = (markdown, query) => {
  const issues = [{ key: "so-1", items: [item({ markdown })] }];
  const [group] = search(issues, query, "so-1").groups;
  return group ? hitTexts(group.results[0]) : [];
};

test("one Hán or Nôm character is enough, but Latin needs two letters", () => {
  assert.deepEqual(textsFound("保大三年 a", "年"), ["text:年"]);
  assert.deepEqual(textsFound("𢘾 a", "𢘾"), ["text:𢘾"]);
  assert.deepEqual(textsFound("保大三年 a", "a"), []);
});

test("Hits after rare characters are still on the right words", () => {
  assert.deepEqual(textsFound("𢘾𨕀 恩義 Thơ", "恩義"), ["text:恩義"]);
  assert.deepEqual(textsFound("𢘾𨕀 恩義 Thơ", "tho"), ["text:Thơ"]);
  assert.deepEqual(textsFound("恩𨕀義", "𨕀義"), ["text:𨕀義"]);
});

test("an unreadable character is part of its word", () => {
  assert.deepEqual(textsFound("R□sident ident", "ident"), ["text:ident"]);
  assert.deepEqual(textsFound("R□sident", "sident"), []);
  assert.deepEqual(textsFound("權□大人", "大人"), ["text:大人"]);
});

test("French is found with its apostrophes and ligatures, however typed", () => {
  const text = "Société d’Encouragement: une œuvre, un cœur";
  for (const query of [
    "d'encouragement",
    "d’Encouragement",
    "societe d encouragement",
  ])
    assert.equal(textsFound(text, query).length, 1, query);
  assert.deepEqual(textsFound(text, "oeuvre"), ["text:œuvre"]);
  assert.deepEqual(textsFound(text, "œuvre"), ["text:œuvre"]);
  assert.deepEqual(textsFound(text, "ur"), []);
});

test("Hits in tables, verse and headings are on the right words", () => {
  const markdown =
    "## 禮部\n\nThanh niên  \nTìm nước\n\n| | |\n|---|---|\n| **Bà Lễ** | 73.00 |";
  assert.deepEqual(textsFound(markdown, "nien tim"), ["text:niên\nTìm"]);
  assert.deepEqual(textsFound(markdown, "ba le"), ["text:Bà Lễ"]);
  assert.deepEqual(textsFound(markdown, "禮"), ["text:禮"]);
});

test("a title is shown unless the text opens with it or it only repeats the Mục", () => {
  const shown = (each) => showsTitle(item(each));
  assert.equal(shown({ title: "Thơ cụ Lễ", markdown: "## 禮部刑部" }), true);
  assert.equal(
    shown({ title: "Thơ-cụ Lễ…", markdown: "**THƠ CỤ LỄ** và" }),
    false
  );
  assert.equal(
    shown({ muc: "Bìa", title: "Bìa", markdown: "DU-HỌC-BÁO" }),
    false
  );
  assert.equal(shown({ title: "Thơ", markdown: "Thời gian" }), true);
  // Punctuation is no difference, but a note the text lacks must stay findable.
  assert.equal(
    shown({ title: "Toát biên, việc Hội.", markdown: "## Toát biên việc Hội" }),
    false
  );
  assert.equal(shown({ title: "上諭 奉", markdown: "## 上諭，奉" }), false);
  assert.equal(shown({ title: "上諭", markdown: "## 上諭\n\n奉" }), false);
  assert.equal(
    shown({ title: "Toát biên (chữ Hán)", markdown: "## Toát biên" }),
    true
  );
});

test("Hán is found across line breaks and spacing, which part no words in it", () => {
  assert.deepEqual(textsFound("遊\n學", "遊學"), ["text:遊\n學"]);
  assert.deepEqual(textsFound("恩 義 會 員 Thơ", "會員"), ["text:會 員"]);
  assert.deepEqual(textsFound("恩義會員", "恩義 會員"), ["text:恩義會員"]);
  assert.deepEqual(textsFound("會員 Thơ", "會員 thơ"), ["text:會員 Thơ"]);
});

test("every Result has a Hit the page shows", () => {
  const one = item({ title: "Thơ lai cảo", markdown: "## Thơ: lai cảo" });
  assert.equal(
    search([{ key: "so-1", items: [one] }], "tho lai", "so-1").resultCount,
    0
  );
});
