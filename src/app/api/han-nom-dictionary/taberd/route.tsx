import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import type {
  TaberdDictionaryEntry,
  TaberdSearchResponse,
} from "@/app/[locale]/tools/han-nom-dictionaries/taberd/types";
import db from "@/lib/db";
import {
  highlightTaberdEntries,
  searchTaberdOcr,
} from "@/lib/han-nom/taberd-ocr";

async function findEntries(query: string): Promise<TaberdDictionaryEntry[]> {
  if (!query) return [];

  const params = [query.toLowerCase(), query.toLowerCase()];
  try {
    const [rows] = await db.query<(TaberdDictionaryEntry & RowDataPacket)[]>(
      "SELECT * FROM taberd_quoc_ngu WHERE (LOWER(nom) = ? OR LOWER(qn) = ?)",
      params
    );
    return rows;
  } catch {
    const [rows] = await db.query<(TaberdDictionaryEntry & RowDataPacket)[]>(
      "SELECT * FROM taberd_quoc_ngu WHERE (LOWER(nom) = CONVERT(? USING utf8mb4) OR LOWER(qn) = CONVERT(? USING utf8mb4))",
      params
    );
    return rows;
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim() ?? "";
  const includeOcr = searchParams.get("include") === "ocr";

  if (!includeOcr) {
    try {
      return NextResponse.json(await findEntries(query));
    } catch (error) {
      console.error("Taberd dictionary lookup failed", error);
      return NextResponse.json(
        { error: "Taberd dictionary lookup failed" },
        { status: 500 }
      );
    }
  }

  const entriesRequest = findEntries(query)
    .catch((error) => {
      console.error("Taberd dictionary lookup failed", error);
      return null;
    })
    .then((entries) => entries && highlightTaberdEntries(entries, query));
  const [entries, ocr] = await Promise.all([
    entriesRequest,
    searchTaberdOcr(query, Number(searchParams.get("ocrPage"))),
  ]);

  return NextResponse.json<TaberdSearchResponse>({
    entries: entries ?? [],
    ocr,
    entriesUnavailable: entries === null,
  });
}
