'use client';

import Link from 'next/link';

import type { DataColumn } from '@/components/admin/data-list';
import StatusBadge from '@/components/admin/status-badge';
import { faNumber } from '@/components/admin/admin-tokens';

import type { ProductListItem } from '..';
import { STATUS_LABEL, STATUS_TONE } from './products-table';
import type { useProductsTableController } from './products-table.products-table-controller';
import { ProductActionsCell } from './product-actions-cell';

type Model = ReturnType<typeof useProductsTableController>;

function priceRange(product: ProductListItem): string {
  const { minPrice, maxPrice } = product;
  if (minPrice != null && maxPrice != null && minPrice !== maxPrice) {
    return `${faNumber(minPrice)} تا ${faNumber(maxPrice)}`;
  }
  const single = minPrice ?? maxPrice;
  return single != null ? faNumber(single) : '—';
}

export function buildProductColumns(model: Model): DataColumn<ProductListItem>[] {
  return [
    {
      key: 'title',
      header: 'عنوان',
      role: 'title',
      render: (product, index) => (
        <div className="min-w-0 space-y-1">
          <div className="flex min-w-0 items-center gap-2">
            <span className="shrink-0 text-xs font-bold tabular-nums text-muted-foreground">
              {faNumber(model.rowOffset + index + 1)}
            </span>
            <Link
              href={`/admin/catalog/products/save?id=${product.id}`}
              className="min-w-0 break-words text-sm font-bold leading-relaxed text-foreground hover:underline [overflow-wrap:anywhere]"
            >
              {product.title}
            </Link>
          </div>
          <p
            dir="ltr"
            className="min-w-0 break-words text-xs text-muted-foreground [overflow-wrap:anywhere]"
          >
            {product.slug || '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'نوع محصول',
      render: (product) => (
        <p className="min-w-0 break-words text-sm [overflow-wrap:anywhere]">
          {product.productTypeName}
        </p>
      ),
    },
    {
      key: 'status',
      header: 'وضعیت',
      render: (product) => (
        <StatusBadge tone={STATUS_TONE[product.status]} label={STATUS_LABEL[product.status]} />
      ),
    },
    {
      key: 'price',
      header: 'بازه قیمت (تومان)',
      render: (product) => (
        <p className="text-sm font-extrabold tracking-tight tabular-nums">{priceRange(product)}</p>
      ),
    },
    {
      key: 'inventory',
      header: 'موجودی',
      render: (product) => (
        <p className="text-sm font-extrabold tracking-tight tabular-nums">
          {product.inventoryTotal == null ? 'نامشخص' : faNumber(product.inventoryTotal)}
        </p>
      ),
    },
    {
      key: 'variants',
      header: 'واریانت‌ها',
      render: (product) => {
        const inactive = product.inactiveOrOutOfStockVariantCount;
        return (
          <div className="flex min-w-0 flex-col items-start gap-1">
            <p className="text-sm font-extrabold tracking-tight tabular-nums">
              {faNumber(product.activeInStockVariantCount)} از {faNumber(product.variantCount)} فعال
              و موجود
            </p>
            {inactive > 0 ? (
              <StatusBadge
                tone="warning"
                label={`${faNumber(inactive)} غیرفعال یا ناموجود`}
                title={`${faNumber(inactive)} واریانت غیرفعال یا ناموجود`}
              />
            ) : null}
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: 'عملیات',
      role: 'actions',
      align: 'end',
      render: (product) => <ProductActionsCell product={product} onArchive={model.handleArchive} />,
    },
  ];
}
