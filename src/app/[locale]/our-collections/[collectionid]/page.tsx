import { getLocalizedCollectionLanguages } from "@/lib/collection-seo";
import { getCollectionCanonical, getCollectionLanguages } from "@/utils/seo";
import { getTranslations, setRequestLocale } from "next-intl/server";
import qs from "qs";

import { fetcher } from "@/lib/api";

import { Separator } from "@/components/ui/separator";
import HanNomCollectionItemView from "../han-nom-collection/_components/HanNomCollectionItemView";
import CollectionItemView from "./CollectionItemView";
import FeatureArticle from "./FeatureArticle";
import { PageHeader } from "@/components/common/PageHeader";
import { getHanNomManifestEntries } from "../han-nom-collection/_data";
import {
  getPhatHocEntries,
  getPhatHocFallback,
  PHAT_HOC_COLLECTION_SLUG,
} from "../phat-hoc-collection/_data";
import {
  getEdictEntries,
  EDICTS_COLLECTION_SLUG,
} from "../vietnamese-edicts/_data";
import EdictCollectionItemView from "../vietnamese-edicts/_components/EdictCollectionItemView";
import {
  getBorgiaEntries,
  BORGIA_COLLECTION_SLUG,
} from "../the-borgia-tonchinensis-collection/_data";
import BorgiaCollectionItemView from "../the-borgia-tonchinensis-collection/_components/BorgiaCollectionItemView";

import { Metadata } from "next";
import { stripHtmlTags, getStrapiImageUrl } from "@/utils/seo";

const STATIC_COLLECTION_SLUGS = new Set([
  "han-nom-collection",
  PHAT_HOC_COLLECTION_SLUG,
  EDICTS_COLLECTION_SLUG,
  BORGIA_COLLECTION_SLUG,
]);

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: { locale: string; collectionid: string };
  searchParams?: { page?: string };
}): Promise<Metadata> {
  const alternates = {
    canonical: getCollectionCanonical(
      params.locale,
      params.collectionid,
      undefined,
      searchParams?.page
    ),
  };
  const t = await getTranslations();
  const phatHocFallback =
    params.collectionid === PHAT_HOC_COLLECTION_SLUG
      ? getPhatHocFallback(params.locale)
      : undefined;

  try {
    const queryParams = {
      fields: ["title", "abstract", "slug", "locale"],
      "filters[slug][$eq]": params.collectionid,
      populate: {
        thumbnail: true,
        localizations: { fields: ["slug", "locale"] },
      },
      locale: params.locale,
    };
    const queryString = qs.stringify(queryParams);
    const url = `${process.env.NEXT_PUBLIC_STRAPI_API_URL}/api/collections?${queryString}`;
    const data = await fetcher(url, {
      next: { revalidate: 3600 }, // Cache for 1 hour
    });

    if (data.data && data.data.length > 0) {
      const collection = data.data[0];
      const title = phatHocFallback
        ? collection.title?.trim() || phatHocFallback.title
        : collection.title;
      const description =
        stripHtmlTags(collection.abstract) || phatHocFallback?.abstract;
      const ogImage = getStrapiImageUrl(
        Array.isArray(collection.thumbnail)
          ? collection.thumbnail[0]?.url
          : collection.thumbnail?.url
      );

      return {
        alternates: {
          ...alternates,
          languages: getLocalizedCollectionLanguages(
            collection,
            searchParams?.page
          ),
        },
        title: `${title} | Digitizing Việt Nam`,
        description,
        openGraph: {
          ...(ogImage ? { images: [{ url: ogImage }] } : {}),
        },
      };
    }
  } catch (error) {
    console.error("Error fetching collection metadata:", error);
  }

  if (phatHocFallback) {
    return {
      alternates: {
        ...alternates,
        languages: getCollectionLanguages(
          ["en", "vi"].map((locale) => ({
            locale,
            collectionSlug: PHAT_HOC_COLLECTION_SLUG,
          })),
          searchParams?.page
        ),
      },
      title: `${phatHocFallback.title} | Digitizing Việt Nam`,
      description: phatHocFallback.abstract,
    };
  }

  return {
    alternates,
    title: `${t("NavigationBar.our-collections")} | Digitizing Việt Nam`,
  };
}

// Generate static pages at build time with ISR
export const revalidate = 3600; // Revalidate every hour

export async function generateStaticParams() {
  const locales = ["en", "vi"]; // Your supported locales
  const allParams: { locale: string; collectionid: string }[] = [];
  for (const locale of locales) {
    try {
      const queryParams = {
        fields: "slug",
        locale,
      };
      const queryString = new URLSearchParams(queryParams).toString();
      const url = `${process.env.NEXT_PUBLIC_STRAPI_API_URL}/api/collections?${queryString}`;
      const data = await fetch(url).then((res) => res.json());
      if (data.data) {
        const paramsForLocale = data.data.map((collection: any) => ({
          locale,
          collectionid: collection.slug,
        }));
        allParams.push(...paramsForLocale);
      }
    } catch (error) {
      console.error(`Error fetching collections for locale ${locale}:`, error);
    }
  }
  return allParams;
}

const OurCollections = async ({
  params,
  searchParams,
}: {
  params: { locale: string; collectionid: string };
  searchParams?: { page?: string };
}) => {
  const { locale, collectionid } = params;
  // Enable static rendering for this page
  setRequestLocale(locale);

  const collectionId = collectionid;
  const isStaticCollection = STATIC_COLLECTION_SLUGS.has(collectionId);
  const isPhatHoc = collectionId === PHAT_HOC_COLLECTION_SLUG;
  const phatHocFallback = isPhatHoc ? getPhatHocFallback(locale) : undefined;
  const requestedPage = Number.parseInt(searchParams?.page || "1", 10);
  const safeRequestedPage = Number.isNaN(requestedPage) ? 1 : requestedPage;

  const t = await getTranslations();

  let collectionItems: { display_order: number; display_category: string }[] =
    [];
  let featuredBlogs = [];
  let collectionMetadata: { slug: string; title: string; abstract: string } = {
    slug: isPhatHoc ? collectionId : "",
    title: phatHocFallback?.title ?? "",
    abstract: phatHocFallback?.abstract ?? "",
  };

  try {
    const queryParamsCollectionItem = {
      fields: ["slug", "title", "abstract"],
      "filters[slug][$eq]": collectionId,
      populate: [
        "featured_blogs.thumbnail",
        "featured_blogs.blog_authors",
        ...(!isStaticCollection
          ? [
              "collection_items.thumbnail",
              "collection_items.date_created",
              "collection_items.languages",
              "collection_items.contributor",
              "collection_items.subjects",
              "collection_items.publisher",
              "collection_items.collections",
              "collection_items.contributor.author",
              "collection_items.contributor.author_role_term",
            ]
          : []),
      ],
      locale: locale,
    };

    const queryStringCollectionItem = qs.stringify(queryParamsCollectionItem);

    const urlCollectionItem = `${process.env.NEXT_PUBLIC_STRAPI_API_URL}/api/collections?${queryStringCollectionItem}`;
    const dataCollectionItem = await fetcher(urlCollectionItem, {
      next: { revalidate: 3600 }, // Cache for 1 hour
    });
    const collectionData = dataCollectionItem.data?.[0];
    if (collectionData) {
      collectionItems = collectionData.collection_items ?? [];
      featuredBlogs = collectionData.featured_blogs ?? [];
      collectionMetadata = {
        slug: collectionData.slug,
        title: phatHocFallback
          ? collectionData.title?.trim() || phatHocFallback.title
          : collectionData.title,
        abstract: phatHocFallback
          ? collectionData.abstract?.trim() || phatHocFallback.abstract
          : collectionData.abstract,
      };
      if (!isStaticCollection) {
        collectionItems.sort((a, b) => a.display_order - b.display_order);
      }
    }
  } catch (error) {
    console.error("Error fetching collection:", error);
  }

  return (
    <div className="flex flex-col w-full items-center">
      <PageHeader
        title={collectionMetadata.title}
        subtitle={collectionMetadata.abstract}
        breadcrumbItems={[
          {
            label: t("NavigationBar.our-collections"),
            href: "our-collections",
          },
          { label: collectionMetadata.title },
        ]}
        locale={locale}
      />
      {/* Collections whose items come from a local snapshot render their own
          view; everything else uses the Strapi-backed grid. */}
      {collectionId === "han-nom-collection" || isPhatHoc ? (
        <HanNomCollectionItemView
          items={isPhatHoc ? getPhatHocEntries() : getHanNomManifestEntries()}
          collectionSlug={collectionId}
          showPagodaFilter={isPhatHoc}
          initialPage={safeRequestedPage}
          pageSize={20}
        />
      ) : collectionId === EDICTS_COLLECTION_SLUG ? (
        <EdictCollectionItemView
          items={getEdictEntries()}
          initialPage={safeRequestedPage}
          pageSize={20}
          locale={locale}
        />
      ) : collectionId === BORGIA_COLLECTION_SLUG ? (
        <BorgiaCollectionItemView
          items={getBorgiaEntries()}
          initialPage={safeRequestedPage}
          pageSize={20}
          locale={locale}
        />
      ) : (
        <CollectionItemView
          collectionItems={collectionItems}
          collectionMetadata={collectionMetadata}
        />
      )}
      <Separator className=" w-full" />
      <FeatureArticle highlights={featuredBlogs} locale={locale} />
    </div>
  );
};

export default OurCollections;
