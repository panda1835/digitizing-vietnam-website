import { getCollectionCanonical, getCollectionLanguages } from "@/utils/seo";
import { getTranslations } from "next-intl/server";
import { Metadata } from "next";

import HanNomItemViewer, {
  type IIIFManifest,
} from "../_components/HanNomItemViewer";
import { getHanNomManifestEntryByItemId } from "../_data";

export async function generateMetadata({
  params,
}: {
  params: { locale: string; itemid: string };
}): Promise<Metadata> {
  const entry = getHanNomManifestEntryByItemId(params.itemid);
  const alternates = {
    canonical: getCollectionCanonical(
      params.locale,
      "han-nom-collection",
      params.itemid
    ),
    languages: entry
      ? getCollectionLanguages([
          {
            locale: "en",
            collectionSlug: "han-nom-collection",
            itemSlug: params.itemid,
          },
          {
            locale: "vi",
            collectionSlug: "han-nom-collection",
            itemSlug: params.itemid,
          },
        ])
      : {},
  };
  const t = await getTranslations();

  try {
    const manifestUrl = entry?.manifestUrl || "";

    if (manifestUrl) {
      const manifestResponse = await fetch(manifestUrl);
      const manifest: IIIFManifest = await manifestResponse.json();
      const title =
        manifest.label?.en?.[0] || t("HanNomCollection.collection-title");

      return { alternates, title: `${title} | Digitizing Việt Nam` };
    }
  } catch (error) {
    console.error("Error generating metadata:", error);
  }

  return {
    alternates,
    title: `${t("NavigationBar.our-collections")} | Digitizing Việt Nam`,
  };
}

export default async function HanNomItemPage({
  params: { locale, itemid },
  searchParams,
}: {
  params: { locale: string; itemid: string };
  searchParams?: { canvasId?: string };
}) {
  const t = await getTranslations();
  return (
    <HanNomItemViewer
      locale={locale}
      entry={getHanNomManifestEntryByItemId(itemid)}
      collectionTitle={t("HanNomCollection.collection-title")}
      collectionPath="/our-collections/han-nom-collection"
      canvasId={searchParams?.canvasId}
    />
  );
}
