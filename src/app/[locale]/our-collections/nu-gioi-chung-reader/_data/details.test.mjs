// Run with: node --test "src/app/[[]locale]/our-collections/nu-gioi-chung-reader/_data/*.test.mjs"
// (--test reads paths as globs, so "[locale]" must be escaped as "[[]locale]".)
import { registerHooks } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";

// Next resolves extensionless imports; plain Node needs telling.
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch {
      return next(`${specifier}.ts`, context);
    }
  },
});
const { detailRows } = await import("./details.ts");

const field = (enLabel, viLabel, en, vi) => ({
  label: { en: enLabel, vi: viLabel },
  value: { en, vi },
});

test("rows follow the page's order, then any other field as the backend lists them", () => {
  const fields = [
    field("Edition", "Phiên bản", "First", "Thứ nhất"),
    field("Access Condition", "Điều kiện truy cập", "Open", "Mở"),
    field("Subjects", "Chủ đề", "Journalism", "Báo chí"),
    field("Languages", "Ngôn ngữ", "French", "Tiếng Pháp"),
    field("Format", "Định dạng", "Print", "Bản in"),
    field("Date Created", "Ngày tạo", "1918", "1918"),
    field("Place of Publication", "Nơi xuất bản", "Saigon", "Sài Gòn"),
    field("Resource Types", "Loại tài nguyên", "Paper", "Báo"),
    field("Contributor", "Người đóng góp", "An editor", "Chủ bút"),
    field("Publisher", "Nhà xuất bản", "A press", "Nhà in"),
    field("Abstract", "Tóm tắt", "A summary", "Bản tóm tắt"),
    field("Title", "Tiêu đề", "Women's Bell", "Nữ Giới Chung"),
  ];
  assert.deepEqual(
    detailRows(fields, "vi").map(({ label }) => label),
    [
      "Tiêu đề",
      "Tóm tắt",
      "Người đóng góp",
      "Nhà xuất bản",
      "Loại tài nguyên",
      "Nơi xuất bản",
      "Ngày tạo",
      "Định dạng",
      "Ngôn ngữ",
      "Chủ đề",
      "Điều kiện truy cập",
      "Phiên bản",
    ]
  );
  assert.deepEqual(detailRows(fields, "en")[0], {
    label: "Title",
    value: "Women's Bell",
  });
});

test("a field with no value in the reader's language is left out", () => {
  const fields = [
    field("Title", "Tiêu đề", "Women's Bell", ""),
    field("Abstract", "Tóm tắt", null, null),
    field("Subjects", "Chủ đề", "  ", "Báo & Tạp chí"),
    { label: { en: "Edition", vi: "Phiên bản" }, value: {} },
  ];
  assert.deepEqual(detailRows(fields, "vi"), [
    { label: "Chủ đề", value: "Báo & Tạp chí" },
  ]);
  assert.deepEqual(detailRows(fields, "en"), [
    { label: "Title", value: "Women's Bell" },
  ]);
});

const ACCESS =
  "Open access for educational and research purposes; commercial use prohibited.";
const values = (fields, locale) =>
  detailRows(fields, locale).map(({ value }) => value);

test("values the backend gives in English are put into Vietnamese, and only there", () => {
  const fields = [
    field("Resource Types", "Loại tài nguyên", "Image", "Image"),
    field("Place of Publication", "Nơi xuất bản", "Vietnam", "Vietnam"),
    field("Format", "Định dạng", "Digital", "Digital"),
    field("Access Condition", "Điều kiện truy cập", ACCESS, ACCESS),
  ];
  assert.deepEqual(values(fields, "vi"), [
    "Hình ảnh",
    "Việt Nam",
    "Kỹ thuật số",
    "Nguồn tài liệu mở cho mục đích giáo dục và nghiên cứu; mọi mục đích thương mại đều bị CẤM.",
  ]);
  assert.deepEqual(values(fields, "en"), [
    "Image",
    "Vietnam",
    "Digital",
    ACCESS,
  ]);
});

test("a text's resource type is put into Vietnamese, and only there", () => {
  const fields = [field("Resource Types", "Loại tài nguyên", "Text", "Text")];
  assert.deepEqual(values(fields, "vi"), ["Văn bản"]);
  assert.deepEqual(values(fields, "en"), ["Text"]);
});

test("the date is printed as the page prints dates in each language", () => {
  const fields = [
    field("Date Created", "Ngày tạo", "1918-02-01", "1918-02-01"),
  ];
  assert.deepEqual(values(fields, "vi"), ["1/2/1918"]);
  assert.deepEqual(values(fields, "en"), ["1 February 1918"]);
});

test("a date that is not a full one is shown as the backend gives it", () => {
  const fields = [field("Date Created", "Ngày tạo", "1918", "1918")];
  assert.deepEqual(values(fields, "vi"), ["1918"]);
  assert.deepEqual(values(fields, "en"), ["1918"]);
});
