import { TOROB_PAGE_SIZE } from './constants';

export const TOROB_PUBLIC_CATALOG_PAGE_SIZE = TOROB_PAGE_SIZE;

export function getTorobCatalogPage(value: string | string[] | undefined): number {
  const first = Array.isArray(value) ? value[0] : value;
  const parsed = Number(first);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
}

export function buildTorobCatalogPagePath(page: number): string {
  return page <= 1 ? '/torob/products' : `/torob/products?page=${Math.floor(page)}`;
}

export function getTorobCatalogNavigation(
  page: number,
  totalPages: number,
): { previous: string | null; next: string | null } {
  const normalizedPage = Math.max(1, Math.floor(page));
  const normalizedTotalPages = Math.max(1, Math.floor(totalPages));

  return {
    previous: normalizedPage > 1 ? buildTorobCatalogPagePath(normalizedPage - 1) : null,
    next:
      normalizedPage < normalizedTotalPages ? buildTorobCatalogPagePath(normalizedPage + 1) : null,
  };
}
