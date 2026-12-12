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
import { labelsFor } from "./_data/labels";

type Props = { params: { locale: string } };

export function generateMetadata({ params: { locale } }: Props): Metadata {
  const title = "Nữ Giới Chung | Digitizing Việt Nam";
  const description =
    locale === "vi"
      ? "Đọc tuần báo Nữ Giới Chung (Sài Gòn, 1918): toàn văn bên cạnh bản chụp của từng số báo."
      : "Read the weekly newspaper Nữ Giới Chung (Saigon, 1918): each issue's full text beside its scan.";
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
  const labels = labelsFor(locale);
  return (
    <>
      <PageHeader
        title={labels.collection}
        subtitle={null}
        breadcrumbItems={[
          {
            label: t("NavigationBar.our-collections"),
            href: "our-collections",
          },
          {
            label: labels.collection,
            href: `our-collections/${NU_GIOI_CHUNG_COLLECTION_SLUG}`,
          },
          { label: labels.readNewspaper },
        ]}
        locale={locale}
      />
      <Suspense>
        <Reader />
      </Suspense>
    </>
  );
}
