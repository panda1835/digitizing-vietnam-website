const vi = {
  contents: "Mục lục",
  issues: "Các số báo",
  sections: "Các mục",
  titles: "Các bài",
  issue: (so: number) => `Số ${so}`,
  issueDate: (so: number, date: string) => {
    const [year, month, day] = date.split("-").map(Number);
    return `Số ${so} – ${day}/${month}/${year}`;
  },
  text: "Văn bản",
  scan: "Bản chụp",
  viewScan: "Xem bản chụp",
  copyLink: "Chép liên kết",
  copied: "Đã chép liên kết",
  copyFailed: "Không chép được liên kết",
  issueNotFound: "Không tìm thấy số này",
  itemNotFound: "Không tìm thấy bài này",
  loading: "Đang tải…",
  loadFailed: "Không tải được.",
  retry: "Thử lại",
  picture: "Hình",
  illegible: "Không đọc được",
  footnote: (n: string) => `Chú thích ${n}`,
  footnotes: "Chú thích",
  read: (title: string) => `Đọc: ${title}`,
  resize: "Kéo để đổi độ rộng hai bên",
  resizeHint: "Kéo để đổi độ rộng; bấm đúp để về mặc định",
  zoomOut: "Thu nhỏ",
  zoomIn: "Phóng to",
  page: (n: number, of: number | string) => `Trang ${n}/${of}`,
};

export type Labels = typeof vi;

const en: Labels = {
  contents: "Contents",
  issues: "Issues",
  sections: "Sections",
  titles: "Items",
  issue: (so) => `No. ${so}`,
  issueDate: (so, date) =>
    `No. ${so} – ${new Date(date).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    })}`,
  text: "Text",
  scan: "Scan",
  viewScan: "View scan",
  copyLink: "Copy link",
  copied: "Link copied",
  copyFailed: "Could not copy the link",
  issueNotFound: "Issue not found",
  itemNotFound: "Item not found",
  loading: "Loading…",
  loadFailed: "Could not load.",
  retry: "Try again",
  picture: "Picture",
  illegible: "Illegible",
  footnote: (n) => `Footnote ${n}`,
  footnotes: "Footnotes",
  read: (title) => `Read: ${title}`,
  resize: "Drag to resize the two sides",
  resizeHint: "Drag to resize; double-click to reset",
  zoomOut: "Zoom out",
  zoomIn: "Zoom in",
  page: (n, of) => `Page ${n}/${of}`,
};

export const labelsFor = (locale: string): Labels =>
  locale === "vi" ? vi : en;
