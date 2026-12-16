export type Transcription = {
  qn: string;
  nom?: string;
  firstTranscribedCanvas?: number;
} & (
  | { firstRectoCanvas: number }
  | {
      firstCanvas: number;
      folios: string[];
      distinguishRepeatedFolios?: boolean;
    }
);

export const BORGIA_TRANSCRIPTIONS: Record<string, Transcription> = {
  "borg-tonch-17": {
    qn: "borg-tonch-17-qn.txt",
    firstRectoCanvas: 3,
    firstTranscribedCanvas: 9,
  },
  "borg-tonch-29": {
    qn: "borg-tonch-29-qn.txt",
    firstTranscribedCanvas: 6,
    firstCanvas: 5,
    // The Vatican manifest includes separate scans of the foldouts.
    folios: [
      "1r",
      "1v",
      "1r",
      "1v",
      "2r",
      "2v",
      "2r",
      "2v",
      "3r",
      "3v",
      "4r",
      "4v",
      "4r",
      "4v",
      "5r",
      "5v",
    ],
  },
  "borg-tonch-36": {
    qn: "borg-tonch-36-qn.txt",
    firstTranscribedCanvas: 8,
    firstCanvas: 8,
    // The heading is on 3v of the preceding sequence. The letter starts at 1r.
    folios: [
      "3v",
      "1r",
      "1v",
      "2r",
      "2v",
      "3r",
      "3v:2",
      "4r",
      "4v",
      "5r",
      "5v",
      "6r",
      "6v",
      "7r",
      "7v",
      "8r",
      "8v",
      "9r",
      "9v",
      "10r",
      "10v",
    ],
    distinguishRepeatedFolios: true,
  },
};

export const PHILIPPHE_BINH_TRANSCRIPTIONS: Record<string, Transcription> = {
  "thu-ban-borg-tonch-17": BORGIA_TRANSCRIPTIONS["borg-tonch-17"],
  "borg-tonch-18": {
    nom: "borg-tonch-18-nom.txt",
    qn: "borg-tonch-18-qn.txt",
    firstRectoCanvas: 2,
  },
  "borg-tonch-34": {
    nom: "borg-tonch-34-nom.txt",
    qn: "borg-tonch-34-qn.txt",
    firstRectoCanvas: 10,
  },
};
