import {
  getLocalizedCollection,
  getLocalizedItemLanguages,
} from "@/lib/collection-seo";
import { getCollectionCanonical } from "@/utils/seo";
import { getTranslations, setRequestLocale } from "next-intl/server";
import qs from "qs";

import MiradorViewer from "@/components/mirador/MiradorViewer";
import CollectionPermalink from "@/components/CollectionPermalink";
import BreadcrumbAndSearchBar from "@/components/layout/BreadcrumbAndSearchBar";
import DocumentMetadata from "./Metadata";
import { Separator } from "@/components/ui/separator";

import { fetcher } from "@/lib/api";
import { renderHtml } from "@/utils/renderHtml";
import { Merriweather } from "next/font/google";
import { Metadata } from "next";
import { stripHtmlTags, getStrapiImageUrl } from "@/utils/seo";

import TruyenKieu from "./searchable-text/truyen-kieu/TruyenKieuText";
import LucVanTienText from "./searchable-text/luc-van-tien/LucVanTienText";
import ChinhPhuNgamText from "./searchable-text/chinh-phu-ngam-khuc/ChinhPhuNgamText";
import TinhHoaMuaXuan from "./searchable-text/tinh-hoa-mua-xuan/TinhHoaMuaXuan";
import QuocAmThiTap from "./searchable-text/quoc-am-thi-tap/QuocAmThiTap";
import DaiVietSuKyToanThu from "./searchable-text/dai-viet-su-ky-toan-thu/DaiVietSuKyToanThu";
import HundredVietMuongWordsTable from "./ngu-am-tieng-muong/100-tu-tieng-viet-muong/HundredVietMuongWordsTable";
import TuVungTiengMuongTable from "./ngu-am-tieng-muong/tu-vung-tieng-muong-30-tho-ngu/TuVungTiengMuongTable";
import NotFound from "@/components/common/NotFoundContent";
import PhilippheBinh from "./searchable-text/the-han-nom-catholic-prayer-philipphe-binh/PhilippheBinh";
import StreetCries from "./street-cries/StreetCries";
import SaigonMarkets from "./saigon-markets/SaigonMarkets";
import BookReader from "./searchable-text/book-reader/BookReader";
import {
  type BookConfig,
  getEntryByPdfPage,
  getEntryBySlug,
} from "./searchable-text/book-reader/data";
import ViewModeLinks from "./ViewModeLinks";
import BookViews from "./BookViews";

const merriweather = Merriweather({ weight: "300", subsets: ["vietnamese"] });

// Revalidate every hour for ISR
// export const revalidate = 60 * 30; // 30 minutes

export async function generateMetadata({
  params,
}: {
  params: { locale: string; collectionid: string; documentid: string };
}): Promise<Metadata> {
  const alternates = {
    canonical: getCollectionCanonical(
      params.locale,
      params.collectionid,
      params.documentid
    ),
  };
  const t = await getTranslations();

  try {
    const queryParams = {
      fields: ["title", "abstract", "slug", "locale"],
      "filters[slug][$eq]": params.documentid,
      populate: {
        thumbnail: true,
        collections: { fields: ["slug", "locale"] },
        localizations: {
          fields: ["slug", "locale"],
          populate: { collections: { fields: ["slug", "locale"] } },
        },
      },
      locale: params.locale,
    };
    const queryStringParam = qs.stringify(queryParams);
    const queryString = new URLSearchParams(queryStringParam).toString();
    const url = `${process.env.NEXT_PUBLIC_STRAPI_API_URL}/api/collection-items?${queryString}`;
    const data = await fetcher(url, {
      next: { revalidate: 60 * 60 }, // Cache for 60 minutes
    });

    if (data.data && data.data.length > 0) {
      const item = data.data[0];
      const collection = await getLocalizedCollection(
        params.collectionid,
        params.locale
      );
      const description = stripHtmlTags(item.abstract);
      const ogImage = getStrapiImageUrl(item.thumbnail?.url);

      return {
        alternates: {
          ...alternates,
          languages: collection
            ? getLocalizedItemLanguages(item, collection)
            : {},
        },
        title: `${item.title} | Digitizing Việt Nam`,
        description,
        openGraph: {
          ...(ogImage ? { images: [{ url: ogImage }] } : {}),
        },
      };
    }
  } catch (error) {
    console.error("Error fetching collection item metadata:", error);
  }

  return {
    alternates,
    title: `${t("NavigationBar.our-collections")} | Digitizing Việt Nam`,
  };
}

const getPdfCanvases = async (manifestUrl: string) => {
  try {
    const manifest = await fetcher(manifestUrl, {
      next: { revalidate: 60 * 30 }, // Cache for 30 minutes
    });
    return (manifest.sequences?.[0]?.canvases ?? []) as { "@id": string }[];
  } catch (error) {
    console.error("Error loading PDF canvases:", error);
    return [];
  }
};

const CollectionItemViewer = async ({
  params,
  searchParams,
}: {
  params: { collectionid: string; documentid: string; locale: string };
  searchParams?: {
    canvasId?: string;
    view?: string;
    page?: string;
    topic?: string;
    line?: string;
    muc?: string;
    ten?: string;
    "chu-thich"?: string;
  };
}) => {
  const locale = params.locale;
  // Enable static rendering for this page
  setRequestLocale(locale);

  const collectionId = params.collectionid;
  const documentId = params.documentid;
  const hasFolktaleViews =
    (collectionId === "vietnamese-folk-literature" ||
      collectionId === "dan-toc-viet-nam-ngon-ngu-van-hoa") &&
    (documentId === "truyen-co-co-ho" || documentId === "truyen-co-ma");
  const folktaleBook: BookConfig | undefined = hasFolktaleViews
    ? {
        id: documentId,
        dataFolder: documentId,
        tocShape: "flat",
        prefaceMuc: "loi-gioi-thieu",
        search: "story-titles",
        messagesKey: documentId === "truyen-co-co-ho" ? "coHo" : "ma",
      }
    : undefined;
  const originalCanvasId = searchParams?.canvasId || "";
  const currentPage = searchParams?.page || "1";
  const currentTopic = searchParams?.topic || "";
  const highlightedLine = searchParams?.line || "";

  const t = await getTranslations();
  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;
  const manifestUrl = `${backendUrl}/get-manifest?item-slug=${documentId}&locale=${locale}`;

  const showPdf = searchParams?.view !== "text";
  let viewerCanvasId = originalCanvasId;
  let textEntrySlug = searchParams?.muc;
  if (folktaleBook) {
    if (showPdf && !viewerCanvasId && textEntrySlug) {
      const pdfPage = getEntryBySlug(folktaleBook, textEntrySlug)?.startPdfPage;
      if (pdfPage) {
        const canvases = await getPdfCanvases(manifestUrl);
        viewerCanvasId = canvases[pdfPage - 1]?.["@id"] ?? "";
      }
    } else if (!showPdf && !textEntrySlug && originalCanvasId) {
      const canvases = await getPdfCanvases(manifestUrl);
      const pdfPage =
        canvases.findIndex((canvas) => canvas["@id"] === originalCanvasId) + 1;
      textEntrySlug = getEntryByPdfPage(folktaleBook, pdfPage)?.muc;
    }
  }

  let collectionItemData: any = {};
  let collectionTitle = "";

  try {
    const queryParams = {
      fields: "*",
      "filters[slug][$eq]": documentId,
      populate: [
        "date_created",
        "languages",
        "contributor",
        "subjects",
        "publisher",
        "collections",
        "resource_types",
        "format",
        "place_of_publication",
        "access_condition",
        "item_url",
        "contributor.author",
        "contributor.author_role_term",
      ],
      locale: locale,
    };
    const queryStringParam = qs.stringify(queryParams);
    const queryString = new URLSearchParams(queryStringParam).toString();

    const url = `${process.env.NEXT_PUBLIC_STRAPI_API_URL}/api/collection-items?${queryString}`;
    const data = await fetcher(url, {
      next: { revalidate: 60 * 30 }, // Cache for 30 minutes
    });
    collectionItemData = data.data[0];
    collectionTitle =
      collectionItemData.collections.find(
        (collection: any) => collection.slug === collectionId
      )?.title || "";
  } catch (error) {
    console.log("Error fetching collection:", error);
  }

  if (!collectionItemData) {
    return <NotFound />;
  }

  let documentType = "document";
  if (collectionItemData.item_url[0]) {
    const url = collectionItemData.item_url[0];
    if (url.media_embed) {
      documentType = "embed";
    }
  }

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
              href: "/our-collections/" + collectionId,
            },
            { label: collectionItemData.title },
          ]}
        />

        {/* Headline */}
        <h1
          className={`${merriweather.className} text-branding-black text-[32px]`}
        >
          {collectionItemData.title}
        </h1>

        {/* Subheadline */}
        <div
          className={`text-base text-[#191919] font-light font-['Helvetica Neue'] mt-[12px]`}
        >
          {collectionItemData.abstract}
        </div>

        {/* Share links */}
        <CollectionPermalink />

        <div id="document-header-divider" className="mt-[32px]">
          <Separator />
        </div>

        {hasFolktaleViews && (
          <ViewModeLinks
            pdfLabel={t("BookReader.readPdf")}
            textLabel={t("BookReader.searchText")}
          />
        )}

        {/* Content */}
        {collectionId === "vietnam-sound" &&
        documentId === "street-cries-vietnam" ? (
          <StreetCries locale={locale} />
        ) : collectionId === "vietnam-sound" &&
          documentId === "saigon-markets" ? (
          <SaigonMarkets locale={locale} />
        ) : collectionId === "luc-van-tien" &&
          documentId === "van-tien-co-tich-tan-truyen" ? (
          <LucVanTienText
            title={collectionItemData.title}
            locale={locale}
            documentid={documentId}
            page={currentPage}
          />
        ) : collectionId === "chinh-phu-ngam-khuc" &&
          documentId === "chinh-phu-ngam-khuc" ? (
          <ChinhPhuNgamText
            title={collectionItemData?.title}
            locale={locale}
            documentid={documentId}
            page={currentPage}
          />
        ) : collectionId === "tho-ho-xuan-huong" &&
          documentId === "tinh-hoa-mua-xuan" ? (
          <TinhHoaMuaXuan locale={locale} topic={currentTopic || "Cảnh thu"} />
        ) : collectionId === "quoc-am-thi-tap" &&
          documentId === "nguyen-trai-quoc-am-thi-tap" ? (
          <QuocAmThiTap
            locale={locale}
            topic={currentTopic || "1"}
            highlightedLine={Number(highlightedLine)}
          />
        ) : collectionId === "dai-viet-su-ky-toan-thu" &&
          documentId === "quyen-thu" ? (
          <DaiVietSuKyToanThu
            title={collectionItemData.title}
            locale={locale}
            documentid={documentId}
            book="0"
            page={currentPage}
            topic={currentTopic || "1"}
          />
        ) : collectionId === "dai-viet-su-ky-toan-thu" &&
          documentId === "ngoai-ky" ? (
          <DaiVietSuKyToanThu
            title={collectionItemData.title}
            locale={locale}
            documentid={documentId}
            book="1"
            page={currentPage}
            topic={currentTopic || "1"}
          />
        ) : collectionId === "dai-viet-su-ky-toan-thu" &&
          documentId === "ban-ky-toan-thu" ? (
          <DaiVietSuKyToanThu
            title={collectionItemData.title}
            locale={locale}
            documentid={documentId}
            book="2"
            page={currentPage}
            topic={currentTopic || "1"}
          />
        ) : collectionId === "dai-viet-su-ky-toan-thu" &&
          documentId === "ban-ky-thuc-luc" ? (
          <DaiVietSuKyToanThu
            title={collectionItemData.title}
            locale={locale}
            documentid={documentId}
            book="3"
            page={currentPage}
            topic={currentTopic || "1"}
          />
        ) : collectionId === "dai-viet-su-ky-toan-thu" &&
          documentId === "ban-ky-tuc-bien" ? (
          <DaiVietSuKyToanThu
            title={collectionItemData.title}
            locale={locale}
            documentid={documentId}
            book="4"
            page={currentPage}
            topic={currentTopic || "1"}
          />
        ) : collectionId === "truyen-kieu" &&
          documentId === "truyen-kieu-1866" ? (
          <TruyenKieu
            title={collectionItemData.title}
            locale={locale}
            documentid={documentId}
            version={"1866"}
            page={currentPage}
          />
        ) : collectionId === "truyen-kieu" &&
          documentId === "truyen-kieu-1870" ? (
          <TruyenKieu
            title={collectionItemData.title}
            locale={locale}
            documentid={documentId}
            version={"1870"}
            page={currentPage}
          />
        ) : collectionId === "truyen-kieu" &&
          documentId === "truyen-kieu-1871" ? (
          <TruyenKieu
            title={collectionItemData.title}
            locale={locale}
            documentid={documentId}
            version={"1871"}
            page={currentPage}
          />
        ) : collectionId === "truyen-kieu" &&
          documentId === "truyen-kieu-1872" ? (
          <TruyenKieu
            title={collectionItemData.title}
            locale={locale}
            documentid={documentId}
            version={"1872"}
            page={currentPage}
          />
        ) : collectionId === "truyen-kieu" &&
          documentId === "truyen-kieu-1902" ? (
          <TruyenKieu
            title={collectionItemData.title}
            locale={locale}
            documentid={documentId}
            version={"1902"}
            page={currentPage}
          />
        ) : (collectionId === "du-lieu-ngu-am-tieng-muong" &&
            documentId === "giai-phap-ngu-am-viet-muong") ||
          (collectionId === "dan-toc-viet-nam-ngon-ngu-van-hoa" &&
            documentId === "giai-phap-ngu-am-viet-muong") ? (
          <HundredVietMuongWordsTable locale={locale} />
        ) : (collectionId === "du-lieu-ngu-am-tieng-muong" &&
            documentId === "tu-vung-tieng-muong") ||
          (collectionId === "dan-toc-viet-nam-ngon-ngu-van-hoa" &&
            documentId === "tu-vung-tieng-muong") ? (
          <TuVungTiengMuongTable locale={locale} />
        ) : collectionId === "the-han-nom-catholic-prayer-philipphe-binh" ? (
          <PhilippheBinh
            locale={locale}
            documentId={documentId}
            canvasId={originalCanvasId}
          />
        ) : collectionId === "vietnamese-folk-literature" &&
          documentId === "truyen-co-tich-viet-nam" ? (
          <div className="pt-10">
            <BookReader
              book={{
                id: "kho-tang-truyen-co-tich-viet-nam",
                dataFolder: "kho-tang-truyen-co-tich-viet-nam",
                translationFolder:
                  locale === "en"
                    ? "kho-tang-truyen-co-tich-viet-nam-en"
                    : undefined,
                tocShape: "parts",
                prefaceMuc: "loi-noi-dau",
                search: "story-name-index",
                messagesKey: "khoTang",
              }}
              muc={searchParams?.muc}
              highlightName={searchParams?.ten}
              targetFootnote={searchParams?.["chu-thich"]}
            />
          </div>
        ) : (collectionId === "vietnamese-folk-literature" &&
            documentId === "truyen-co-dan-gian-cham") ||
          (collectionId === "dan-toc-viet-nam-ngon-ngu-van-hoa" &&
            documentId === "truyen-co-dan-gian-cham") ? (
          <div className="pt-10">
            <BookReader
              book={{
                id: "truyen-co-dan-gian-cham",
                dataFolder: "truyen-co-dan-gian-cham",
                tocShape: "flat",
                prefaceMuc: "loi-gioi-thieu",
                search: "story-titles",
                messagesKey: "cham",
              }}
              muc={searchParams?.muc}
            />
          </div>
        ) : folktaleBook && documentType === "document" ? (
          <BookViews
            key={manifestUrl}
            showPdf={showPdf}
            manifestUrl={manifestUrl}
            canvasId={viewerCanvasId}
          >
            {!showPdf && (
              <div className="pt-4">
                <BookReader book={folktaleBook} muc={textEntrySlug} />
              </div>
            )}
          </BookViews>
        ) : folktaleBook && !showPdf ? (
          <div className="pt-4">
            <BookReader book={folktaleBook} muc={textEntrySlug} />
          </div>
        ) : (
          <div className={hasFolktaleViews ? "flex flex-row" : "flex flex-row mt-10"}>
            {/* Item viewer */}
            <div className="w-full relative">
              {/* Video/audio type */}
              {documentType === "embed" && (
                <div className="flex">
                  <div
                    className="w-full"
                    dangerouslySetInnerHTML={renderHtml(
                      collectionItemData.item_url[0].media_embed
                    )}
                  ></div>
                </div>
              )}

              {/* Automatic IIIF Manifest */}
              {documentType === "document" && (
                <MiradorViewer
                  manifestUrl={manifestUrl}
                  canvasId={viewerCanvasId}
                />
              )}
            </div>
          </div>
        )}
        <div className="mt-16">
          <Separator />
        </div>

        {/* Metadata */}
        <DocumentMetadata
          locale={locale}
          collectionItemData={collectionItemData}
        />
      </div>
    </div>
  );
};

export default CollectionItemViewer;
