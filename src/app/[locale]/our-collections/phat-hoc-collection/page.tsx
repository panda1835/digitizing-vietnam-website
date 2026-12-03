import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { PageHeader } from "@/components/common/PageHeader";
import { getCollectionCanonical, getCollectionLanguages } from "@/utils/seo";
import HanNomCollectionItemView from "../han-nom-collection/_components/HanNomCollectionItemView";
import { getPhatHocEntries, PHAT_HOC_COLLECTION_SLUG } from "./_data";

interface PageProps {
  params: { locale: string };
  searchParams?: { page?: string };
}

export async function generateMetadata({
  params: { locale },
  searchParams,
}: PageProps): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: "PhatHocCollection" });
  return {
    title: `${t("title")} | Digitizing Việt Nam`,
    description: t("description"),
    alternates: {
      canonical: getCollectionCanonical(
        locale,
        PHAT_HOC_COLLECTION_SLUG,
        undefined,
        searchParams?.page
      ),
      languages: getCollectionLanguages(
        ["en", "vi"].map((locale) => ({
          locale,
          collectionSlug: PHAT_HOC_COLLECTION_SLUG,
        })),
        searchParams?.page
      ),
    },
  };
}

export default async function PhatHocCollection({
  params: { locale },
}: PageProps) {
  setRequestLocale(locale);
  const t = await getTranslations();
  const title = t("PhatHocCollection.title");
  const items = getPhatHocEntries().map(
    ({ nomFoundationVolumes, ...entry }) => entry
  );

  return (
    <div className="flex w-full flex-col items-center">
      <PageHeader
        title={title}
        subtitle={t("PhatHocCollection.description")}
        breadcrumbItems={[
          {
            label: t("NavigationBar.our-collections"),
            href: "/our-collections",
          },
          { label: title },
        ]}
        locale={locale}
      />
      <HanNomCollectionItemView
        items={items}
        collectionSlug={PHAT_HOC_COLLECTION_SLUG}
        showCatalogFilters
      />
    </div>
  );
}
