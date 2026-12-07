'use client';
import { useProductsTableController } from './products-table.products-table-controller';
import { renderProductsTable } from './products-table.products-table-view';

import type { StatusTone } from '@/components/admin/status-badge';

import type { ProductListItem } from '..';

export const STATUS_LABEL: Record<ProductListItem['status'], string> = {
  draft: 'پیش‌نویس',
  active: 'فعال',
  archived: 'آرشیو',
};

/**
 * Product status as a `StatusBadge` tone rather than a MUI `Chip` colour.
 *
 * A `Chip color="warning"` and a `Chip color="error"` sit ΔE 14.4 apart on this
 * palette — under the 15 floor, i.e. hard to separate even with full colour
 * vision. `StatusBadge` pairs each tone with its own icon so the distinction
 * never rests on the hue.
 */
export const STATUS_TONE: Record<ProductListItem['status'], StatusTone> = {
  draft: 'warning',
  active: 'success',
  archived: 'neutral',
};

export default function ProductsTable({
  products,
  page,
  pageSize,
  onRefresh,
  loading = false,
  error,
}: {
  products: ProductListItem[];
  page: number;
  pageSize: number;
  onRefresh?: () => Promise<void> | void;
  loading?: boolean;
  error?: Error | null;
}) {
  const model = useProductsTableController({ products, page, pageSize, onRefresh });
  return renderProductsTable(model, loading, error);
}
