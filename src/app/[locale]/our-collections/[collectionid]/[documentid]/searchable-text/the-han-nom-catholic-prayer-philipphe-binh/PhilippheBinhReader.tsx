"use client";

import { useSearchParams } from "next/navigation";
import MiradorViewer from "@/components/mirador/MiradorViewer";
import PhilippheBinhAnnotations from "./PhilippheBinhAnnotations";
import type { Transcription } from "./transcriptions";

export default function PhilippheBinhReader({
  locale,
  manifestUrl,
  canvasId,
  transcription,
}: {
  locale: string;
  manifestUrl: string;
  canvasId?: string;
  transcription?: Transcription;
}) {
  const searchParams = useSearchParams();
  const firstCanvas = transcription?.firstTranscribedCanvas;
  const defaultCanvasId = firstCanvas
    ? manifestUrl.replace(
        /manifest\.json$/,
        `canvas/p${String(firstCanvas).padStart(4, "0")}`
      )
    : "";
  const currentCanvasId =
    searchParams.get("canvasId") || canvasId || defaultCanvasId;

  return (
    <>
      <div className="flex flex-row mt-10">
        <div className="w-full relative">
          <MiradorViewer manifestUrl={manifestUrl} canvasId={currentCanvasId} />
        </div>
      </div>
      {transcription && (
        <PhilippheBinhAnnotations
          key={transcription.qn}
          locale={locale}
          transcription={transcription}
          canvasId={currentCanvasId}
        />
      )}
    </>
  );
}
