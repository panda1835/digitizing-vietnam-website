import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";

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
  const t = await getTranslations("PhatHocCollection");

  return (
    <HanNomItemViewer
      locale={locale}
      entry={entry}
      collectionTitle={t("title")}
      collectionPath={PHAT_HOC_COLLECTION_PATH}
      canvasId={searchParams?.canvasId}
    >
      <section className="mt-8 border-t pt-6" aria-labelledby="source-volumes">
        <h2 id="source-volumes" className="text-xl font-medium">
          {t("source-volumes")}
        </h2>
        <p className="mt-2">{entry.pagodas.join(", ")}</p>
        <ul className="mt-3 space-y-2">
          {entry.nomFoundationVolumes.map((volume) => (
            <li key={volume.vnpfId}>
              <a
                href={volume.catalogUrl}
                className="underline underline-offset-2 hover:text-branding-brown"
              >
                {volume.title}
              </a>
              <span className="ml-2 text-sm text-gray-600">
                {volume.shelfmark}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-4">
          <a
            href={`https://dlc.library.columbia.edu/catalog/${entry.pid}`}
            className="underline underline-offset-2 hover:text-branding-brown"
          >
            {t("columbia-record")}
          </a>
        </p>
      </section>
    </HanNomItemViewer>
  );
}
