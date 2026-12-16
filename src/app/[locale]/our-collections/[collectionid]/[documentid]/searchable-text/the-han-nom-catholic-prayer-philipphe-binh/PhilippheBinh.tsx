import PhilippheBinhReader from "./PhilippheBinhReader";
import { PHILIPPHE_BINH_TRANSCRIPTIONS } from "./transcriptions";

const MANIFEST_BY_DOCUMENT_ID: Record<string, string> = {
  "thu-ban-borg-tonch-17":
    "https://digi.vatlib.it/iiif/MSS_Borg.tonch.17/manifest.json",
  "borg-tonch-18":
    "https://digi.vatlib.it/iiif/MSS_Borg.tonch.18/manifest.json",
  "borg-tonch-34":
    "https://digi.vatlib.it/iiif/MSS_Borg.tonch.34/manifest.json",
};

export default async function PhilippheBinh({
  documentId,
  canvasId,
  locale,
}: {
  documentId: string;
  canvasId?: string;
  locale: string;
}) {
  const manifestUrl = MANIFEST_BY_DOCUMENT_ID[documentId];

  if (!manifestUrl) {
    return null;
  }

  return (
    <div className="w-full">
      <PhilippheBinhReader
        locale={locale}
        manifestUrl={manifestUrl}
        canvasId={canvasId}
        transcription={PHILIPPHE_BINH_TRANSCRIPTIONS[documentId]}
      />
    </div>
  );
}
