'use client';

import {
  Box,
  InputAdornment,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { memo } from 'react';
import { missingRequiredDigikalaSizeGuideFields } from '@/services/digikala/creation-contract';
import { TransferVariantSummary } from './transfer-variant-summary';

import type { useBecomeSellerDialogController } from './become-seller-dialog.become-seller-dialog-controller';

type Model = ReturnType<typeof useBecomeSellerDialogController>;
type Props = Pick<
  Model,
  | 'rows'
  | 'loadingVariants'
  | 'sizeGuideFields'
  | 'sizeGuideRequired'
  | 'updateRow'
  | 'updateRowSizeGuide'
  | 'getRowSizeGuideValue'
  | 'validationErrors'
>;

export const BecomeSellerVariantTable = memo(function BecomeSellerVariantTable({
  rows,
  loadingVariants,
  sizeGuideFields,
  sizeGuideRequired,
  updateRow,
  updateRowSizeGuide,
  getRowSizeGuideValue,
  validationErrors,
}: Props) {
  if (loadingVariants) {
    return <Skeleton variant="rounded" height={180} aria-label="در حال دریافت واریانت‌ها" />;
  }

  return (
    <TableContainer
      sx={{
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
        maxHeight: { xs: '42dvh', sm: '52dvh' },
        overflowX: 'auto',
        overflowY: 'auto',
        WebkitOverflowScrolling: 'touch',
        '& table': { minWidth: 820 },
      }}
    >
      <Table
        size="small"
        stickyHeader
        sx={{
          '& td, & th': { verticalAlign: 'middle' },
          '& td': { overflowWrap: 'anywhere' },
        }}
      >
        <TableHead>
          <TableRow>
            <TableCell>واریانت</TableCell>
            <TableCell>ویژگی / وضعیت</TableCell>
            <TableCell width={150}>شناسه‌های مقصد</TableCell>
            <TableCell width={130}>قیمت (تومان)</TableCell>
            <TableCell width={90}>موجودی</TableCell>
            <TableCell width={160}>کد فروشنده</TableCell>
            {sizeGuideFields.length ? <TableCell>راهنمای سایز مقصد</TableCell> : null}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.product_variant_id}>
              <TableCell sx={{ minWidth: 260 }}>
                <Stack direction="row" gap={1} alignItems="center">
                  {row.image_src && (
                    <Box
                      component="img"
                      src={row.image_src}
                      width={34}
                      height={34}
                      sx={{ borderRadius: 0.5, flexShrink: 0 }}
                    />
                  )}
                  <Stack gap={0.25} sx={{ minWidth: 0 }}>
                    <Typography variant="caption" sx={{ overflowWrap: 'anywhere' }}>
                      {row.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ direction: 'ltr' }}>
                      کد: {row.product_variant_id}
                    </Typography>
                  </Stack>
                </Stack>
              </TableCell>
              <TableCell>
                <TransferVariantSummary
                  variant={row as unknown as Record<string, unknown>}
                  compact={false}
                />
              </TableCell>
              <TableCell>
                <Stack spacing={0.75}>
                  <TextField
                    size="small"
                    label="شناسه رنگ"
                    value={row.color_id ?? ''}
                    error={Boolean(validationErrors[String(row.product_variant_id)]?.color_id)}
                    helperText={validationErrors[String(row.product_variant_id)]?.color_id}
                    inputProps={{ dir: 'ltr', inputMode: 'numeric' }}
                    onChange={(event) =>
                      updateRow(row.product_variant_id, 'color_id', event.target.value)
                    }
                  />
                  <TextField
                    size="small"
                    label="شناسه سایز"
                    value={row.size_id ?? ''}
                    error={Boolean(validationErrors[String(row.product_variant_id)]?.size_id)}
                    helperText={validationErrors[String(row.product_variant_id)]?.size_id}
                    inputProps={{ dir: 'ltr', inputMode: 'numeric' }}
                    onChange={(event) =>
                      updateRow(row.product_variant_id, 'size_id', event.target.value)
                    }
                  />
                </Stack>
              </TableCell>
              <TableCell>
                <TextField
                  size="small"
                  type="number"
                  value={row.price}
                  error={Boolean(validationErrors[String(row.product_variant_id)]?.price)}
                  helperText={validationErrors[String(row.product_variant_id)]?.price}
                  inputProps={{ min: 1, step: 1, inputMode: 'numeric', dir: 'ltr' }}
                  onChange={(event) =>
                    updateRow(row.product_variant_id, 'price', event.target.value)
                  }
                  slotProps={{
                    input: { endAdornment: <InputAdornment position="end">ت</InputAdornment> },
                  }}
                />
              </TableCell>
              <TableCell>
                <TextField
                  size="small"
                  type="number"
                  value={row.stock}
                  error={Boolean(validationErrors[String(row.product_variant_id)]?.stock)}
                  helperText={validationErrors[String(row.product_variant_id)]?.stock}
                  inputProps={{ min: 0, step: 1, inputMode: 'numeric', dir: 'ltr' }}
                  onChange={(event) =>
                    updateRow(row.product_variant_id, 'stock', event.target.value)
                  }
                />
              </TableCell>
              <TableCell>
                <TextField
                  size="small"
                  value={row.seller_code}
                  required
                  label="کد فروشنده مقصد"
                  error={Boolean(validationErrors[String(row.product_variant_id)]?.seller_code)}
                  helperText={validationErrors[String(row.product_variant_id)]?.seller_code}
                  inputProps={{ dir: 'ltr', inputMode: 'text' }}
                  onChange={(event) =>
                    updateRow(row.product_variant_id, 'seller_code', event.target.value)
                  }
                />
              </TableCell>
              {sizeGuideFields.length ? (
                <TableCell sx={{ minWidth: 210 }}>
                  <Stack spacing={0.75}>
                    {sizeGuideFields.map((field, index) => {
                      const fieldId = String(field.id ?? '').trim();
                      const missing = new Set(
                        missingRequiredDigikalaSizeGuideFields(sizeGuideFields, row.size_guide).map(
                          (item) => String(item.id ?? '').trim(),
                        ),
                      );
                      const required =
                        sizeGuideRequired &&
                        field.required !== false &&
                        field.is_required !== false;
                      return (
                        <TextField
                          key={fieldId || index}
                          size="small"
                          type="number"
                          required={required}
                          label={String(field.title ?? field.name ?? fieldId)}
                          error={required && missing.has(fieldId)}
                          helperText={
                            required && missing.has(fieldId)
                              ? 'مقدار معتبر مقصد را وارد کنید'
                              : undefined
                          }
                          inputProps={{ inputMode: 'decimal', dir: 'ltr' }}
                          value={getRowSizeGuideValue(row, fieldId)}
                          onChange={(event) =>
                            updateRowSizeGuide(row.product_variant_id, fieldId, event.target.value)
                          }
                        />
                      );
                    })}
                  </Stack>
                </TableCell>
              ) : null}
            </TableRow>
          ))}
          {!rows.length && (
            <TableRow>
              <TableCell colSpan={sizeGuideFields.length ? 7 : 6} align="center" sx={{ py: 3 }}>
                <Typography variant="body2" color="text.secondary">
                  واریانتی یافت نشد
                </Typography>
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );
});
