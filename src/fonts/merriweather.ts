import localFont from "next/font/local";

// Keep the required weights local: Google's extensionless font URLs can break
// the font loader in Next.js 14. The font's OFL license is in Merriweather/.
export const merriweather = localFont({
  src: [
    { path: "./Merriweather/Merriweather-Light.woff2", weight: "300", style: "normal" },
    { path: "./Merriweather/Merriweather-Regular.woff2", weight: "400", style: "normal" },
    { path: "./Merriweather/Merriweather-Bold.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
  adjustFontFallback: "Times New Roman",
});
