'use client';

import { useCallback, useMemo, useState } from 'react';
import { toast } from 'sonner';

import { faNumber } from '@/components/admin/admin-tokens';
import { useAdminColumnVisibility } from '@/components/admin/use-admin-column-visibility';
import { archiveProduct, updateProductBulkStatus } from './products-table.api';
import { useVisibleProductSelection } from './use-visible-product-selection';

import type { ProductListItem } from '..';
import { STATUS_LABEL } from './products-table';

export function useProductsTableController({
  products,
  page,
  pageSize,
  onRefresh,
}: {
  products: ProductListItem[];
  page: number;
  pageSize: number;
  onRefresh?: () => Promise<void> | void;
}) {
  const rowOffset = Math.max(0, page - 1) * pageSize;

  // ── Bulk selection + group status change ──────────────────────────────────
  const [columnVisibility, setColumnVisibility] = useAdminColumnVisibility();
  const [bulkBusy, setBulkBusy] = useState(false);
  const allIds = useMemo(() => products.map((p) => p.id), [products]);
  const { selected, setSelected, selectedCount, allSelected, someSelected, toggleOne, toggleAll } =
    useVisibleProductSelection(allIds);

  const applyBulkStatus = useCallback(
    async (status: 'active' | 'draft' | 'archived') => {
      const ids = allIds.filter((id) => selected.has(id));
      if (!ids.length) return;
      const label = STATUS_LABEL[status];
      if (status === 'archived' && !window.confirm(`آرشیو کردن ${faNumber(ids.length)} محصول؟`))
        return;
      setBulkBusy(true);
      try {
        const response = await updateProductBulkStatus(ids, status);
        if (!response.ok) {
          const message = (await response.text().catch(() => '')) || response.statusText;
          throw new Error(message || 'خطا در به‌روزرسانی گروهی');
        }
        const data = (await response.json().catch(() => ({}))) as { modified?: number };
        toast.success(`${faNumber(data.modified ?? ids.length)} محصول به «${label}» تغییر کرد`);
        setSelected(new Set());
        if (typeof onRefresh === 'function') await onRefresh();
        else window.location.reload();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'خطا در به‌روزرسانی گروهی');
      } finally {
        setBulkBusy(false);
      }
    },
    [allIds, onRefresh],
  );

  const handleArchive = useCallback(
    async (id: string) => {
      const confirmed = window.confirm('آیا از آرشیو کردن این محصول مطمئن هستید؟');
      if (!confirmed) return;

      const response = await archiveProduct(id);

      if (!response.ok) {
        const message = (await response.text().catch(() => '')) || response.statusText;
        toast.error(message || 'خطا در به‌روزرسانی محصول');
        return;
      }

      toast.success('محصول با موفقیت آرشیو شد');
      if (typeof onRefresh === 'function') {
        try {
          await onRefresh();
        } catch (err) {
          console.error(err);
          window.location.reload();
        }
      } else {
        window.location.reload();
      }
    },
    [onRefresh],
  );

  return {
    products,
    page,
    pageSize,
    onRefresh,
    rowOffset,
    selected,
    columnVisibility,
    setColumnVisibility,
    setSelected,
    bulkBusy,
    setBulkBusy,
    allIds,
    selectedCount,
    allSelected,
    someSelected,
    toggleOne,
    toggleAll,
    applyBulkStatus,
    handleArchive,
  };
}
