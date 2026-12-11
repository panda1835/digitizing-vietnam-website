import { formatIssueDate, type DetailField } from "./issues";

export type DetailRow = { label: string; value: string };

/** Fields the page lists first, by the backend's English label. */
const ORDER = [
  "Title",
  "Abstract",
  "Contributor",
  "Publisher",
  "Resource Types",
  "Place of Publication",
  "Date Created",
  "Format",
  "Languages",
  "Subjects",
  "Access Condition",
];

/** The CMS holds these in English for both languages. */
const IN_VIETNAMESE = new Map([
  ["Image", "Hình ảnh"],
  ["Text", "Văn bản"],
  ["Vietnam", "Việt Nam"],
  ["Digital", "Kỹ thuật số"],
  [
    "Open access for educational and research purposes; commercial use prohibited.",
    "Nguồn tài liệu mở cho mục đích giáo dục và nghiên cứu; mọi mục đích thương mại đều bị CẤM.",
  ],
]);

const FULL_DATE = /^\d{4}-\d{2}-\d{2}$/;

function shown(text: string, locale: string) {
  if (FULL_DATE.test(text)) return formatIssueDate(text, locale);
  return (locale === "vi" && IN_VIETNAMESE.get(text)) || text;
}

const rank = ({ label }: DetailField) => {
  const at = ORDER.indexOf(label.en);
  return at === -1 ? ORDER.length : at;
};

/** The rows the Thông tin tab shows for one Issue; blank fields are left out. */
export function detailRows(fields: DetailField[], locale: string): DetailRow[] {
  const lang = locale === "vi" ? "vi" : "en";
  return [...fields]
    .sort((a, b) => rank(a) - rank(b))
    .flatMap(({ label, value }) => {
      const text = value[lang]?.trim();
      return text ? [{ label: label[lang], value: shown(text, lang) }] : [];
    });
}
