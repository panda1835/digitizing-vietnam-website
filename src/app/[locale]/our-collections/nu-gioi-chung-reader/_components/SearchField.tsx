"use client";

import { useRef, type RefObject } from "react";
import { flushSync } from "react-dom";
import { useTranslations } from "next-intl";
import { ArrowLeft, ChevronDown, ChevronUp, Search, X } from "lucide-react";

import { cn } from "@/lib/utils";
import IconButton from "./IconButton";

const buttonClass =
  "focus-visible:![outline-offset:-2px] max-md:size-9 md:size-7";

/**
 * The toolbar's search field and its find-bar stepper. Where the toolbar has
 * no room for it, it folds into a button and opens across the bar.
 */
export default function SearchField({
  rootRef,
  inputRef,
  value,
  panelId,
  panelOpen,
  disabled,
  stale,
  step,
  hitCount,
  unfolded,
  onUnfold,
  onChange,
  onFocus,
  onSubmit,
  onStep,
  onClear,
  onDown,
}: {
  rootRef: RefObject<HTMLDivElement>;
  inputRef: RefObject<HTMLInputElement>;
  value: string;
  panelId: string;
  panelOpen: boolean;
  disabled: boolean;
  /** Whether the field holds a query that hasn't been run. */
  stale: boolean;
  /** The current Hit's place in the step order, -1 before the first step. */
  step: number;
  /** Null while no search has run. */
  hitCount: number | null;
  unfolded: boolean;
  onUnfold: (unfolded: boolean) => void;
  onChange: (value: string) => void;
  onFocus: () => void;
  onSubmit: (back: boolean) => void;
  onStep: (by: 1 | -1) => void;
  onClear: () => void;
  onDown: () => void;
}) {
  const t = useTranslations("NuGioiChungReader");
  const openRef = useRef<HTMLButtonElement>(null);
  const stepping = hitCount !== null && hitCount > 0;
  return (
    <div ref={rootRef} className="ms-auto xl:min-w-0 xl:flex-1">
      <IconButton
        ref={openRef}
        label={t("openSearch")}
        className="size-9 border border-[#cfcfcf] xl:hidden"
        aria-pressed={hitCount !== null}
        disabled={disabled}
        onClick={() => {
          // Shown and focused within the tap, or a phone won't bring up its keyboard.
          flushSync(() => onUnfold(true));
          inputRef.current?.focus();
        }}
      >
        <Search className="size-4" aria-hidden />
      </IconButton>
      <form
        role="search"
        className={cn(
          "h-9 items-center gap-0.5 rounded border border-[#cfcfcf] bg-white pe-1 ps-1 focus-within:border-[#85590f] xl:flex xl:ps-5",
          unfolded
            ? "max-xl:absolute max-xl:inset-x-2 max-xl:inset-y-2 max-xl:z-10 max-xl:flex max-xl:h-auto max-xl:shadow-lg"
            : "max-xl:hidden"
        )}
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(false);
        }}
      >
        <IconButton
          label={t("closeSearch")}
          className={cn(buttonClass, "xl:hidden")}
          onClick={() => {
            flushSync(() => onUnfold(false));
            openRef.current?.focus();
          }}
        >
          <ArrowLeft className="size-4" aria-hidden />
        </IconButton>
        {/* Not type="search": there Chrome empties the field on Esc, which already closes the results. */}
        <input
          ref={inputRef}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          className="h-full min-w-0 flex-1 bg-transparent placeholder:text-[#767676] focus-visible:!outline-none"
          placeholder={t("searchPlaceholder")}
          aria-label={t("searchLabel")}
          aria-controls={panelId}
          autoComplete="off"
          spellCheck={false}
          lang="vi"
          disabled={disabled}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onFocus={onFocus}
          onKeyDown={(event) => {
            if (event.key === "Enter" && event.shiftKey) {
              event.preventDefault();
              onSubmit(true);
            } else if (event.key === "ArrowDown" && panelOpen) {
              event.preventDefault();
              onDown();
            }
          }}
        />
        {stale && hitCount !== null && (
          <span className="shrink-0 whitespace-nowrap px-1 text-xs text-[#595959]">
            {t("pressEnter")}
          </span>
        )}
        {hitCount !== null && (
          <span
            className={cn(
              "flex shrink-0 items-center tabular-nums",
              stale && "opacity-50"
            )}
          >
            <span className="px-1 text-sm text-[#595959]">
              {step >= 0 ? step + 1 : "–"}/{hitCount}
            </span>
            <IconButton
              label={t("previousHit")}
              className={buttonClass}
              disabled={!stepping}
              onClick={() => onStep(-1)}
            >
              <ChevronUp className="size-4" aria-hidden />
            </IconButton>
            <IconButton
              label={t("nextHit")}
              className={buttonClass}
              disabled={!stepping}
              onClick={() => onStep(1)}
            >
              <ChevronDown className="size-4" aria-hidden />
            </IconButton>
          </span>
        )}
        {value && (
          <IconButton
            label={t("clearSearch")}
            className={buttonClass}
            onClick={onClear}
          >
            <X className="size-4" aria-hidden />
          </IconButton>
        )}
        <IconButton
          type="submit"
          label={t("searchButton")}
          className={buttonClass}
          disabled={disabled}
        >
          <Search className="size-4" aria-hidden />
        </IconButton>
      </form>
    </div>
  );
}
