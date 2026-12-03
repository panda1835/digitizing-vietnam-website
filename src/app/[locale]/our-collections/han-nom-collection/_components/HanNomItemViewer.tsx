import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import MiradorViewer from "@/components/mirador/MiradorViewer";
import CollectionPermalink from "@/components/CollectionPermalink";
import BreadcrumbAndSearchBar from "@/components/layout/BreadcrumbAndSearchBar";
import { Separator } from "@/components/ui/separator";
import { Merriweather } from "next/font/google";
import HanNomMetadata from "./HanNomMetadata";
import type { HanNomManifestEntry } from "../_data";

const merriweather = Merriweather({ weight: "300", subsets: ["vietnamese"] });

export interface IIIFManifest {
  "@context": string | string[];
  id: string;
  type: string;
  label: {
    en?: string[];
    [key: string]: string[] | undefined;
  };
  thumbnail?: Array<{
    id: string;
    type: string;
    format: string;
  }>;
  metadata?: Array<{
    label: { en?: string[] };
    value: { en?: string[] };
  }>;
}

interface ItemViewerProps {
  locale: string;
  entry?: HanNomManifestEntry;
  collectionTitle: string;
  collectionPath: string;
  canvasId?: string;
  children?: ReactNode;
}

export default async function HanNomItemViewer({
  locale,
  entry,
  collectionTitle,
  collectionPath,
  canvasId = "",
  children,
}: ItemViewerProps) {
  const t = await getTranslations();

  let manifestData: IIIFManifest | null = null;
  const manifestUrl = entry?.manifestUrl || "";
  const cuCatalogUrl = entry?.pid
    ? `https://dlc.library.columbia.edu/catalog/${entry.pid}`
    : "";

  try {
    if (manifestUrl) {
      const manifestResponse = await fetch(manifestUrl);
      if (manifestResponse.ok) manifestData = await manifestResponse.json();
    }
  } catch (error) {
    console.error("Error fetching manifest:", error);
  }

  if (!entry || (!manifestData && !children)) {
    return (
      <div className="flex flex-col w-full items-center p-10">
        <p>{t("HanNomCollection.item-not-found")}</p>
      </div>
    );
  }

  const title = manifestData?.label?.en?.[0] || entry.title;
  const metadata = (manifestData?.metadata || []).map((item) => ({
    label: item.label.en?.[0] || "",
    value: item.value.en?.[0] || "",
  }));

  return (
    <div className="flex flex-col w-full items-center">
      <div className="flex-col mb-20 w-full">
        {/* Breadcrumbs */}
        <BreadcrumbAndSearchBar
          locale={locale}
          breadcrumbItems={[
            {
              label: t("NavigationBar.our-collections"),
              href: "/our-collections",
            },
            {
              label: collectionTitle,
              href: collectionPath,
            },
            { label: title },
          ]}
        />

        {/* Headline */}
        <h1
          className={`${merriweather.className} text-branding-black text-4xl max-w-5xl`}
        >
          {title}
        </h1>

        {/* Share links */}
        <CollectionPermalink />

        <div className="mt-8">
          <Separator />
        </div>

        {/* Mirador Viewer */}
        <div className="flex flex-row mt-10">
          <div className="w-full relative">
            <MiradorViewer manifestUrl={manifestUrl} canvasId={canvasId} />
          </div>
        </div>

        <div className="mt-8">
          <Separator />
        </div>

        {/* Metadata */}
        <HanNomMetadata metadata={metadata} cuCatalogUrl={cuCatalogUrl} />
        {children}
      </div>
    </div>
  );
}
