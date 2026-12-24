"use client";
import { Card, CardContent } from "@/components/ui/card";
import { TaberdDictionaryEntry } from "./types";
import LookupableHanNomText from "@/components/common/LookupableHanNomText";
import { useLocale, useTranslations } from "next-intl";
import { getTaberdEntryScanIds } from "./utils";
import TaberdScanPreview from "./TaberdScanPreview";
import localFont from "next/font/local";

const NomNaTong = localFont({
  src: "../../../../../fonts/NomNaTongLight/NomNaTong-Regular.ttf",
});

export default function Entry({ entry }: { entry: TaberdDictionaryEntry }) {
  const locale = useLocale();
  const t = useTranslations("Tools.han-nom-dictionaries.dictionaries.taberd");
  const scanIds = entry.pages ? getTaberdEntryScanIds(entry.pages) : [];

  return (
    <div className="">
      <Card className="mb-4">
        <CardContent>
          <div className="flex justify-between gap-4 mt-4">
            <div className="flex flex-col gap-2">
              <h3
                className={`text-2xl flex gap-3 ${NomNaTong.className} font-semibold text-branding-brown mb-4`}
              >
                <LookupableHanNomText text={entry.nom} />
                {entry.qn}
              </h3>

              <div className="text-lg">
                <span className="font-['Helvetica Neue'] font-semibold ">
                  {locale == "en" ? "Page" : "Trang"}:
                </span>
                <span className="ml-2 font-['Helvetica Neue']">
                  {entry.pages}
                </span>
              </div>

              <div className="text-lg">
                <span className="font-['Helvetica Neue'] font-semibold ">
                  {locale == "en" ? "Column" : "Cột"}:
                </span>
                <span className="ml-2 font-['Helvetica Neue']">
                  {entry.cols}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              {scanIds.map((scanId) => (
                <TaberdScanPreview
                  key={scanId}
                  scanId={scanId}
                  boxes={entry.scanBoxes?.[scanId]}
                  label={t("ocr-scan", { scan: scanId.slice(-4) })}
                />
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
