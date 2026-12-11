import { Suspense } from "react";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import {
  getCollectionCanonical,
  getCollectionLanguages,
  SITE_URL,
} from "@/utils/seo";
import Reader from "./_components/Reader";

const SLUG = "nu-gioi-chung-exprimental";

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

export default function Page({ params: { locale } }: Props) {
  setRequestLocale(locale);
  return (
    <Suspense>
      <Reader />
    </Suspense>
  );
}
