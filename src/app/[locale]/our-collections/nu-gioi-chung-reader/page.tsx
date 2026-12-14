import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import {
  getCollectionCanonical,
  getCollectionLanguages,
  SITE_URL,
} from "@/utils/seo";
import { PageHeader } from "@/components/common/PageHeader";
import Reader from "./_components/Reader";
import {
  NU_GIOI_CHUNG_COLLECTION_SLUG,
  READER_SLUG as SLUG,
} from "./_data/collection";

type Props = { params: { locale: string } };

export async function generateMetadata({
  params: { locale },
}: Props): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: "NuGioiChungReader" });
  const title = "Nữ Giới Chung | Digitizing Việt Nam";
  const description = t("metaDescription");
  const images = [`${SITE_URL}/opengraph-image.png`];
  const canonical = getCollectionCanonical(locale, SLUG);
  return {
    title,
    description,
    alternates: {
      canonical,
      languages: getCollectionLanguages([
        { locale: "en", collectionSlug: SLUG },
        { locale: "vi", collectionSlug: SLUG },
      ]),
    },
    openGraph: {
      title,
      description,
      url: canonical,
      locale: locale === "vi" ? "vi_VN" : "en_US",
      images,
    },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export default async function Page({ params: { locale } }: Props) {
  setRequestLocale(locale);
  const t = await getTranslations();
  return (
    <>
      <PageHeader
        title={t("NuGioiChungReader.title")}
        subtitle={null}
        breadcrumbItems={[
          {
            label: t("NavigationBar.our-collections"),
            href: "our-collections",
          },
          {
            label: t("NuGioiChungReader.title"),
            href: `our-collections/${NU_GIOI_CHUNG_COLLECTION_SLUG}`,
          },
          { label: t("NuGioiChungReader.readNewspaper") },
        ]}
        locale={locale}
      />
      <Suspense>
        <Reader />
      </Suspense>
    </>
  );
}
