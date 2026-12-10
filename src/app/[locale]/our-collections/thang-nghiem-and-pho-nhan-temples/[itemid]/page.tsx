import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";

import { fetcher } from "@/lib/api";
import { getCollectionCanonical, getCollectionLanguages } from "@/utils/seo";
import HanNomItemViewer from "../../han-nom-collection/_components/HanNomItemViewer";
import {
  getPhatHocEntryByItemId,
  PHAT_HOC_COLLECTION_PATH,
  PHAT_HOC_COLLECTION_SLUG,
} from "../_data";

interface PageProps {
  params: { locale: string; itemid: string };
  searchParams?: { canvasId?: string };
}

export function generateMetadata({
  params: { locale, itemid },
}: PageProps): Metadata {
  const entry = getPhatHocEntryByItemId(itemid);
  if (!entry) notFound();

  return {
    title: `${entry.title} | Digitizing Việt Nam`,
    alternates: {
      canonical: getCollectionCanonical(
        locale,
        PHAT_HOC_COLLECTION_SLUG,
        itemid
      ),
      languages: getCollectionLanguages(
        ["en", "vi"].map((locale) => ({
          locale,
          collectionSlug: PHAT_HOC_COLLECTION_SLUG,
          itemSlug: itemid,
        }))
      ),
    },
  };
}

export default async function PhatHocItem({
  params: { locale, itemid },
  searchParams,
}: PageProps) {
  const entry = getPhatHocEntryByItemId(itemid);
  if (!entry) notFound();

  setRequestLocale(locale);

  const query = new URLSearchParams({
    "fields[0]": "title",
    "filters[slug][$eq]": PHAT_HOC_COLLECTION_SLUG,
    locale,
  });
  const url = `${process.env.NEXT_PUBLIC_STRAPI_API_URL}/api/collections?${query}`;
  const data = await fetcher(url, { next: { revalidate: 3600 } });
  const collection = data.data?.[0];
  if (!collection) notFound();

  return (
    <HanNomItemViewer
      locale={locale}
      entry={entry}
      collectionTitle={collection.title}
      collectionPath={PHAT_HOC_COLLECTION_PATH}
      canvasId={searchParams?.canvasId}
    />
  );
}
