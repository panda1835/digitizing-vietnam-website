import { TaberdDictionaryEntry } from "./types";

const scanBaseUrl = "https://iiif.digitizingvietnam.com/iiif/2/taberd";

export function getTaberdScanUrl(scanId: string, height: number | null = null) {
  const size = height ? `${height},` : "full";
  return `${scanBaseUrl}/${scanId}.jpg/full/${size}/0/default.jpg`;
}

export function getTaberdEntryScanIds(pages: string) {
  return pages
    .split(",")
    .map((page) => `taberd-${(Number(page) + 68).toString().padStart(4, "0")}`);
}

export const getImageUrl = (
  character: TaberdDictionaryEntry | null,
  height: number | null = null
) => {
  if (!character || !character.pages) {
    return [scanBaseUrl];
  }
  return getTaberdEntryScanIds(character.pages).map((scanId) =>
    getTaberdScanUrl(scanId, height)
  );
};
