import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Tools.kieu-tools.tools.glossary");

  return {
    title: `${t("name")} | Digitizing Việt Nam`,
    description: t("description"),
  };
}

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
