import { getHanNomManifestEntries } from "../../han-nom-collection/_data";
import thangNghiem from "./chua-thang-nghiem.json";
import phoNhan from "./chua-pho-nhan.json";

export const PHAT_HOC_COLLECTION_SLUG = "phat-hoc-collection";
export const PHAT_HOC_COLLECTION_PATH = `/our-collections/${PHAT_HOC_COLLECTION_SLUG}`;

export function getPhatHocFallback(locale: string) {
  return {
    title: "Phật học",
    abstract:
      locale === "vi"
        ? "Khám phá các văn bản Hán-Nôm của chùa Thắng Nghiêm và chùa Phổ Nhân, do Hội Bảo tồn Di sản chữ Nôm số hóa và được Thư viện Đại học Columbia cung cấp."
        : "Explore Hán-Nôm texts from Chùa Thắng Nghiêm and Chùa Phổ Nhân, digitized by the Vietnamese Nôm Preservation Foundation and available through Columbia University Libraries.",
  };
}

const columbiaByDoi = new Map(
  getHanNomManifestEntries().map((entry) => [entry.doi, entry])
);

const entries = [thangNghiem, phoNhan]
  .flatMap(({ pagoda, documents }) =>
    documents.map(({ doi, title, nomFoundationVolumes }) => {
      const entry = columbiaByDoi.get(doi);
      if (!entry) {
        throw new Error(`Missing Columbia Hán-Nôm metadata for ${doi}`);
      }

      const otherTitles = new Set(
        entry.otherTitles.map((value) => value.normalize("NFC"))
      );
      for (const volume of nomFoundationVolumes) {
        otherTitles.add(volume.title);
        if (volume.hanNomTitle) otherTitles.add(volume.hanNomTitle);
      }
      otherTitles.delete(title);

      return {
        ...entry,
        title,
        otherTitles: Array.from(otherTitles),
        pagodas: [pagoda],
      };
    })
  )
  .sort((a, b) => a.title.localeCompare(b.title, "vi"));

export const getPhatHocEntries = () => entries;

export const getPhatHocEntryByItemId = (itemId: string) =>
  entries.find((entry) => entry.itemId === itemId);
