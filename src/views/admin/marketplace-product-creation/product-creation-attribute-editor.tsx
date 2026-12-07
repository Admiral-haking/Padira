'use client';

import { Add, DeleteOutline } from '@mui/icons-material';
import { Alert, Button, IconButton, MenuItem, Stack, TextField, Typography } from '@mui/material';
import type { ProductCreationAttributeDraft } from './product-creation-payload';
import {
  normalizeProductCreationAttributeOptions,
  upsertProductCreationAttribute,
  type ProductCreationRequiredAttribute,
} from './product-creation-attributes';

type ProductCreationAttributeEditorProps = {
  rows: ProductCreationAttributeDraft[];
  requiredAttributes: ProductCreationRequiredAttribute[];
  onChange: (rows: ProductCreationAttributeDraft[]) => void;
  disabled?: boolean;
};

export function ProductCreationAttributeEditor({
  rows,
  requiredAttributes,
  onChange,
  disabled = false,
}: ProductCreationAttributeEditorProps) {
  const missing = requiredAttributes.filter(
    (attribute) =>
      attribute.required !== false &&
      !rows.some((row) => row.id === String(attribute.id ?? '') && row.value.trim()),
  );
  const requiredIds = new Set(requiredAttributes.map((attribute) => String(attribute.id ?? '')));
  const customRows = rows.filter((row) => !requiredIds.has(row.id));

  function updateRequiredAttribute(attribute: ProductCreationRequiredAttribute, value: string) {
    onChange(upsertProductCreationAttribute(rows, attribute, value));
  }

  return (
    <Stack spacing={1.5}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={1}>
        <Stack spacing={0.25}>
          <Typography variant="subtitle1" fontWeight={800}>
            ویژگی‌های محصول
          </Typography>
          <Typography variant="caption" color="text.secondary">
            شناسه و مقدار از دستهٔ واقعی مقصد می‌آید؛ مقدارهای پیشنهادی AI بدون تأیید اعمال
            نمی‌شوند.
          </Typography>
        </Stack>
        <Button
          variant="outlined"
          startIcon={<Add />}
          onClick={() => onChange([...rows, { id: '', value: '' }])}
          disabled={disabled}
          sx={{ minHeight: 44 }}
        >
          افزودن ویژگی
        </Button>
      </Stack>
      {missing.length ? (
        <Alert severity="warning">
          {missing.length.toLocaleString('fa-IR')} ویژگی اجباری هنوز مقدار ندارد.
        </Alert>
      ) : null}
      {requiredAttributes.length ? (
        <Stack
          spacing={0.75}
          sx={{
            border: 1,
            borderColor: 'divider',
            borderRadius: 1,
            p: 1,
            bgcolor: 'action.hover',
          }}
        >
          <Typography variant="caption" fontWeight={800}>
            راهنمای فیلدهای اجباری دستهٔ انتخاب‌شده
          </Typography>
          <Stack spacing={1}>
            {requiredAttributes.map((attribute) => {
              const id = String(attribute.id ?? '');
              const row = rows.find((item) => item.id === id);
              const options = normalizeProductCreationAttributeOptions(attribute.values);
              return options.length ? (
                <TextField
                  key={id}
                  select
                  required
                  label={attribute.title || 'ویژگی اجباری'}
                  value={row?.value || ''}
                  onChange={(event) => updateRequiredAttribute(attribute, event.target.value)}
                  disabled={disabled}
                  helperText={`شناسه مقصد: ${id}`}
                  fullWidth
                >
                  <MenuItem value="">انتخاب کنید</MenuItem>
                  {options.map((option) => (
                    <MenuItem key={option.value} value={option.value}>
                      {option.label}
                    </MenuItem>
                  ))}
                </TextField>
              ) : (
                <TextField
                  key={id}
                  required
                  label={attribute.title || 'ویژگی اجباری'}
                  value={row?.value || ''}
                  onChange={(event) => updateRequiredAttribute(attribute, event.target.value)}
                  disabled={disabled}
                  helperText={`شناسه مقصد: ${id}`}
                  fullWidth
                />
              );
            })}
          </Stack>
          <Typography variant="caption" color="text.secondary">
            فیلدهای بالا از قوانین واقعی مقصد آمده‌اند؛ فقط ویژگی‌های اختصاصی را در بخش زیر اضافه
            کنید.
          </Typography>
        </Stack>
      ) : null}
      {customRows.map((row, index) => (
        <Stack key={`${row.id}-${index}`} direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <TextField
            label="شناسه ویژگی"
            value={row.id}
            onChange={(event) =>
              onChange(
                rows.map((item, itemIndex) =>
                  item === row ? { ...item, id: event.target.value } : item,
                ),
              )
            }
            disabled={disabled}
            inputProps={{ dir: 'ltr' }}
            fullWidth
          />
          <TextField
            label="مقدار ویژگی"
            value={row.value}
            onChange={(event) =>
              onChange(
                rows.map((item, itemIndex) =>
                  item === row ? { ...item, value: event.target.value } : item,
                ),
              )
            }
            disabled={disabled}
            fullWidth
          />
          <IconButton
            aria-label={`حذف ویژگی ${index + 1}`}
            onClick={() => onChange(rows.filter((item) => item !== row))}
            disabled={disabled}
            sx={{ minWidth: 44, minHeight: 44, alignSelf: { xs: 'flex-end', sm: 'center' } }}
          >
            <DeleteOutline />
          </IconButton>
        </Stack>
      ))}
      {!customRows.length && !requiredAttributes.length ? (
        <Typography variant="body2" color="text.secondary">
          هنوز ویژگی اختصاصی اضافه نشده است.
        </Typography>
      ) : null}
    </Stack>
  );
}
