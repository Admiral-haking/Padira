'use client';
import { Package } from 'lucide-react';

import AdminDataList from '@/components/admin/data-list';
import { AdminEmptyState } from '@/components/admin/page-shell';
import { AdminBulkBar } from '@/components/admin/toolbars';
import { buildProductColumns } from './products-table.columns';
import { ProductBulkStatusActions } from './product-bulk-status-actions';

import type { useProductsTableController } from './products-table.products-table-controller';

type Model = ReturnType<typeof useProductsTableController>;

export function renderProductsTable(model: Model, loading = false, error?: Error | null) {
  const { products, selected, allIds, selectedCount, bulkBusy } = model;

  return (
    <div className="min-w-0 space-y-3">
      <AdminBulkBar count={selectedCount} noun="محصول" onClear={() => model.setSelected(new Set())}>
        <ProductBulkStatusActions busy={bulkBusy} onApply={model.applyBulkStatus} />
      </AdminBulkBar>

      <AdminDataList
        columns={buildProductColumns(model)}
        rows={products}
        getRowKey={(product) => product.id}
        minWidth={1040}
        loading={loading}
        columnVisibility={model.columnVisibility}
        onColumnVisibilityChange={model.setColumnVisibility}
        caption="فهرست محصولات"
        errorState={
          error
            ? {
                title: 'بارگذاری محصولات انجام نشد',
                description: error.message,
                retry: model.onRefresh,
              }
            : undefined
        }
        selection={{
          selectedIds: selected,
          selectableIds: allIds,
          onToggle: model.toggleOne,
          onToggleAll: model.toggleAll,
          getLabel: (id) => `انتخاب ${products.find((p) => p.id === id)?.title ?? 'محصول'}`,
        }}
        emptyState={
          <AdminEmptyState
            icon={<Package aria-hidden className="size-10" />}
            title="هیچ محصولی یافت نشد"
            description="فیلترها را کمتر کنید یا با دکمه «محصول جدید» اولین محصول را بسازید."
          />
        }
      />
    </div>
  );
}
