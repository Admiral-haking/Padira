'use client';

import type { JSX } from 'react';
import { Box, Button, Grid, IconButton, MenuItem, Stack, Typography } from '@mui/material';
import { useFieldArray, type Control } from 'react-hook-form';

import { Field } from '@/components/hook-form';
import Orderly from '@/components/orderly';
import ColorIcon from './color-icon';
import {
  COLOR_FAMILY_OPTIONS,
  createEmptyColorValue,
  type ProductTypeFormValues,
} from '../product-type-helpers';

type ColorValuesEditorProps = {
  control: Control<ProductTypeFormValues>;
  attributeIndex: number;
};

type ColorValueItemProps = {
  control: Control<ProductTypeFormValues>;
  attributeIndex: number;
  colorIndex: number;
  onRemove: () => void;
  canRemove: boolean;
};

export default function ColorValuesEditor({
  control,
  attributeIndex,
}: ColorValuesEditorProps): JSX.Element {
  const { fields, append, remove } = useFieldArray({
    control,
    name: `attributes.${attributeIndex}.colorValues` as const,
  });

  return (
    <Stack gap={1} direction="row" flexWrap="wrap">
      {fields.length === 0 ? (
        <Typography color="text.secondary">برای این ویژگی هنوز رنگی تعریف نشده است.</Typography>
      ) : null}

      {fields.map((field, colorIndex) => (
        <Orderly
          key={field.id}
          buttonProps={{
            variant: 'contained',
            children: field.rtlName || field.name || field.key || `رنگ ${colorIndex + 1}`,
            startIcon: <ColorIcon swatches={field.swatches.map((x) => x.value)} />,
          }}
        >
          <ColorValueItem
            control={control}
            attributeIndex={attributeIndex}
            colorIndex={colorIndex}
            onRemove={() => remove(colorIndex)}
            canRemove={fields.length > 1}
          />
        </Orderly>
      ))}

      <Button
        type="button"
        variant="outlined"
        onClick={() => append(createEmptyColorValue())}
        startIcon={
          <svg xmlns="http://www.w3.org/2000/svg" width={20} height={20} viewBox="0 0 24 24">
            <path
              fill="currentColor"
              d="M12 5c.414 0 .75.336.75.75V11.25H18c.414 0 .75.336.75.75s-.336.75-.75.75h-5.25V18c0 .414-.336.75-.75.75s-.75-.336-.75-.75v-5.25H6c-.414 0-.75-.336-.75-.75s.336-.75.75-.75h5.25V5.75c0-.414.336-.75.75-.75"
            />
          </svg>
        }
      >
        افزودن رنگ جدید
      </Button>
    </Stack>
  );
}

function ColorValueItem({
  control,
  attributeIndex,
  colorIndex,
  onRemove,
  canRemove,
}: ColorValueItemProps): JSX.Element {
  const swatchName = `attributes.${attributeIndex}.colorValues.${colorIndex}.swatches` as const;
  const { fields: swatchFields, append, remove } = useFieldArray({ control, name: swatchName });

  const swatchLimitReached = swatchFields.length >= 6;

  return (
    <Box>
      <Stack spacing={2}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography fontWeight={600}>رنگ #{colorIndex + 1}</Typography>
          <Stack direction="row">
            <Field.Switch
              name={`attributes.${attributeIndex}.colorValues.${colorIndex}.active`}
              label="فعال"
            />
            <Button
              color="error"
              variant="contained"
              aria-label="remove color"
              onClick={onRemove}
              disabled={!canRemove}
            >
              حذف
            </Button>
          </Stack>
        </Stack>

        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 3 }}>
            <Field.Text
              name={`attributes.${attributeIndex}.colorValues.${colorIndex}.key`}
              label="شناسه رنگ *"
              inputProps={{ dir: 'ltr' }}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 3 }}>
            <Field.Text
              name={`attributes.${attributeIndex}.colorValues.${colorIndex}.name`}
              label="نام نمایش"
            />
          </Grid>
          <Grid size={{ xs: 12, md: 3 }}>
            <Field.Select
              name={`attributes.${attributeIndex}.colorValues.${colorIndex}.family`}
              label="خانواده رنگ"
            >
              {COLOR_FAMILY_OPTIONS.map((option) => (
                <MenuItem key={option.value || 'unset'} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </Field.Select>
          </Grid>
          <Grid size={{ xs: 12, md: 3 }}>
            <Field.Text
              name={`attributes.${attributeIndex}.colorValues.${colorIndex}.rtlName`}
              label="نام جایگزین (RTL)"
            />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}></Grid>
        </Grid>

        <Field.Text
          name={`attributes.${attributeIndex}.colorValues.${colorIndex}.aliases`}
          label="نام‌های مستعار"
          multiline
          minRows={2}
          helperText="هر نام را در خط جداگانه وارد کنید"
        />

        <Stack spacing={1}>
          <Typography variant="subtitle2">کدهای رنگ</Typography>
          <Stack spacing={1}>
            {swatchFields.map((swatch, swatchIndex) => (
              <Stack key={swatch.id} direction="row" spacing={1} alignItems="center">
                <Field.Text
                  name={`attributes.${attributeIndex}.colorValues.${colorIndex}.swatches.${swatchIndex}.value`}
                  label={`کد ${swatchIndex + 1}`}
                  inputProps={{ dir: 'ltr', placeholder: '#FFFFFF' }}
                  type="color"
                />
                <IconButton
                  aria-label="remove swatch"
                  onClick={() => remove(swatchIndex)}
                  disabled={swatchFields.length <= 1}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width={20}
                    height={20}
                    viewBox="0 0 24 24"
                  >
                    <path
                      fill="currentColor"
                      d="M6 6h12v2H6zm1 4h10l-.7 9.1A1 1 0 0 1 15.305 20h-6.61a1 1 0 0 1-.995-.9zM10 4h4v2h-4z"
                    />
                  </svg>
                </IconButton>
              </Stack>
            ))}
          </Stack>

          <Button
            type="button"
            variant="text"
            onClick={() => append({ value: '#FFFFFF' })}
            disabled={swatchLimitReached}
            sx={{ alignSelf: 'flex-start' }}
          >
            افزودن کد رنگ
          </Button>
        </Stack>
      </Stack>
    </Box>
  );
}
