export type ScanBox = [
  left: number,
  top: number,
  right: number,
  bottom: number
];

export function ScanHighlights({ boxes }: { boxes: ScanBox[] }) {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox="0 0 1 1"
      preserveAspectRatio="none"
    >
      {boxes.map(([left, top, right, bottom], index) => (
        <rect
          key={index}
          x={left}
          y={top}
          width={right - left}
          height={bottom - top}
          className="fill-branding-brown stroke-branding-brown"
          fillOpacity="0.22"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}
