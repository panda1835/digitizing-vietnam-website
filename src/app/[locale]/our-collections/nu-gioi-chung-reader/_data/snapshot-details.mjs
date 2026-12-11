#!/usr/bin/env node
// Writes public/data/nu-gioi-chung/details.json, the catalogue details the
// Thông tin tab shows. A manifest takes the backend about 4 s, too long to ask
// for when the tab opens. Run it again after editing the Issues in the CMS.
//
// It only makes free GET requests to our own backend. From the repo's root:
//   node --env-file=.env "src/app/[locale]/our-collections/nu-gioi-chung-reader/_data/snapshot-details.mjs"
//
// Values are saved as the CMS has them. Titles and dates that disagree with
// toc.json are listed at the end, to be corrected in the CMS.

import { readFile, writeFile } from "node:fs/promises";

const BACKEND = process.env.NEXT_PUBLIC_BACKEND_URL;
if (!BACKEND) {
  console.error("NEXT_PUBLIC_BACKEND_URL is not set; run with --env-file=.env");
  process.exit(1);
}

const DATA = new URL(
  "../../../../../../public/data/nu-gioi-chung/",
  import.meta.url
);
const TRIES = 4;

async function fetchManifest(so) {
  // Either locale's manifest carries both languages.
  const url = `${BACKEND}/get-manifest?item-slug=nu-gioi-chung-so-${so}&locale=vi`;
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(60_000),
      });
      if (!response.ok) throw new Error(`${response.status} for ${url}`);
      return await response.json();
    } catch (error) {
      if (attempt === TRIES) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
    }
  }
}

const inBoth = ({ en, vi }) => ({
  en: en?.filter(Boolean).join(", ") || null,
  vi: vi?.filter(Boolean).join(", ") || null,
});

function mismatches({ so, date }, fields) {
  const valueOf = (name) =>
    fields.find(({ label }) => label.en === name)?.value;
  return ["en", "vi"].flatMap((lang) => {
    const title = valueOf("Title")?.[lang];
    const created = valueOf("Date Created")?.[lang];
    const blank = fields.every(({ value }) => !value[lang]);
    if (blank) return [`Số ${so} (${lang}): every field is blank`];
    return [
      Number(title?.match(/(\d+)\s*$/)?.[1]) !== so &&
        `Số ${so} (${lang}): title is ${title ?? "blank"}`,
      created !== date &&
        `Số ${so} (${lang}): date is ${
          created ?? "blank"
        }, toc.json has ${date}`,
    ].filter(Boolean);
  });
}

const issues = JSON.parse(await readFile(new URL("toc.json", DATA), "utf8"));
const details = {};
const wrong = [];
for (const issue of issues) {
  const { metadata } = await fetchManifest(issue.so);
  const fields = metadata.map(({ label, value }) => ({
    label: inBoth(label),
    value: inBoth(value),
  }));
  details[issue.so] = fields;
  wrong.push(...mismatches(issue, fields));
  console.log(`Số ${issue.so}: ${fields.length} fields`);
}

await writeFile(
  new URL("details.json", DATA),
  `${JSON.stringify(details, null, 2)}\n`
);
console.log(`Saved ${issues.length} Issues to details.json`);
if (wrong.length)
  console.warn(
    `\nTo check in the CMS:\n${wrong.map((w) => `- ${w}`).join("\n")}`
  );
