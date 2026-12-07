'use client';

import { Stack, Typography } from '@mui/material';
import Link from 'next/link';

import type { DataColumn } from '@/components/admin/data-list';
import StatusBadge from '@/components/admin/status-badge';
import { adminFullTextSx, adminReadoutSx, faNumber } from '@/components/admin/admin-tokens';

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
        <Stack sx={{ gap: 0.5, minWidth: 0 }}>
          <Stack direction="row" alignItems="center" sx={{ gap: 0.75, minWidth: 0 }}>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ ...adminReadoutSx, fontWeight: 700, flexShrink: 0 }}
            >
              {faNumber(model.rowOffset + index + 1)}
            </Typography>
            <Typography
              component={Link}
              href={`/admin/catalog/products/save?id=${product.id}`}
              sx={{
                ...adminFullTextSx,
                fontWeight: 700,
                fontSize: 14,
                lineHeight: 1.6,
                color: 'text.primary',
                textDecoration: 'none',
                '&:hover': { textDecoration: 'underline' },
              }}
            >
              {product.title}
            </Typography>
          </Stack>
          <Typography
            variant="caption"
            color="text.secondary"
            dir="ltr"
            sx={{ ...adminFullTextSx, textAlign: 'start' }}
          >
            {product.slug || '—'}
          </Typography>
        </Stack>
      ),
    },
    {
      key: 'type',
      header: 'نوع محصول',
      render: (product) => (
        <Typography variant="body2" sx={adminFullTextSx}>
          {product.productTypeName}
        </Typography>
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
        <Typography variant="body2" sx={adminReadoutSx}>
          {priceRange(product)}
        </Typography>
      ),
    },
    {
      key: 'inventory',
      header: 'موجودی',
      render: (product) => (
        <Typography variant="body2" sx={adminReadoutSx}>
          {product.inventoryTotal == null ? 'نامشخص' : faNumber(product.inventoryTotal)}
        </Typography>
      ),
    },
    {
      key: 'variants',
      header: 'واریانت‌ها',
      render: (product) => {
        const inactive = product.inactiveOrOutOfStockVariantCount;
        return (
          <Stack sx={{ gap: 0.5, minWidth: 0, alignItems: 'flex-start' }}>
            <Typography variant="body2" sx={adminReadoutSx}>
              {faNumber(product.activeInStockVariantCount)} از {faNumber(product.variantCount)} فعال
              و موجود
            </Typography>
            {inactive > 0 ? (
              <StatusBadge
                tone="warning"
                label={`${faNumber(inactive)} غیرفعال یا ناموجود`}
                title={`${faNumber(inactive)} واریانت غیرفعال یا ناموجود`}
              />
            ) : null}
          </Stack>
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
