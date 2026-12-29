// Run as issues.test.mjs says.
import test from "node:test";
import assert from "node:assert/strict";
import "./testHooks.mjs";

const { blocksOf, plainText, renderedText, runsOf, languageOf } = await import(
  "./itemText.ts"
);

test("both heading levels, verse and prose are told apart", () => {
  assert.deepEqual(
    blocksOf("## 禮部\n\n### Thơ\nThanh niên  \nTìm nước\n\n1. Một"),
    [
      { kind: "heading", level: 2, text: "禮部" },
      { kind: "heading", level: 3, text: "Thơ" },
      { kind: "lines", lines: ["Thanh niên", "Tìm nước"] },
      { kind: "lines", lines: ["1. Một"] },
    ]
  );
});

test("a table's empty heading row is dropped, and its rows stay rows", () => {
  assert.deepEqual(blocksOf("| | |\n|---|---|\n| Kontum | 73.00 |\n| | 5 |"), [
    {
      kind: "table",
      head: [],
      rows: [
        ["Kontum", "73.00"],
        ["", "5"],
      ],
    },
  ]);
});

test("a table keeps every printed heading row", () => {
  assert.deepEqual(
    blocksOf("| 名譽會 | |\n| 會主 | 會員 |\n|---|---|\n| 大人 | 武廉 |"),
    [
      {
        kind: "table",
        head: [
          ["名譽會", ""],
          ["會主", "會員"],
        ],
        rows: [["大人", "武廉"]],
      },
    ]
  );
});

test("a table may have no heading, or no outer bars", () => {
  assert.deepEqual(blocksOf("Danh sách:\n| Bà | 1 |\n| Ông | 2 |\nHết"), [
    { kind: "lines", lines: ["Danh sách:"] },
    {
      kind: "table",
      head: [],
      rows: [
        ["Bà", "1"],
        ["Ông", "2"],
      ],
    },
    { kind: "lines", lines: ["Hết"] },
  ]);
  assert.deepEqual(blocksOf("范廷藹 | 壹萬貫\n黎中正 | 壹萬貫"), [
    {
      kind: "table",
      head: [],
      rows: [
        ["范廷藹", "壹萬貫"],
        ["黎中正", "壹萬貫"],
      ],
    },
  ]);
});

test("bold, unreadable characters and drawings are marked out in a line", () => {
  assert.deepEqual(runsOf("Ông **Đ□n** 10*000 [Timbre] [Hình: ngôi chùa]"), [
    { kind: "text", text: "Ông " },
    {
      kind: "bold",
      runs: [
        { kind: "text", text: "Đ" },
        { kind: "illegible", text: "□" },
        { kind: "text", text: "n" },
      ],
    },
    { kind: "text", text: " 10*000 [Timbre] " },
    { kind: "drawing", text: "ngôi chùa" },
  ]);
  assert.deepEqual(runsOf("□□□年"), [
    { kind: "illegible", text: "□□□" },
    { kind: "text", text: "年" },
  ]);
});

const markdown =
  "## **Chùa** □\n\n[Hình: ngôi chùa]\n\n| | |\n|---|---|\n| **Bà** | 1 |\n| | 2 |\n\nMột  \nHai";

test("the text searched is the text drawn, a line for each line and cell", () => {
  assert.equal(renderedText(markdown), "Chùa □\nngôi chùa\nBà\n1\n2\nMột\nHai");
});

test("copied text has no Markdown, and tabs between a table's cells", () => {
  assert.equal(
    plainText(markdown),
    "Chùa □\n\n[Hình: ngôi chùa]\n\nBà\t1\n\t2\n\nMột\nHai"
  );
});

test("a drawing inside bold is copied as a drawing", () => {
  assert.equal(
    plainText("**Chùa [Hình: ngôi chùa]**"),
    "Chùa [Hình: ngôi chùa]"
  );
});

test("a Version is known by the language most of its text is in", () => {
  const cases = [
    ["## 東法留學保助會\n\n第四條 會員", "han"],
    ["## Điều lệ hội\n\nHội Đông-Pháp du-học 保助", "quocNgu"],
    ["## Discours\n\nMonsieur le Résident, à Huế, a été élevé là.", "french"],
    ["[Hình: ngôi chùa có hai con rồng]\n\n留學報", "han"],
    ["| 阮文 | 五元 |\n|---|---|\n| 黎氏 | 三元 |", "han"],
  ];
  for (const [markdown, language] of cases)
    assert.equal(languageOf(markdown), language, markdown);
});
