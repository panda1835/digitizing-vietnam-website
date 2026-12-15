import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SITE_URL } from "@/utils/seo";

/** Both book pages share the folklore research hub's social preview image. */
export async function getKhoTangMetadata(
  locale: string,
  page: "intro" | "lookup"
): Promise<Metadata> {
  const t = await getTranslations({
    locale,
    namespace: "Tools.folklore-studies",
  });
  const title = `${t(`kho-tang.seo.${page}.title`)} | Digitizing Việt Nam`;
  const description = t(`kho-tang.seo.${page}.description`);
  const path = `/research/folklore-studies/kho-tang-tuc-ngu${
    page === "lookup" ? "/tra-cuu" : ""
  }`;
  const url = `${SITE_URL}/${locale}${path}`;
  const image = {
    url: `${SITE_URL}/images/research-hub/opengraph-image.png`,
    width: 1200,
    height: 630,
    alt: t("seo.image-alt"),
  };

  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: { en: `${SITE_URL}/en${path}`, vi: `${SITE_URL}/vi${path}` },
    },
    openGraph: {
      type: "website",
      siteName: "Digitizing Việt Nam",
      title,
      description,
      url,
      locale: locale === "vi" ? "vi_VN" : "en_US",
      alternateLocale: locale === "vi" ? "en_US" : "vi_VN",
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}
