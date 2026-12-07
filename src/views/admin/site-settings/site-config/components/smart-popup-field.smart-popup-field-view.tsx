'use client';
import { useState } from 'react';
import { useFieldArray, useFormContext } from 'react-hook-form';
import { Alert, Box, Button, Divider, Stack, TextField, Typography } from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import AutoFixHighRoundedIcon from '@mui/icons-material/AutoFixHighRounded';
import DeleteRoundedIcon from '@mui/icons-material/DeleteRounded';
import ImageRoundedIcon from '@mui/icons-material/ImageRounded';
import { toast } from 'sonner';
import { RHFSwitch, RHFTextField } from '@/components/hook-form';
import { SmartPopupFieldProps, createEmptyStep, readAiJson } from './smart-popup-field';

import type { useSmartPopupFieldController } from './smart-popup-field.smart-popup-field-controller';

type Model = ReturnType<typeof useSmartPopupFieldController>;

export function renderSmartPopupField(model: Model) {
  const {
    disabled,
    control,
    register,
    getValues,
    setValue,
    fields,
    append,
    remove,
    aiTextIndex,
    setAiTextIndex,
    aiImageIndex,
    setAiImageIndex,
    improveStepText,
    generateStepImage,
  } = model;
  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2 }}>
      <Stack spacing={2}>
        <Stack spacing={0.5}>
          <Typography variant="h6" fontWeight={800}>
            پاپ‌آپ هوشمند سایت
          </Typography>
          <Typography variant="body2" color="text.secondary">
            پیام چندمرحله‌ای قابل ویرایش برای صفحات سایت؛ با تغییر نسخه، دوباره برای کاربران نمایش
            داده می‌شود.
          </Typography>
        </Stack>

        <Alert severity="info" variant="outlined">
          مسیرها را با کاما جدا کنید. مثال: / ، /store ، /product/* . خالی بودن یعنی همه صفحات
          عمومی.
        </Alert>

        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
          <RHFSwitch name="smartPopup.enabled" label="فعال باشد" disabled={disabled} />
          <RHFSwitch
            name="smartPopup.showOnce"
            label="برای هر کاربر فقط یک‌بار"
            disabled={disabled}
          />
        </Stack>

        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
          <RHFTextField
            name="smartPopup.version"
            label="نسخه نمایش"
            disabled={disabled}
            fullWidth
          />
          <RHFTextField
            name="smartPopup.delayMs"
            label="تاخیر نمایش (میلی‌ثانیه)"
            type="number"
            disabled={disabled}
            fullWidth
          />
          <RHFTextField
            name="smartPopup.pagesText"
            label="صفحات نمایش"
            disabled={disabled}
            fullWidth
          />
        </Stack>

        <Divider />

        <Stack spacing={1.5}>
          {fields.map((field, index) => (
            <Box key={field.id} sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 1.5 }}>
              <Stack spacing={1.25}>
                <Stack direction="row" alignItems="center" gap={1}>
                  <Typography variant="subtitle2" fontWeight={800}>
                    مرحله {index + 1}
                  </Typography>
                  <Box flex="1 1 auto" />
                  <Button
                    size="small"
                    color="error"
                    startIcon={<DeleteRoundedIcon />}
                    onClick={() => remove(index)}
                    disabled={disabled || fields.length <= 1}
                  >
                    حذف
                  </Button>
                </Stack>

                <Stack direction={{ xs: 'column', md: 'row' }} spacing={1}>
                  <TextField
                    label="عنوان"
                    fullWidth
                    disabled={disabled}
                    {...register(`smartPopup.steps.${index}.title`)}
                  />
                  <TextField
                    label="متن دکمه"
                    fullWidth
                    disabled={disabled}
                    {...register(`smartPopup.steps.${index}.actionLabel`)}
                  />
                  <TextField
                    label="لینک دکمه"
                    fullWidth
                    disabled={disabled}
                    {...register(`smartPopup.steps.${index}.actionHref`)}
                  />
                </Stack>

                <TextField
                  label="متن"
                  fullWidth
                  multiline
                  minRows={3}
                  disabled={disabled}
                  {...register(`smartPopup.steps.${index}.body`)}
                />

                <Stack direction={{ xs: 'column', md: 'row' }} spacing={1}>
                  <TextField
                    label="آدرس تصویر"
                    fullWidth
                    disabled={disabled}
                    {...register(`smartPopup.steps.${index}.imageUrl`)}
                  />
                  <TextField
                    label="Media ID"
                    fullWidth
                    disabled={disabled}
                    {...register(`smartPopup.steps.${index}.imageMediaId`)}
                  />
                </Stack>

                <Stack direction={{ xs: 'column', md: 'row' }} spacing={1}>
                  <TextField
                    label="پرامپت متن AI"
                    fullWidth
                    disabled={disabled}
                    {...register(`smartPopup.steps.${index}.aiTextPrompt`)}
                  />
                  <Button
                    variant="outlined"
                    startIcon={<AutoFixHighRoundedIcon />}
                    onClick={() => improveStepText(index)}
                    disabled={disabled || aiTextIndex !== null}
                  >
                    {aiTextIndex === index ? 'در حال تولید...' : 'بهبود متن'}
                  </Button>
                </Stack>

                <Stack direction={{ xs: 'column', md: 'row' }} spacing={1}>
                  <TextField
                    label="پرامپت تصویر AI"
                    fullWidth
                    disabled={disabled}
                    {...register(`smartPopup.steps.${index}.aiImagePrompt`)}
                  />
                  <Button
                    variant="outlined"
                    startIcon={<ImageRoundedIcon />}
                    onClick={() => generateStepImage(index)}
                    disabled={disabled || aiImageIndex !== null}
                  >
                    {aiImageIndex === index ? 'در حال تصویر...' : 'تولید تصویر'}
                  </Button>
                </Stack>
              </Stack>
            </Box>
          ))}
        </Stack>

        <Button
          variant="outlined"
          startIcon={<AddRoundedIcon />}
          onClick={() => append(createEmptyStep())}
          disabled={disabled}
        >
          افزودن مرحله
        </Button>
      </Stack>
    </Box>
  );
}
