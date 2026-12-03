export type PaginationToken = number | "ellipsis";

export interface PaginatedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
}

/**
 * Parses a URL query page parameter into a safe 1-based page number.
 */
export function parsePositivePage(
  rawPage: string | string[] | null | undefined,
  maxPage?: number
): number {
  const value = Array.isArray(rawPage) ? rawPage[0] : rawPage;
  const parsed = value ? Number.parseInt(value, 10) : 1;
  const normalized = Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;

  if (typeof maxPage === "number" && maxPage >= 1) {
    return Math.min(normalized, maxPage);
  }
  return normalized;
}

/**
 * Slices an in-memory array into a clamped 1-based page with display bounds.
 */
export function paginateItems<T>(
  items: readonly T[],
  rawPage: number,
  pageSize: number
): PaginatedResult<T> {
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const page = Math.min(Math.max(1, Math.floor(rawPage) || 1), totalPages);

  if (totalItems === 0) {
    return {
      items: [],
      page: 1,
      pageSize: safePageSize,
      totalItems: 0,
      totalPages: 1,
      startIndex: 0,
      endIndex: 0,
    };
  }

  const offset = (page - 1) * safePageSize;
  const sliced = items.slice(offset, offset + safePageSize);

  return {
    items: sliced,
    page,
    pageSize: safePageSize,
    totalItems,
    totalPages,
    startIndex: offset + 1,
    endIndex: offset + sliced.length,
  };
}

/**
 * Generates compact page buttons with ellipsis when totalPages exceeds 7.
 */
export function getPaginationRange(
  currentPage: number,
  totalPages: number
): PaginationToken[] {
  if (totalPages <= 1) return [1];
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const tokens: PaginationToken[] = [1];
  const left = Math.max(2, currentPage - 1);
  const right = Math.min(totalPages - 1, currentPage + 1);

  if (left > 2) tokens.push("ellipsis");
  for (let p = left; p <= right; p += 1) {
    tokens.push(p);
  }
  if (right < totalPages - 1) tokens.push("ellipsis");
  tokens.push(totalPages);

  return tokens;
}
