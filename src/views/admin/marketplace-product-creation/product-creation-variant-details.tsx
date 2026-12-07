'use client';

import {
  Box,
  Button,
  IconButton,
  Stack,
  TableCell,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import type {
  MarketplaceCategoryTheme,
  MarketplaceVariantDraft,
} from './product-creation-contract';

export function ProductCreationVariantDetails({
  row,
  theme,
  disabled,
  onChange,
  layout = 'table',
}: {
  row: MarketplaceVariantDraft;
  theme: MarketplaceCategoryTheme;
  disabled: boolean;
  onChange: (patch: Partial<MarketplaceVariantDraft>) => void;
  layout?: 'table' | 'card';
}) {
  function updateGuide(index: number, patch: Partial<{ id: string; value: string }>) {
    const sizeGuide = [...(row.sizeGuide ?? [])];
    sizeGuide[index] = { ...sizeGuide[index], ...patch };
    onChange({ sizeGuide });
  }

  const content = (
    <Stack spacing={1}>
      <Typography variant="caption" fontWeight={800}>
        تنظیمات تکمیلی و راهنمای سایز رسمی مقصد
      </Typography>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={1}>
        <TextField
          size="small"
          label="شناسه گارانتی"
          value={row.warrantyId || ''}
          onChange={(event) => onChange({ warrantyId: event.target.value })}
          disabled={disabled}
          inputProps={{ dir: 'ltr' }}
        />
        <TextField
          size="small"
          label="حد سفارش"
          type="number"
          value={row.orderLimit || ''}
          onChange={(event) => onChange({ orderLimit: event.target.value })}
          disabled={disabled}
          inputProps={{ min: 1, step: 1, dir: 'ltr' }}
        />
        <TextField
          size="small"
          label="مهلت ارسال (روز)"
          type="number"
          value={row.leadTime || ''}
          onChange={(event) => onChange({ leadTime: event.target.value })}
          disabled={disabled}
          inputProps={{ min: 1, step: 1, dir: 'ltr' }}
        />
      </Stack>
      {theme === 'sized' ? (
        <Stack spacing={1}>
          {(row.sizeGuide ?? []).map((item, index) => (
            <Stack
              key={`${row.localVariantId || 'new'}-size-guide-${index}`}
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1}
            >
              <TextField
                size="small"
                label="شناسه فیلد سایز"
                value={item.id}
                onChange={(event) => updateGuide(index, { id: event.target.value })}
                disabled={disabled}
                inputProps={{ dir: 'ltr' }}
              />
              <TextField
                size="small"
                label="مقدار اندازه"
                type="number"
                value={item.value}
                onChange={(event) => updateGuide(index, { value: event.target.value })}
                disabled={disabled}
                inputProps={{ min: 0, step: 0.1, dir: 'ltr' }}
              />
              <IconButton
                aria-label={`حذف مقدار راهنمای سایز ${index + 1}`}
                onClick={() =>
                  onChange({
                    sizeGuide: (row.sizeGuide ?? []).filter(
                      (_, currentIndex) => currentIndex !== index,
                    ),
                  })
                }
                disabled={disabled}
                sx={{ minWidth: 44, minHeight: 44 }}
              >
                <DeleteOutlineIcon />
              </IconButton>
            </Stack>
          ))}
          <Button
            size="small"
            variant="text"
            onClick={() =>
              onChange({ sizeGuide: [...(row.sizeGuide ?? []), { id: '', value: '' }] })
            }
            disabled={disabled}
            sx={{ alignSelf: 'flex-start', minHeight: 44 }}
          >
            افزودن مقدار راهنمای سایز
          </Button>
        </Stack>
      ) : null}
    </Stack>
  );

  if (layout === 'card') {
    return <Box sx={{ p: 1.5, bgcolor: 'action.hover', borderRadius: 2 }}>{content}</Box>;
  }

  return (
    <TableRow>
      <TableCell colSpan={theme === 'no_color_no_size' ? 6 : 7}>{content}</TableCell>
    </TableRow>
  );
}
