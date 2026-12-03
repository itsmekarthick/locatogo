import Link from "next/link";
import { getPaginationRange } from "@/lib/utils/pagination";

interface PaginationControlsProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  startIndex: number;
  endIndex: number;
  itemLabel?: string;
  onPageChange?: (page: number) => void;
  getPageHref?: (page: number) => string;
}

const navBtnBase =
  "inline-flex h-9 items-center justify-center rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors hover:border-slate-400 dark:hover:border-slate-600 shadow-2xs";

const disabledBtnBase =
  "inline-flex h-9 items-center justify-center rounded-full border border-slate-200/70 dark:border-slate-800/70 bg-slate-100/70 dark:bg-slate-900/40 px-3.5 text-xs font-semibold text-slate-400 dark:text-slate-600 cursor-not-allowed";

/**
 * Accessible pagination bar supporting either client-side page callbacks or Next.js Link hrefs.
 */
export function PaginationControls({
  currentPage,
  totalPages,
  totalItems,
  startIndex,
  endIndex,
  itemLabel = "articles",
  onPageChange,
  getPageHref,
}: PaginationControlsProps) {
  if (totalItems === 0 || totalPages <= 1) return null;

  const tokens = getPaginationRange(currentPage, totalPages);
  const hasPrev = currentPage > 1;
  const hasNext = currentPage < totalPages;

  const renderControl = (
    page: number,
    label: string,
    active: boolean,
    ariaLabel: string
  ) => {
    const className = active
      ? "inline-flex h-9 min-w-9 items-center justify-center rounded-full bg-slate-950 dark:bg-cyan-600 px-3 text-xs font-bold text-white shadow-sm"
      : "inline-flex h-9 min-w-9 items-center justify-center rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs font-bold text-slate-600 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-600 hover:text-slate-950 dark:hover:text-white transition-colors shadow-2xs cursor-pointer";

    if (getPageHref) {
      return (
        <Link
          key={`page-${label}-${page}`}
          href={getPageHref(page)}
          aria-label={ariaLabel}
          aria-current={active ? "page" : undefined}
          className={className}
        >
          {label}
        </Link>
      );
    }

    return (
      <button
        key={`page-${label}-${page}`}
        type="button"
        onClick={() => onPageChange?.(page)}
        aria-label={ariaLabel}
        aria-current={active ? "page" : undefined}
        className={className}
      >
        {label}
      </button>
    );
  };

  const renderEdgeButton = (targetPage: number, label: string, enabled: boolean, ariaLabel: string) => {
    if (!enabled) {
      return (
        <span aria-disabled="true" className={disabledBtnBase}>
          {label}
        </span>
      );
    }

    if (getPageHref) {
      return (
        <Link href={getPageHref(targetPage)} aria-label={ariaLabel} className={navBtnBase}>
          {label}
        </Link>
      );
    }

    return (
      <button
        type="button"
        onClick={() => onPageChange?.(targetPage)}
        aria-label={ariaLabel}
        className={`${navBtnBase} cursor-pointer`}
      >
        {label}
      </button>
    );
  };

  return (
    <div className="mt-10 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-200/80 dark:border-slate-800/80 pt-6">
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Showing <span className="font-bold text-slate-900 dark:text-slate-100">{startIndex}–{endIndex}</span> of{" "}
        <span className="font-bold text-slate-900 dark:text-slate-100">{totalItems}</span> {itemLabel}
      </p>

      <nav aria-label="Pagination" className="flex flex-wrap items-center justify-center gap-1.5">
        {renderEdgeButton(currentPage - 1, "← Previous", hasPrev, "Go to previous page")}

        {tokens.map((token, idx) =>
          token === "ellipsis" ? (
            <span
              key={`ellipsis-${idx}`}
              aria-hidden="true"
              className="px-1.5 text-xs font-bold text-slate-400"
            >
              …
            </span>
          ) : (
            renderControl(
              token,
              String(token),
              token === currentPage,
              `Page ${token}`
            )
          )
        )}

        {renderEdgeButton(currentPage + 1, "Next →", hasNext, "Go to next page")}
      </nav>
    </div>
  );
}
