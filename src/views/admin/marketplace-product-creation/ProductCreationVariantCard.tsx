'use client';

import { useState } from 'react';
import {
  Button,
  Card,
  CardContent,
  Chip,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import type {
  MarketplaceCategoryTheme,
  MarketplaceVariantDraft,
} from './product-creation-contract';
import { ProductCreationVariantDetails } from './product-creation-variant-details';

type Props = {
  row: MarketplaceVariantDraft;
  index: number;
  rows: MarketplaceVariantDraft[];
  theme: MarketplaceCategoryTheme;
  priceUnit: string;
  disabled: boolean;
  issues: string[];
  onChange: (rows: MarketplaceVariantDraft[]) => void;
};

function updateRow(
  rows: MarketplaceVariantDraft[],
  index: number,
  patch: Partial<MarketplaceVariantDraft>,
) {
  return rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row));
}

export function ProductCreationVariantCard({
  row,
  index,
  rows,
  theme,
  priceUnit,
  disabled,
  issues,
  onChange,
}: Props) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const update = (patch: Partial<MarketplaceVariantDraft>) =>
    onChange(updateRow(rows, index, patch));
  const remove = () => onChange(rows.filter((_, rowIndex) => rowIndex !== index));

  return (
    <Card variant="outlined" sx={{ borderRadius: 2 }}>
      <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
        <Stack spacing={1.25}>
          <Stack direction="row" alignItems="center" spacing={1}>
            <Stack spacing={0.25} sx={{ minWidth: 0, flex: 1 }}>
              <Typography fontWeight={800} noWrap dir="ltr">
                {row.sku || 'واریانت جدید'}
              </Typography>
              <Typography variant="caption" color="text.secondary" noWrap dir="ltr">
                {row.localVariantId || 'بدون اتصال محلی'}
              </Typography>
              {row.colorLabel || row.sizeLabel ? (
                <Typography variant="caption" color="text.secondary">
                  {[row.colorLabel, row.sizeLabel].filter(Boolean).join(' · ')}
                </Typography>
              ) : null}
            </Stack>
            <IconButton
              aria-label={`حذف واریانت ${index + 1}`}
              onClick={remove}
              disabled={disabled || rows.length <= 1}
              sx={{ minWidth: 44, minHeight: 44 }}
            >
              <DeleteOutlineIcon />
            </IconButton>
          </Stack>

          {issues.length ? (
            <Stack direction="row" flexWrap="wrap" gap={0.5} useFlexGap>
              {issues.map((issue) => (
                <Chip key={issue} size="small" color="warning" label={issue} />
              ))}
            </Stack>
          ) : null}

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <TextField
              label="کد فروشنده"
              value={row.supplierCode}
              onChange={(event) => update({ supplierCode: event.target.value })}
              error={issues.includes('supplier_code')}
              disabled={disabled}
              inputProps={{ dir: 'ltr' }}
              fullWidth
            />
            <TextField
              label={`قیمت (${priceUnit})`}
              type="number"
              value={row.price}
              onChange={(event) => update({ price: event.target.value })}
              error={issues.includes('price')}
              disabled={disabled}
              inputProps={{ min: 0, step: 1, dir: 'ltr' }}
              fullWidth
            />
            <TextField
              label="موجودی قابل‌فروش"
              type="number"
              value={row.stock}
              onChange={(event) => update({ stock: event.target.value })}
              error={issues.includes('stock')}
              disabled={disabled}
              inputProps={{ min: 0, step: 1, dir: 'ltr' }}
              fullWidth
            />
          </Stack>

          {theme === 'colored' ? (
            <TextField
              label="شناسه رنگ"
              value={row.colorId || ''}
              onChange={(event) => update({ colorId: event.target.value })}
              error={issues.includes('color')}
              disabled={disabled}
              inputProps={{ dir: 'ltr' }}
              fullWidth
            />
          ) : null}
          {theme === 'sized' ? (
            <TextField
              label="شناسه سایز"
              value={row.sizeId || ''}
              onChange={(event) => update({ sizeId: event.target.value })}
              error={issues.includes('size')}
              disabled={disabled}
              inputProps={{ dir: 'ltr' }}
              fullWidth
            />
          ) : null}

          <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
            <Button
              size="small"
              variant={row.active ? 'contained' : 'outlined'}
              onClick={() => update({ active: !row.active })}
              disabled={disabled}
              sx={{ minHeight: 44 }}
            >
              {row.active ? 'فعال' : 'غیرفعال'}
            </Button>
            <Button
              size="small"
              variant="text"
              onClick={() => setDetailsOpen((open) => !open)}
              startIcon={detailsOpen ? <ExpandLessIcon /> : <ExpandMoreIcon />}
              sx={{ minHeight: 44 }}
            >
              {detailsOpen ? 'بستن جزئیات' : 'جزئیات تکمیلی'}
            </Button>
          </Stack>
          {detailsOpen ? (
            <ProductCreationVariantDetails
              row={row}
              theme={theme}
              disabled={disabled}
              onChange={update}
              layout="card"
            />
          ) : null}
        </Stack>
      </CardContent>
    </Card>
  );
}
