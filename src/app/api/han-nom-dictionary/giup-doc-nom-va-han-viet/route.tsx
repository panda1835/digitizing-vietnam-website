import { NextResponse } from "next/server";
import { parseStringPromise } from "xml2js";
import db from "@/lib/db";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);

    const query = searchParams.get("q")?.trim() ?? "";

    if (!query) {
      return NextResponse.json({ error: "Missing query" }, { status: 400 });
    }
    let data;
    try {
      [data] = await db.query(
        `SELECT * FROM giupdoc WHERE (LOWER(qn) = ? OR LOWER(uni) = CONVERT(? USING utf8mb4))`,
        [query.toLowerCase(), query.toLowerCase()]
      );
    } catch (error) {
      [data] = await db.query(
        `SELECT * FROM giupdoc WHERE (LOWER(qn) = CONVERT(? USING utf8mb4) OR LOWER(uni) = CONVERT(? USING utf8mb4))`,
        [query.toLowerCase(), query.toLowerCase()]
      );
    }

    const returnData = await Promise.all(
      (data as Array<any>).map(async (row) => {
        // Parse the XML string
        const parsedPinyin = await parseStringPromise(row.pinyin);
        const parsedText = await parseStringPromise(row.text);
        return {
          qn: row.qn,
          uni: row.uni,
          pinyin: parsedPinyin,
          text: parsedText,
        };
      })
    );

    return NextResponse.json(returnData, { status: 200 });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
