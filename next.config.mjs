import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    optimizePackageImports: ["lucide-react"],
    // Book Reader loads markdown at request time through computed paths
    // the tracer can't follow, so ship the files with
    // the Collection Item route's serverless bundle explicitly. Brackets are
    // escaped: keys are picomatch globs matched against the route.
    outputFileTracingIncludes: {
      "/api/han-nom-dictionary/taberd": ["./data/dictionaries/taberd/json/*.json"],
      "our-collections/\\[collectionid\\]/\\[documentid\\]": [
        "./public/data/kho-tang-truyen-co-tich-viet-nam/**/*",
        "./public/data/kho-tang-truyen-co-tich-viet-nam-en/**/*",
        "./public/data/tu-dien-nghe-thu-cong/book.md",
        "./public/data/truyen-co-co-ho/**/*",
        "./public/data/truyen-co-ma/**/*",
      ],
    },
    // That same computed path makes the tracer take in all of public/data. Nữ
    // Giới Chung's 80 MB of PDFs are only ever fetched by the browser, and
    // would push the bundle towards Vercel's 250 MB limit. The same goes for Du
    // học báo's data.
    outputFileTracingExcludes: {
      "our-collections/\\[collectionid\\]/\\[documentid\\]": [
        "./public/data/nu-gioi-chung/**/*",
        "./public/data/du-hoc-bao/**/*",
      ],
    },
  },
  images: {
    domains: ["res.cloudinary.com", "developers.elementor.com", "iiif.digitizingvietnam.com"],
    // digi.vatlib.it sends no Cache-Control, ETag or Last-Modified at all, so
    // the optimiser would fall back to its 60-second minimum and re-fetch from
    // Rome all day. These are scans of 17th-century manuscripts: they do not
    // change. Cache them for 30 days.
    minimumCacheTTL: 60 * 60 * 24 * 30,
    remotePatterns: [
      {
        // The Vatican's IIIF image server. Their TLS handshake takes ~3.7s and
        // they serve concurrent requests one at a time (~150–300ms each), so a
        // grid of 20 thumbnails fetched straight from them sits blank for
        // seconds. Routing these through Next's image optimiser means DVN
        // fetches each derivative once and serves it cached thereafter.
        protocol: "https",
        hostname: "digi.vatlib.it",
        // /pub/ serves the curated cover images the grid uses; /iiifimage/ the
        // derivatives it falls back to.
        pathname: "/pub/**",
      },
      {
        protocol: "https",
        hostname: "digi.vatlib.it",
        pathname: "/iiifimage/**",
      },
    ],
  },
};

export default withNextIntl(nextConfig);
