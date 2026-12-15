import { getKhoTangMetadata } from "./metadata";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/common/PageHeader";
import { IntroContent } from "@/components/tools/kho-tang-tuc-ngu/IntroContent";
import { routing } from "@/i18n/routing";

export function generateMetadata({
  params: { locale },
}: {
  params: { locale: string };
}) {
  return getKhoTangMetadata(locale, "intro");
}

// Prerendered, so intro.md is read from disk at build time only.
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function KhoTangTucNguPage({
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
          title={t("Tools.folklore-studies.kho-tang.title")}
          subtitle={t("Tools.folklore-studies.kho-tang.intro-subtitle")}
          breadcrumbItems={[
            { label: t("ResearchHub.title"), href: "research" },
            {
              label: t("Tools.folklore-studies.name"),
              href: "research/folklore-studies",
            },
            { label: t("Tools.folklore-studies.kho-tang.title") },
          ]}
          locale={locale}
        />

        <div className="mt-8 w-full">
          <IntroContent
            enterLabel={t("Tools.folklore-studies.kho-tang.enter-list")}
            enterAlphabetLabel={t(
              "Tools.folklore-studies.kho-tang.enter-alphabet"
            )}
            enterTopicsLabel={t("Tools.folklore-studies.kho-tang.enter-topics")}
            tocLabel={t("Tools.folklore-studies.kho-tang.toc")}
          />
        </div>
      </div>
    </main>
  );
}
