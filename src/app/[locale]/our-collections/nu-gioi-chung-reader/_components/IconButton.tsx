"use client";

import { forwardRef, type ComponentPropsWithoutRef } from "react";
import { TooltipPortal } from "@radix-ui/react-tooltip";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** An icon-only button: its label is both its accessible name and its tooltip. */
const IconButton = forwardRef<
  HTMLButtonElement,
  Omit<ComponentPropsWithoutRef<"button">, "aria-label"> & { label: string }
>(function IconButton({ label, className, children, ...props }, ref) {
  return (
    <Tooltip delayDuration={300}>
      <TooltipTrigger asChild>
        <button
          ref={ref}
          type="button"
          aria-label={label}
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded enabled:hover:bg-[#f4e7cf] enabled:hover:text-[#85590f] disabled:text-[#b3b3b3] aria-pressed:bg-[#f4e7cf] aria-pressed:text-[#85590f]",
            className
          )}
          {...props}
        >
          {children}
        </button>
      </TooltipTrigger>
      {/* In a portal, or the scrolling panels would clip it. */}
      <TooltipPortal>
        <TooltipContent className="z-[60] font-halyard motion-reduce:!animate-none">
          {label}
        </TooltipContent>
      </TooltipPortal>
    </Tooltip>
  );
});

export default IconButton;
