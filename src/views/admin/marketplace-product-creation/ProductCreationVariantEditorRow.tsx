'use client';

import { Fragment, useState } from 'react';
import {
  Button,
  IconButton,
  TableCell,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  Stack,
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

export function ProductCreationVariantEditorRow({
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
  return (
    <Fragment>
      <TableRow>
        <TableCell>
          <Stack spacing={0.25} sx={{ minWidth: 180 }}>
            <Typography variant="body2" fontWeight={700} dir="ltr">
              {row.sku || 'واریانت جدید'}
            </Typography>
            <Typography variant="caption" color="text.secondary" dir="ltr">
              {row.localVariantId || 'بدون اتصال محلی'}
            </Typography>
            {row.colorLabel || row.sizeLabel ? (
              <Typography variant="caption">
                {[row.colorLabel, row.sizeLabel].filter(Boolean).join(' · ')}
              </Typography>
            ) : null}
          </Stack>
        </TableCell>
        <TableCell>
          <TextField
            id={`variant-${index}-supplierCode`}
            size="small"
            label="کد فروشنده"
            value={row.supplierCode}
            onChange={(event) => update({ supplierCode: event.target.value })}
            error={issues.includes('supplier_code')}
            helperText={issues.includes('supplier_code') ? 'الزامی' : undefined}
            disabled={disabled}
            inputProps={{ dir: 'ltr' }}
          />
        </TableCell>
        <TableCell>
          <TextField
            id={`variant-${index}-price`}
            size="small"
            label={`قیمت (${priceUnit})`}
            type="number"
            value={row.price}
            onChange={(event) => update({ price: event.target.value })}
            error={issues.includes('price')}
            helperText={issues.includes('price') ? 'باید بیشتر از صفر باشد' : undefined}
            disabled={disabled}
            inputProps={{ min: 0, step: 1, dir: 'ltr' }}
          />
        </TableCell>
        <TableCell>
          <TextField
            id={`variant-${index}-stock`}
            size="small"
            label="قابل‌فروش"
            type="number"
            value={row.stock}
            onChange={(event) => update({ stock: event.target.value })}
            error={issues.includes('stock')}
            disabled={disabled}
            inputProps={{ min: 0, step: 1, dir: 'ltr' }}
          />
        </TableCell>
        {theme === 'colored' ? (
          <TableCell>
            <TextField
              id={`variant-${index}-colorId`}
              size="small"
              label="شناسه رنگ"
              value={row.colorId || ''}
              onChange={(event) => update({ colorId: event.target.value })}
              error={issues.includes('color')}
              helperText={issues.includes('color') ? 'از گزینه واقعی مقصد انتخاب شود' : undefined}
              disabled={disabled}
              inputProps={{ dir: 'ltr' }}
            />
          </TableCell>
        ) : null}
        {theme === 'sized' ? (
          <TableCell>
            <TextField
              id={`variant-${index}-sizeId`}
              size="small"
              label="شناسه سایز"
              value={row.sizeId || ''}
              onChange={(event) => update({ sizeId: event.target.value })}
              error={issues.includes('size')}
              helperText={issues.includes('size') ? 'از گزینه واقعی مقصد انتخاب شود' : undefined}
              disabled={disabled}
              inputProps={{ dir: 'ltr' }}
            />
          </TableCell>
        ) : null}
        <TableCell>
          <Button
            size="small"
            variant={row.active ? 'contained' : 'outlined'}
            onClick={() => update({ active: !row.active })}
            disabled={disabled}
            sx={{ minHeight: 44 }}
          >
            {row.active ? 'فعال' : 'غیرفعال'}
          </Button>
        </TableCell>
        <TableCell align="center">
          <Stack direction="row" alignItems="center" justifyContent="center" spacing={0.5}>
            <Button
              size="small"
              variant="text"
              onClick={() => setDetailsOpen((open) => !open)}
              startIcon={detailsOpen ? <ExpandLessIcon /> : <ExpandMoreIcon />}
              sx={{ minHeight: 40, whiteSpace: 'nowrap' }}
            >
              {detailsOpen ? 'بستن جزئیات' : 'جزئیات بیشتر'}
            </Button>
            <Tooltip title="حذف ردیف">
              <span>
                <IconButton
                  aria-label={`حذف واریانت ${index + 1}`}
                  onClick={() => onChange(rows.filter((_, rowIndex) => rowIndex !== index))}
                  disabled={disabled || rows.length <= 1}
                  sx={{ minWidth: 44, minHeight: 44 }}
                >
                  <DeleteOutlineIcon />
                </IconButton>
              </span>
            </Tooltip>
          </Stack>
        </TableCell>
      </TableRow>
      {detailsOpen ? (
        <ProductCreationVariantDetails
          row={row}
          theme={theme}
          disabled={disabled}
          onChange={update}
        />
      ) : null}
    </Fragment>
  );
}
