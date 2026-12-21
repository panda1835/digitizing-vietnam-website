import { renderHtml } from "@/utils/renderHtml";
import { getTranslations, setRequestLocale } from "next-intl/server";
import Image from "next/image";
import { Blog } from "@/types/blog";
import { fetcher } from "@/lib/api";
import { formatDate } from "@/utils/datetime";
import { Merriweather } from "next/font/google";
import qs from "qs";
import SocialMediaSharing from "../../../../components/common/SocialMediaSharing";
import { Metadata } from "next";
import { getImageByKey } from "@/utils/image";
import { stripHtmlTags, getStrapiImageUrl } from "@/utils/seo";
import BreadcrumbAndSearchBar from "@/components/layout/BreadcrumbAndSearchBar";

const merriweather = Merriweather({ weight: "300", subsets: ["vietnamese"] });

// Generate static pages at build time and revalidate every day
export const revalidate = 60 * 60 * 24; // Revalidate every day (ISR)

// Pre-generate all blog post pages at build time
export async function generateStaticParams() {
  const locales = ["en", "vi"];
  const allParams: { locale: string; slug: string }[] = [];

  for (const locale of locales) {
    try {
      const queryParams = {
        fields: "slug",
        locale: locale,
      };
      const queryString = new URLSearchParams(queryParams).toString();
      const url = `${process.env.NEXT_PUBLIC_STRAPI_API_URL}/api/blogs?${queryString}`;
      const data = await fetch(url).then((res) => res.json());

      if (data.data) {
        const paramsForLocale = data.data.map((blog: any) => ({
          locale,
          slug: blog.slug,
        }));
        allParams.push(...paramsForLocale);
      }
    } catch (error) {
      console.error(`Error fetching blogs for locale ${locale}:`, error);
    }
  }

  return allParams;
}

export async function generateMetadata({
  params,
}: {
  params: { locale: string; slug: string };
}): Promise<Metadata> {
  const t = await getTranslations();

  try {
    const queryParams = {
      fields: ["title", "content", "publishedAt"],
      "filters[slug][$eq]": params.slug,
      "populate[0]": "thumbnail",
      locale: params.locale,
    };

    const queryString = qs.stringify(queryParams);
    const url = `${process.env.NEXT_PUBLIC_STRAPI_API_URL}/api/blogs?${queryString}`;
    const data = await fetcher(url, {
      next: { revalidate: 60 * 60 * 24 }, // Cache metadata for 1 day
    });

    if (data.data && data.data.length > 0) {
      const blog = data.data[0];
      const description = stripHtmlTags(blog.content || "");
      const thumbnailData = Array.isArray(blog.thumbnail)
        ? blog.thumbnail[0]
        : blog.thumbnail;
      const ogImage = getStrapiImageUrl(thumbnailData?.url);

      return {
        title: `${blog.title} | Digitizing Việt Nam`,
        description,
        openGraph: {
          type: "article",
          publishedTime: blog.publishedAt,
          ...(ogImage ? { images: [{ url: ogImage }] } : {}),
        },
      };
    }
  } catch (error) {
    console.error("Error fetching blog metadata:", error);
  }

  return {
    title: `${t("NavigationBar.highlights")} | Digitizing Việt Nam`,
  };
}

const BlogArticle = async ({ params: { slug, locale } }) => {
  // Enable static rendering for this page
  setRequestLocale(locale);

  let post: Blog = {
    title: "",
    author: "",
    date: "",
    thumbnail: {
      url: "",
      width: 0,
      height: 0,
    },
    content: "",
    slug: "",
  };
  const t = await getTranslations();
  try {
    const queryParams = {
      fields: "*",
      "filters[slug][$eq]": slug,
      "populate[0]": "thumbnail",
      "populate[1]": "blog_authors",
      locale: locale,
    };

    const queryString = new URLSearchParams(queryParams).toString();

    const url = `${process.env.NEXT_PUBLIC_STRAPI_API_URL}/api/blogs?${queryString}`;
    const data = await fetcher(url, {
      next: { revalidate: 60 * 60 * 24 }, // Cache blog content for 1 day
    });
    const blogPost = data.data[0];
    post = {
      title: blogPost.title,
      author: (blogPost.blog_authors ?? [])
        .map((author: { name?: string } | null) => author?.name?.trim())
        .filter(Boolean)
        .join(", "),
      date: blogPost.publishedAt,
      thumbnail: {
        url: getImageByKey(blogPost.thumbnail[0].formats, "large")!.url,
        width: getImageByKey(blogPost.thumbnail[0].formats, "large")!.width,
        height: getImageByKey(blogPost.thumbnail[0].formats, "large")!.height,
      },
      content: blogPost.content,
      slug: blogPost.slug,
    };
  } catch (error) {
    console.error("Error fetching blog:", error);
  }

  return (
    <div className="flex flex-col max-width">
      <div className="flex-col mb-20 max-w-5xl">
        <BreadcrumbAndSearchBar
          locale={locale}
          breadcrumbItems={[
            {
              label: t("NavigationBar.highlights"),
              href: `highlights`,
            },
            { label: post.title },
          ]}
        />
        <p
          className={`${merriweather.className} text-branding-black text-[32px]`}
        >
          {post.title}
        </p>
        <div className=" flex-col justify-start items-start gap-5 inline-flex mt-3 mb-5">
          <div className="self-stretch">
            {post.author && (
              <span>
                <span className="text-branding-brown text-[16px] font-normal font-['Helvetica Neue'] leading-relaxed">
                  {post.author}
                </span>{" "}
                ·{" "}
              </span>
            )}

            <span className="text-branding-black text-[16px] font-light font-['Helvetica Neue'] leading-relaxed">
              {formatDate(post.date, locale)}
            </span>
          </div>
        </div>

        <Image
          unoptimized
          src={post.thumbnail.url}
          alt={post.title}
          width={post.thumbnail.width}
          height={post.thumbnail.height}
          className="w-full max-h-[500px] object-cover rounded-lg"
        />
        <div
          dangerouslySetInnerHTML={renderHtml(post.content)}
          className="mt-6 text-branding-black text-[16px] font-light font-['Helvetica Neue'] leading-[30px]"
        />
        <div className="flex justify-end mt-12">
          <SocialMediaSharing title={post.title} />
        </div>

        {/* <div>Related Highlights</div> */}
      </div>
    </div>
  );
};

export default BlogArticle;
