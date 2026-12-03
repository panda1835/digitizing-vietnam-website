import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";

import { getCollectionCanonical, getCollectionLanguages } from "@/utils/seo";
import HanNomItemViewer from "../../han-nom-collection/_components/HanNomItemViewer";
import {
  getPhatHocEntryByItemId,
  getPhatHocFallback,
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

  return (
    <HanNomItemViewer
      locale={locale}
      entry={entry}
      collectionTitle={getPhatHocFallback(locale).title}
      collectionPath={PHAT_HOC_COLLECTION_PATH}
      canvasId={searchParams?.canvasId}
    />
  );
}
