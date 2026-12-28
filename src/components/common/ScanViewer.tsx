"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { ScanHighlights, type ScanBox } from "./ScanHighlights";

export interface ScanViewerProps {
  src: string;
  alt: string;
  onClose: () => void;
  errorText?: string;
  /** Coordinates are normalized to the original image in page mode. */
  boxes?: ScanBox[];
  closeOnOutsideImageClick?: boolean;
  /** Page popups retain click zoom and wheel pan; scans retain wheel zoom. */
  mode?: "scan" | "page";
}

/** Mount only while open. Changing the image resets loading, zoom and pan. */
export function ScanViewer(props: ScanViewerProps) {
  return <OpenScanViewer key={props.src} {...props} />;
}

function OpenScanViewer({
  src,
  alt,
  onClose,
  mode = "scan",
  boxes,
  closeOnOutsideImageClick = false,
  errorText = "Could not load the image.",
}: ScanViewerProps) {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">(
    "loading"
  );
  const [aspectRatio, setAspectRatio] = useState<number>();
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const viewRef = useRef(view);
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(
    typeof document === "undefined"
      ? null
      : (document.activeElement as HTMLElement | null)
  );
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(false);
  const updateView = useCallback(
    (next: typeof view) => {
      const image = imageRef.current;
      const container = containerRef.current;
      if (mode === "page" && image && container) {
        const maxX = Math.max(
          0,
          (image.clientWidth * next.scale - container.clientWidth) / 2
        );
        const maxY = Math.max(
          0,
          (image.clientHeight * next.scale - container.clientHeight) / 2
        );
        next = {
          ...next,
          x: Math.max(-maxX, Math.min(maxX, next.x)),
          y: Math.max(-maxY, Math.min(maxY, next.y)),
        };
      }
      viewRef.current = next;
      setView(next);
    },
    [mode]
  );
  const zoom = useCallback(
    (scale: number) => {
      const current = viewRef.current;
      const next = Math.min(6, Math.max(1, scale));
      updateView(
        next === 1 ? { scale: 1, x: 0, y: 0 } : { ...current, scale: next }
      );
    },
    [updateView]
  );

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (viewRef.current.scale > 1 && event.key.startsWith("Arrow")) {
        event.preventDefault();
        const current = viewRef.current;
        updateView({
          ...current,
          x:
            current.x +
            (event.key === "ArrowLeft"
              ? 50
              : event.key === "ArrowRight"
              ? -50
              : 0),
          y:
            current.y +
            (event.key === "ArrowUp"
              ? 50
              : event.key === "ArrowDown"
              ? -50
              : 0),
        });
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      document.body.style.overflow = previousOverflow;
    };
  }, [updateView]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      event.stopPropagation();
      const current = viewRef.current;
      if (mode === "page" && !event.ctrlKey) {
        if (current.scale > 1)
          updateView({
            ...current,
            x: current.x - event.deltaX * 0.5,
            y: current.y - event.deltaY * 0.5,
          });
      } else {
        zoom(current.scale - event.deltaY * (event.ctrlKey ? 0.02 : 0.01));
      }
    };
    container.addEventListener("wheel", onWheel, { passive: false });
    return () => container.removeEventListener("wheel", onWheel);
  }, [mode, updateView, zoom]);

  const page = mode === "page";
  const annotated = page && !!boxes?.length;
  const transform = `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;
  // IIIF and collection sources must load at their supplied resolution.
  const image = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={imageRef}
      src={src}
      alt={alt}
      draggable={false}
      onLoad={({ currentTarget }) => {
        if (annotated)
          setAspectRatio(
            currentTarget.naturalWidth / currentTarget.naturalHeight
          );
        setStatus("loaded");
      }}
      onError={() => setStatus("error")}
      className={`${
        annotated
          ? "block h-auto w-full"
          : page
          ? "max-w-full max-h-[95vh] object-contain"
          : "w-full h-full object-contain"
      } select-none ${status === "loaded" ? "" : "invisible"}`}
      style={annotated ? undefined : { transform }}
    />
  );
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Content
          aria-label={alt}
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            closeRef.current?.focus();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (previousFocus.current?.isConnected)
              previousFocus.current.focus();
          }}
          className={`fixed inset-0 z-[60] flex items-center justify-center select-none pointer-events-auto ${
            page ? "bg-black/75" : "bg-[#2d1810]/90 backdrop-blur-md p-[10px]"
          }`}
        >
          <Dialog.Title className="sr-only">{alt}</Dialog.Title>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close image"
            className={`absolute z-20 flex h-10 w-10 items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-branding-brown ${
              page
                ? "top-2 right-2 rounded-lg bg-gray-200 text-black hover:bg-gray-300"
                : "top-4 right-4 rounded-full bg-black/40 text-white hover:bg-black/60"
            }`}
          >
            <X className="h-6 w-6" aria-hidden />
          </button>
          <div
            ref={containerRef}
            className={`relative flex items-center justify-center overflow-hidden ${
              page
                ? "w-full h-full"
                : "w-[calc(100vw-20px)] h-[calc(100vh-20px)] rounded-lg bg-white p-2 shadow-2xl"
            }`}
            style={{
              touchAction: "none",
              cursor:
                view.scale > 1
                  ? dragging
                    ? "grabbing"
                    : "grab"
                  : page
                  ? "zoom-in"
                  : "default",
            }}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              pointers.current.set(event.pointerId, {
                x: event.clientX,
                y: event.clientY,
              });
              moved.current = false;
              setDragging(viewRef.current.scale > 1);
            }}
            onPointerMove={(event) => {
              const previous = pointers.current.get(event.pointerId);
              if (!previous) return;
              const next = { x: event.clientX, y: event.clientY };
              const other = Array.from(pointers.current.entries()).find(
                ([id]) => id !== event.pointerId
              )?.[1];
              if (Math.hypot(next.x - previous.x, next.y - previous.y) > 2)
                moved.current = true;
              if (other) {
                const before = Math.hypot(
                  previous.x - other.x,
                  previous.y - other.y
                );
                const after = Math.hypot(next.x - other.x, next.y - other.y);
                if (before > 0) zoom((viewRef.current.scale * after) / before);
                moved.current = true;
              } else if (viewRef.current.scale > 1) {
                const current = viewRef.current;
                updateView({
                  ...current,
                  x: current.x + next.x - previous.x,
                  y: current.y + next.y - previous.y,
                });
              }
              pointers.current.set(event.pointerId, next);
            }}
            onPointerUp={(event) => {
              pointers.current.delete(event.pointerId);
              setDragging(false);
              if (!page || moved.current) return;
              if (closeOnOutsideImageClick) {
                const bounds = imageRef.current?.getBoundingClientRect();
                const insideImage =
                  status === "loaded" &&
                  bounds &&
                  event.clientX >= bounds.left &&
                  event.clientX <= bounds.right &&
                  event.clientY >= bounds.top &&
                  event.clientY <= bounds.bottom;
                if (!insideImage) {
                  onClose();
                  return;
                }
              }
              if (status === "loaded")
                zoom(viewRef.current.scale === 1 ? 2.5 : 1);
            }}
            onPointerCancel={(event) => {
              pointers.current.delete(event.pointerId);
              setDragging(false);
            }}
          >
            {status === "loading" && (
              <div
                role="status"
                aria-label="Loading image"
                className="absolute inset-0 flex items-center justify-center"
              >
                <Loader2
                  className="h-10 w-10 animate-spin text-branding-brown"
                  aria-hidden
                />
              </div>
            )}
            {status === "error" && (
              <p
                role="alert"
                className={`absolute inset-0 flex items-center justify-center p-6 text-center text-sm ${
                  page ? "text-white" : "text-branding-black/65"
                }`}
              >
                {errorText}
              </p>
            )}
            {annotated ? (
              <div
                className="relative max-w-full"
                style={{
                  transform,
                  width: aspectRatio
                    ? `min(100vw, ${95 * aspectRatio}vh)`
                    : undefined,
                }}
              >
                {image}
                {status === "loaded" && boxes && (
                  <ScanHighlights boxes={boxes} />
                )}
              </div>
            ) : (
              image
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
