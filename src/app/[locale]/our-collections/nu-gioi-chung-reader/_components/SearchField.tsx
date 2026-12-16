"use client";

import type { RefObject } from "react";
import { flushSync } from "react-dom";
import { useTranslations } from "next-intl";
import { ArrowLeft, ChevronDown, ChevronUp, Search, X } from "lucide-react";

import { cn } from "@/lib/utils";

const iconButtonClass =
  "grid size-9 shrink-0 place-items-center rounded hover:bg-[#f4e7cf] hover:text-[#85590f] focus-visible:![outline-offset:-2px] disabled:text-[#b3b3b3] disabled:hover:bg-transparent";

/**
 * The sticky bar's search field and its find-bar stepper. On a phone it
 * folds into a button and opens across the bar.
 */
export default function SearchField({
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
  const stepping = hitCount !== null && hitCount > 0;
  return (
    <>
      <button
        type="button"
        className="grid size-11 shrink-0 place-items-center rounded-lg border border-[#d9d9d9] bg-white hover:border-[#85590f] hover:text-[#85590f] aria-pressed:border-[#85590f] aria-pressed:text-[#85590f] md:hidden"
        aria-label={t("openSearch")}
        aria-pressed={hitCount !== null}
        title={t("openSearch")}
        disabled={disabled}
        onClick={() => {
          // Shown and focused within the tap, or a phone won't bring up its keyboard.
          flushSync(() => onUnfold(true));
          inputRef.current?.focus();
        }}
      >
        <Search className="h-5 w-5" aria-hidden />
      </button>
      <form
        role="search"
        className={cn(
          "items-center gap-1 rounded-lg border border-[#d9d9d9] bg-white pe-1 focus-within:border-[#85590f] md:flex md:w-[24rem] md:min-w-0 md:shrink",
          unfolded
            ? "max-md:absolute max-md:inset-x-2 max-md:inset-y-1.5 max-md:z-10 max-md:flex max-md:shadow-lg"
            : "max-md:hidden"
        )}
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(false);
        }}
      >
        <button
          type="button"
          className={cn(iconButtonClass, "md:hidden")}
          aria-label={t("closeSearch")}
          title={t("closeSearch")}
          onClick={() => onUnfold(false)}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
        </button>
        <button
          type="submit"
          className={cn(iconButtonClass, "ms-1")}
          aria-label={t("searchButton")}
          title={t("searchButton")}
          disabled={disabled}
        >
          <Search className="h-4 w-4" aria-hidden />
        </button>
        <input
          ref={inputRef}
          type="search"
          enterKeyHint="search"
          className="min-h-10 min-w-0 flex-1 bg-transparent text-[0.9375rem] placeholder:text-[#767676] focus-visible:!outline-none [&::-webkit-search-cancel-button]:hidden"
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
            <button
              type="button"
              className={iconButtonClass}
              aria-label={t("previousHit")}
              title={t("previousHit")}
              disabled={!stepping}
              onClick={() => onStep(-1)}
            >
              <ChevronUp className="h-4 w-4" aria-hidden />
            </button>
            <button
              type="button"
              className={iconButtonClass}
              aria-label={t("nextHit")}
              title={t("nextHit")}
              disabled={!stepping}
              onClick={() => onStep(1)}
            >
              <ChevronDown className="h-4 w-4" aria-hidden />
            </button>
          </span>
        )}
        {value && (
          <button
            type="button"
            className={iconButtonClass}
            aria-label={t("clearSearch")}
            title={t("clearSearch")}
            onClick={onClear}
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        )}
      </form>
    </>
  );
}
