import { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/common/PageHeader";
import { TuDienContent } from "@/components/tools/folklore-studies/TuDienContent";

export async function generateMetadata({
  params: { locale },
}: {
  params: { locale: string };
}): Promise<Metadata> {
  const t = await getTranslations();
  return {
    title: `${t("Tools.folklore-studies.tu-dien.title")} | Digitizing Việt Nam`,
  };
}

export default async function TuDienSubpage({
  params: { locale },
}: {
  params: { locale: string };
}) {
  setRequestLocale(locale);
  const t = await getTranslations();

  return (
    <div className="flex flex-col items-center w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="w-full mb-20">
        <PageHeader
          title={t("Tools.folklore-studies.tu-dien.title")}
          subtitle={
            <span
              dangerouslySetInnerHTML={{
                __html: t.raw("Tools.folklore-studies.tu-dien.intro"),
              }}
            />
          }
          breadcrumbItems={[
            { label: t("ResearchHub.title"), href: "research" },
            {
              label: t("Tools.folklore-studies.name"),
              href: "research/folklore-studies",
            },
            { label: t("Tools.folklore-studies.tu-dien.title") },
          ]}
          locale={locale}
        />

        <div className="mt-8 w-full">
          <TuDienContent locale={locale} />
        </div>
      </div>
    </div>
  );
}
