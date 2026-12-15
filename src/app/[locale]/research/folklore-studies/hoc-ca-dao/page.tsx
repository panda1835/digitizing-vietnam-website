import { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/common/PageHeader";
import { HocCaDaoContent } from "@/components/tools/folklore-studies/HocCaDaoContent";
import path from "path";
import fs from "fs/promises";

export async function generateMetadata({
  params: { locale },
}: {
  params: { locale: string };
}): Promise<Metadata> {
  const t = await getTranslations();
  return {
    title: `${t(
      "Tools.folklore-studies.hoc-ca-dao.title"
    )} | Digitizing Việt Nam`,
  };
}

export default async function HocCaDaoSubpage({
  params: { locale },
}: {
  params: { locale: string };
}) {
  setRequestLocale(locale);
  const t = await getTranslations();

  let initialData = [];
  try {
    const dataFilePath = path.join(
      process.cwd(),
      "public/data/folklore-studies/learning-data.json"
    );
    const fileContents = await fs.readFile(dataFilePath, "utf8");
    initialData = JSON.parse(fileContents);
  } catch (error) {
    console.error("Failed to load learning data on server:", error);
  }

  return (
    <div className="flex flex-col items-center w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="w-full mb-20">
        <PageHeader
          title={t("Tools.folklore-studies.hoc-ca-dao.title")}
          subtitle={t("Tools.folklore-studies.hoc-ca-dao.subtitle")}
          breadcrumbItems={[
            { label: t("ResearchHub.title"), href: "research" },
            {
              label: t("Tools.folklore-studies.name"),
              href: "research/folklore-studies",
            },
            { label: t("Tools.folklore-studies.hoc-ca-dao.title") },
          ]}
          locale={locale}
        />

        <div className="mt-8 w-full">
          <HocCaDaoContent locale={locale} initialData={initialData} />
        </div>
      </div>
    </div>
  );
}
