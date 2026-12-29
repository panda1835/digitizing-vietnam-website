import type { BookConfig } from "./data";

const folkLiterature = "vietnamese-folk-literature";
const ethnicGroups = "dan-toc-viet-nam-ngon-ngu-van-hoa";

const flatBooks = new Map<string, string>([
  ["truyen-co-dan-gian-cham", "cham"],
  ["truyen-co-co-ho", "coHo"],
  ["truyen-co-ma", "ma"],
]);

export function getBookConfig(
  collectionId: string,
  documentId: string,
  locale: string
): BookConfig | undefined {
  if (collectionId === folkLiterature && documentId === "truyen-co-tich-viet-nam") {
    return {
      id: "kho-tang-truyen-co-tich-viet-nam",
      dataFolder: "kho-tang-truyen-co-tich-viet-nam",
      translationFolder:
        locale === "en" ? "kho-tang-truyen-co-tich-viet-nam-en" : undefined,
      tocShape: "parts",
      prefaceMuc: "loi-noi-dau",
      search: "story-name-index",
      messagesKey: "khoTang",
    };
  }

  const messagesKey = flatBooks.get(documentId);
  if (messagesKey && (collectionId === folkLiterature || collectionId === ethnicGroups)) {
    return {
      id: documentId,
      dataFolder: documentId,
      tocShape: "flat",
      prefaceMuc: "loi-gioi-thieu",
      search: "story-titles",
      messagesKey,
    };
  }
}
