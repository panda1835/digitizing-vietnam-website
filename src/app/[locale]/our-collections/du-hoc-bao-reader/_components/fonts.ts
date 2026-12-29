import localFont from "next/font/local";

import { merriweather } from "@/fonts/merriweather";

// NomNaTong's rare characters only (CJK Extensions A and B), which many devices
// have no font for. Devices have fonts for the rest, and the whole font is 15 MB.
const rareHan = localFont({
  src: "../../../../../fonts/NomNaTongLight/NomNaTong-RareHan.woff2",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: "unicode-range", value: "U+3400-4DBF, U+20000-2A6DF" },
  ],
});

const rare = rareHan.style.fontFamily;
/** The bulletin's text and titles. */
export const serif = {
  fontFamily: `${merriweather.style.fontFamily}, ${rare}, serif`,
};
/** Controls and labels. */
export const sans = { fontFamily: `"Halyard Display", ${rare}, sans-serif` };
