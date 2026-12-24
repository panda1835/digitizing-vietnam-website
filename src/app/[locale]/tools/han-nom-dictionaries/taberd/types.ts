import type { ScanBox } from "@/components/common/ScanHighlights";

export type TaberdDictionaryEntry = {
  id: number;
  nom: string;
  qn: string;
  pages: string;
  cols: string;
  scanBoxes?: Record<string, ScanBox[]>;
};

export type TaberdOcrMatch = {
  scanId: string;
  page: number;
  line: number;
  snippet: string;
  context: string | null;
  boxes: ScanBox[];
};

export type TaberdOcrSearch = {
  matches: TaberdOcrMatch[];
  total: number;
  page: number;
  pageCount: number;
};

export type TaberdSearchResponse = {
  entries: TaberdDictionaryEntry[];
  ocr: TaberdOcrSearch;
  entriesUnavailable: boolean;
};
