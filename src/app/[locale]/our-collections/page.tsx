import { getTranslations, setRequestLocale } from "next-intl/server";

import { fetcher } from "@/lib/api";
import { formatDate } from "@/utils/datetime";
import { Collection } from "@/types/collection";
import { PageHeader } from "@/components/common/PageHeader";
import CollectionView from "./CollectionView";
import { Metadata } from "next";
import {
  getPhatHocEntryByItemId,
  getPhatHocFallback,
  PHAT_HOC_COLLECTION_SLUG,
} from "./phat-hoc-collection/_data";

import { getCollectionCanonical, getCollectionLanguages } from "@/utils/seo";

export async function generateMetadata({
  params: { locale },
}: {
  params: { locale: string };
}): Promise<Metadata> {
  const t = await getTranslations();
  return {
    title: `${t("NavigationBar.our-collections")} | Digitizing Việt Nam`,
    alternates: {
      canonical: getCollectionCanonical(locale),
      languages: getCollectionLanguages([{ locale: "en" }, { locale: "vi" }]),
    },
  };
}

export async function generateStaticParams() {
  return [{ locale: "en" }, { locale: "vi" }];
}

// Revalidate every 30 minutes for ISR
export const revalidate = 60 * 30; // 30 minutes

const OurCollections = async ({ params: { locale } }) => {
  // Enable static rendering for this page
  setRequestLocale(locale);

  let collections: Collection[] = [];

  const t = await getTranslations();

  try {
    const queryParams = {
      fields: "*",
      populate: "*",
      locale: locale,
      "pagination[pageSize]": "100",
    };

    // Strapi defaults to 25 results. Fetch every page so categories are not
    // omitted when their collections fall outside the first page.
    const collectionData: Record<string, any>[] = [];
    let page = 1;
    let pageCount = 1;
    do {
      const queryString = new URLSearchParams({
        ...queryParams,
        "pagination[page]": String(page),
      }).toString();
      const url = `${process.env.NEXT_PUBLIC_STRAPI_API_URL}/api/collections?${queryString}`;
      const data = await fetcher(url, {
        next: { revalidate: 60 * 30 }, // Cache for 30 minutes
      });
      collectionData.push(...data.data);
      pageCount = data.meta?.pagination?.pageCount ?? 1;
      page += 1;
    } while (page <= pageCount);

    // console.log("collectionData", collectionData);
    collections = collectionData.map((collection) => ({
      title: collection.title,
      abstract: collection.abstract,
      thumbnail: collection.thumbnail[0],
      slug: collection.slug,
      datePublished: formatDate(collection.publishedAt, locale),
      dateCreated:
        formatDate(collection.date_created.full_date, locale) ||
        formatDate(collection.date_created.year_month_only, locale) ||
        formatDate(collection.date_created.year_only, locale) ||
        formatDate(collection.date_created.approximate_date, locale),
      formats: collection.formats?.map((format) => format.name) || [], // Default to an empty array
      languages: collection.languages?.map((language) => language.name) || [], // Default to an empty array
      subjects: collection.subjects?.map((subject) => subject.name) || [], // Default to an empty array
      collectionLocation: collection.collection_location?.name || "Unknown", // Default to "Unknown"
      accessCondition: collection.access_condition?.name || "Unknown", // Default to "Unknown"
      collectionItems: collection.collection_items || [], // Default to an empty array
      resourceTypes:
        collection.resource_types?.map((resourceType) => resourceType.name) ||
        [], // Default to an empty array
      collection_categories:
        collection.collection_categories?.map((category) => ({
          name: category.name,
          display_order: category.display_order,
        })) || [],
    }));
  } catch (error) {
    console.error("Error fetching collections:", error);
  }
  if (!collections.some(({ slug }) => slug === PHAT_HOC_COLLECTION_SLUG)) {
    const { title, abstract } = getPhatHocFallback(locale);
    const cover = getPhatHocEntryByItemId("d8-14sr-3x29");
    const hanNom = collections.find(
      ({ slug }) => slug === "han-nom-collection"
    );
    collections.push({
      slug: PHAT_HOC_COLLECTION_SLUG,
      title,
      abstract,
      thumbnail: {
        alternativeText: cover?.title ?? "",
        caption: "",
        formats: {
          thumbnail: {
            url: cover?.thumbnailUrl || "/images/han-nom-collection-card.jpg",
            width: 256,
            height: 256,
          },
        },
      },
      subjects: [],
      languages: [],
      formats: [],
      resourceTypes: [],
      datePublished: "",
      dateCreated: "",
      collectionLocation: "Columbia University Libraries",
      accessCondition: "",
      collectionItems: [],
      collection_categories: hanNom?.collection_categories.length
        ? hanNom.collection_categories
        : [
            {
              name:
                locale === "vi"
                  ? "Tư liệu tiền hiện đại"
                  : "Pre-modern Archive",
              display_order: "1",
            },
          ],
    });
  }
  return (
    <div className="flex flex-col max-width items-center">
      <PageHeader
        title={t("NavigationBar.our-collections")}
        subtitle={t("Collection.subtitle")}
        breadcrumbItems={[{ label: t("NavigationBar.our-collections") }]}
        locale={locale}
      />
      <CollectionView collections={collections} locale={locale} />
    </div>
  );
};

export default OurCollections;
