import { getKhoTangMetadata } from "../metadata";
import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/common/PageHeader";
import { TraCuuContent } from "@/components/tools/kho-tang-tuc-ngu/TraCuuContent";

export function generateMetadata({
  params: { locale },
}: {
  params: { locale: string };
}) {
  return getKhoTangMetadata(locale, "lookup");
}

export default async function KhoTangTraCuuPage({
  params: { locale },
}: {
  params: { locale: string };
}) {
  setRequestLocale(locale);
  const t = await getTranslations();

  return (
    <main className="flex flex-col items-center w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="w-full mb-20">
        <PageHeader
          title={t("Tools.folklore-studies.kho-tang.list-title")}
          subtitle={t("Tools.folklore-studies.kho-tang.list-subtitle")}
          breadcrumbItems={[
            { label: t("ResearchHub.title"), href: "research" },
            {
              label: t("Tools.folklore-studies.name"),
              href: "research/folklore-studies",
            },
            {
              label: t("Tools.folklore-studies.kho-tang.title"),
              href: "research/folklore-studies/kho-tang-tuc-ngu",
            },
            { label: t("Tools.folklore-studies.kho-tang.list-title") },
          ]}
          locale={locale}
        />

        <div className="mt-8 w-full">
          {/* The filters live in the URL query, read with useSearchParams. */}
          <Suspense>
            <TraCuuContent />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
