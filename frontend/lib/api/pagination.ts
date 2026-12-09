export interface PaginatedResponse<T> {
  data: T[];
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
  from: number | null;
  to: number | null;
  has_more_pages: boolean;
  has_previous_page: boolean;
}

export type PageToken = number | "ellipsis";

/**
 * Normalize either a PaginatedResponse envelope or a plain array into a PaginatedResponse.
 */
export function normalizePaginatedResponse<T>(
  payload: PaginatedResponse<T> | T[],
  fallbackPerPage: number
): PaginatedResponse<T> {
  if (!Array.isArray(payload)) {
    return payload;
  }
  const total = payload.length;
  return {
    data: payload,
    current_page: 1,
    per_page: fallbackPerPage,
    total,
    last_page: 1,
    from: total > 0 ? 1 : null,
    to: total > 0 ? total : null,
    has_more_pages: false,
    has_previous_page: false,
  };
}

/**
 * Fetch and merge every page from a paginated API endpoint when all items are needed (e.g. selects).
 */
export async function fetchAllPaginatedPages<T>(
  fetchPage: (page: number) => Promise<PaginatedResponse<T> | T[]>,
  fallbackPerPage = 50
): Promise<T[]> {
  const first = normalizePaginatedResponse(await fetchPage(1), fallbackPerPage);
  if (first.last_page <= 1) {
    return first.data;
  }
  const remainingPages = Array.from(
    { length: first.last_page - 1 },
    (_, index) => index + 2
  );
  const rest = await Promise.all(
    remainingPages.map(async (page) =>
      normalizePaginatedResponse(await fetchPage(page), first.per_page).data
    )
  );
  return [...first.data, ...rest.flat()];
}

/**
 * Build compact page tokens with ellipsis markers for large page counts.
 */
export function buildPaginationRange(
  currentPage: number,
  lastPage: number
): PageToken[] {
  if (lastPage <= 1) return [1];
  if (lastPage <= 7) {
    return Array.from({ length: lastPage }, (_, index) => index + 1);
  }

  const tokens: PageToken[] = [1];
  const windowStart = Math.max(2, currentPage - 1);
  const windowEnd = Math.min(lastPage - 1, currentPage + 1);

  if (windowStart > 2) {
    tokens.push("ellipsis");
  }
  for (let page = windowStart; page <= windowEnd; page += 1) {
    tokens.push(page);
  }
  if (windowEnd < lastPage - 1) {
    tokens.push("ellipsis");
  }
  tokens.push(lastPage);
  return tokens;
}
