"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Image from "next/image";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import dropDown from "./drop-down.svg";

type Option = { value: number; text: string };

function Options({
  value,
  options,
  onPick,
}: {
  value: number;
  options: Option[];
  onPick: (value: number) => void;
}) {
  const groupRef = useRef<HTMLDivElement>(null);

  // Radix starts at the first row; a frame later it has placed and sized the list.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const list = groupRef.current?.closest<HTMLElement>("[role=menu]");
      const row = list?.querySelector<HTMLElement>("[data-state=checked]");
      if (!list || !row) return;
      row.focus({ preventScroll: true });
      list.scrollTop =
        row.offsetTop - (list.clientHeight - row.offsetHeight) / 2;
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <DropdownMenuRadioGroup
      ref={groupRef}
      value={String(value)}
      onValueChange={(picked) => onPick(Number(picked))}
    >
      {options.map((option) => (
        <DropdownMenuRadioItem
          key={option.value}
          value={String(option.value)}
          className="min-h-9 cursor-pointer pe-4 text-base tabular-nums data-[state=checked]:bg-[#f4e7cf] data-[state=checked]:font-semibold"
        >
          {option.text}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  );
}

/** A toolbar drop-down for one choice out of a list, opening at the current one. */
export default function PickMenu({
  label,
  value,
  options,
  disabled,
  className,
  children,
  onPick,
}: {
  label: string;
  value: number;
  options: Option[];
  disabled?: boolean;
  className?: string;
  children: ReactNode;
  onPick: (value: number) => void;
}) {
  return (
    // Not modal: a modal menu locks the window's scroll, which shifts the page.
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        disabled={disabled}
        className={cn(
          "flex h-9 min-w-0 items-center gap-1 rounded hover:text-[#85590f] disabled:text-[#b3b3b3] aria-expanded:text-[#85590f]",
          className
        )}
      >
        <span className="sr-only">{label}: </span>
        <span className="min-w-0 truncate">{children}</span>
        <Image src={dropDown} alt="" className="shrink-0" unoptimized />
      </DropdownMenuTrigger>
      {/* No closing animation: focus returns only once it ends, which would shut a menu opened meanwhile. */}
      <DropdownMenuContent
        aria-label={label}
        className="z-[60] max-h-[min(24rem,var(--radix-dropdown-menu-content-available-height))] font-halyard data-[state=closed]:!animate-none motion-reduce:!animate-none"
      >
        <Options value={value} options={options} onPick={onPick} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
