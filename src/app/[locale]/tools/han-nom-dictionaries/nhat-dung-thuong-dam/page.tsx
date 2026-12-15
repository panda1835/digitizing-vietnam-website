import { getTranslations } from "next-intl/server";
import { Merriweather } from "next/font/google";
import Entry from "./Entry";
import DictionarySearchBar from "../DictionarySearchBar";

const merriweather = Merriweather({ weight: "300", subsets: ["vietnamese"] });

export default async function DictionaryPage({
  searchParams,
}: {
  searchParams: Promise<{ q: string | undefined }>;
}) {
  const t = await getTranslations();
  const searchWord = (await searchParams).q?.trim();
  let data = [];
  if (searchWord) {
    const apiUrl =
      process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000/api";
    const entries = await fetch(
      `${apiUrl}/han-nom-dictionary/nhat-dung-thuong-dam?q=${searchWord}`
    );
    data = await entries.json();
  }
  return (
    <div className="">
      <div className={`${merriweather.className} text-branding-black text-4xl`}>
        {t("Tools.han-nom-dictionaries.dictionaries.nhat-dung-thuong-dam.name")}
      </div>

      <div className={`font-['Helvetica_Neue'] font-light text-base my-6`}>
        <span>
          {t(
            "Tools.han-nom-dictionaries.dictionaries.nhat-dung-thuong-dam.author"
          )}
        </span>
      </div>
      <div className="mx-auto">
        <div className="flex gap-4 mb-6 items-center">
          <DictionarySearchBar
            searchWord={searchWord}
            placeholder={t(
              "Tools.han-nom-dictionaries.dictionaries.nhat-dung-thuong-dam.search-placeholder"
            )}
          />
        </div>
      </div>
      {data.length === 0 && searchWord ? (
        <div className="text-center text-lg font-['Helvetica_Neue'] font-light text-branding-black">
          {t("Tools.han-nom-dictionaries.no-result")}
        </div>
      ) : null}
      {data.map((entry, index) => (
        <Entry key={index} entry={entry} />
      ))}
    </div>
  );
}
