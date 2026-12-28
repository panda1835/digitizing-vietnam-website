import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import RadicalsClient from "./RadicalsClient";
import db from "@/lib/db";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Tools.han-nom-tools.tools.radicals");
  return { title: `${t("name")} | Digitizing Việt Nam` };
}

interface Radical {
  id: number;
  hn: string;
  URN: string;
  strokes: number;
  name: string;
  definition: string;
}

async function getRadicals(): Promise<Radical[]> {
  try {
    const [radicals] = await db.query(
      `SELECT id, hn, URN, strokes, name, definition 
       FROM radicals 
       ORDER BY CAST(URN AS UNSIGNED)`
    );
    return radicals as Radical[];
  } catch (error) {
    console.error("Error fetching radicals:", error);
    return [];
  }
}

export default async function RadicalsPage() {
  const radicals = await getRadicals();

  return (
    <div className="my-20">
      <RadicalsClient initialRadicals={radicals} />
    </div>
  );
}
