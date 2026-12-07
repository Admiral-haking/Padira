'use client';
import { useEffect, useMemo, useState } from 'react';
import { useForm, useFieldArray, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  CircularProgress,
  Grid,
  IconButton,
  MenuItem,
  Stack,
  Switch,
  Typography,
} from '@mui/material';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { Form, Field } from '@/components/hook-form';
import {
  PROVINCE_NAMES,
  deriveProvinceCityFromRegion,
  getCitiesByProvinceName,
  isCityInProvince,
} from '@/utils/location';
import {
  pricingRowSchema,
  transportFormSchema,
  TransportFormValues,
  TransportDTO,
  TransportSaveProps,
  buildDefaultValues,
  createEmptyPricingRow,
} from './save';

import type { useTransportSaveViewController } from './save.transport-save-view-controller';

type Model = ReturnType<typeof useTransportSaveViewController>;

export function renderTransportSaveView(model: Model) {
  const {
    defaultValues,
    router,
    formError,
    setFormError,
    isEditing,
    methods,
    control,
    handleSubmit,
    reset,
    setValue,
    isSubmitting,
    fields,
    append,
    remove,
    pricingRowsWatch,
    cityOptionsByIndex,
    onSubmit,
  } = model;
  return (
    <Box sx={{ py: 4 }}>
      <Stack spacing={3}>
        <Typography variant="h4">
          {isEditing ? 'ویرایش روش حمل و نقل' : 'روش حمل و نقل جدید'}
        </Typography>

        {formError && <Alert severity="error">{formError}</Alert>}

        <Form methods={methods as any} onSubmit={onSubmit}>
          <Stack spacing={3}>
            <Card>
              <CardHeader title="اطلاعات اصلی" />
              <CardContent>
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, md: 6 }}>
                    <Field.Text name="name" label="نام روش *" fullWidth />
                  </Grid>
                  <Grid size={{ xs: 12, md: 6 }}>
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <Typography>وضعیت</Typography>
                      <Switch
                        checked={!!methods.watch('isActive')}
                        onChange={(event) => methods.setValue('isActive', event.target.checked)}
                      />
                      <Typography color="text.secondary">
                        {methods.watch('isActive') ? 'فعال' : 'غیرفعال'}
                      </Typography>
                    </Stack>
                  </Grid>
                </Grid>
              </CardContent>
            </Card>

            <Card>
              <CardHeader
                title="ردیف‌های قیمت‌گذاری"
                action={
                  <Button
                    type="button"
                    variant="outlined"
                    onClick={() => append(createEmptyPricingRow())}
                  >
                    افزودن ردیف جدید
                  </Button>
                }
              />
              <CardContent>
                <Stack spacing={2}>
                  {fields.length === 0 ? (
                    <Typography color="text.secondary">هنوز ردیفی ثبت نشده است.</Typography>
                  ) : null}

                  {fields.map((field, index) => (
                    <Card key={field.id} variant="outlined">
                      <CardHeader
                        title={`ردیف ${index + 1}`}
                        action={
                          fields.length > 1 ? (
                            <IconButton
                              aria-label="remove pricing row"
                              onClick={() => remove(index)}
                            >
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width={20}
                                height={20}
                                viewBox="0 0 24 24"
                              >
                                <path
                                  fill="currentColor"
                                  d="m12 13.414l4.95 4.95l1.414-1.414L13.414 12l4.95-4.95l-1.414-1.414L12 10.586L7.05 5.636L5.636 7.05L10.586 12l-4.95 4.95l1.414 1.414z"
                                />
                              </svg>
                            </IconButton>
                          ) : null
                        }
                      />
                      <CardContent>
                        <Grid container spacing={2}>
                          <Grid size={{ xs: 12, md: 4 }}>
                            <Field.Autocomplete
                              name={`pricingRows.${index}.state`}
                              label="استان"
                              options={PROVINCE_NAMES}
                              fullWidth
                            />
                          </Grid>
                          <Grid size={{ xs: 12, md: 4 }}>
                            <Field.Autocomplete
                              name={`pricingRows.${index}.city`}
                              label="شهر"
                              options={cityOptionsByIndex[index] ?? []}
                              disabled={!pricingRowsWatch?.[index]?.state}
                              fullWidth
                            />
                          </Grid>
                          <Grid size={{ xs: 12, md: 4 }}>
                            <Field.Text
                              name={`pricingRows.${index}.label`}
                              label="عنوان نمایش"
                              placeholder="مثال: سفارشی ۲ روزه"
                              fullWidth
                            />
                          </Grid>
                          <Grid size={{ xs: 12, md: 6 }}>
                            <Field.Text
                              name={`pricingRows.${index}.basePrice`}
                              label="قیمت پایه (تومان)"
                              inputProps={{ inputMode: 'numeric', dir: 'ltr' }}
                              fullWidth
                            />
                          </Grid>
                          <Grid size={{ xs: 12, md: 3 }}>
                            <Field.Text
                              name={`pricingRows.${index}.baseWeightLimit`}
                              label="حد وزن پایه"
                              inputProps={{ inputMode: 'numeric', dir: 'ltr' }}
                              fullWidth
                            />
                          </Grid>
                          <Grid size={{ xs: 12, md: 3 }}>
                            <Field.Select
                              name={`pricingRows.${index}.baseWeightUnit`}
                              label="واحد وزن"
                            >
                              <MenuItem value="kg">کیلوگرم</MenuItem>
                              <MenuItem value="g">گرم</MenuItem>
                            </Field.Select>
                          </Grid>
                          <Grid size={{ xs: 12, md: 3 }}>
                            <Field.Text
                              name={`pricingRows.${index}.overageStepWeight`}
                              label="گام اضافه وزن"
                              inputProps={{ inputMode: 'numeric', dir: 'ltr' }}
                              fullWidth
                            />
                          </Grid>
                          <Grid size={{ xs: 12, md: 3 }}>
                            <Field.Select
                              name={`pricingRows.${index}.overageStepUnit`}
                              label="واحد گام"
                            >
                              <MenuItem value="kg">کیلوگرم</MenuItem>
                              <MenuItem value="g">گرم</MenuItem>
                            </Field.Select>
                          </Grid>
                          <Grid size={{ xs: 12, md: 6 }}>
                            <Field.Text
                              name={`pricingRows.${index}.overageStepPrice`}
                              label="قیمت هر گام اضافه (تومان)"
                              inputProps={{ inputMode: 'numeric', dir: 'ltr' }}
                              fullWidth
                            />
                          </Grid>
                          <Grid size={{ xs: 12, md: 6 }}>
                            <Field.Text
                              name={`pricingRows.${index}.maxWeight`}
                              label="حداکثر وزن (اختیاری)"
                              placeholder="اگر خالی باشد محدودیتی اعمال نمی‌شود"
                              inputProps={{ inputMode: 'numeric', dir: 'ltr' }}
                              fullWidth
                            />
                          </Grid>
                        </Grid>
                      </CardContent>
                    </Card>
                  ))}
                </Stack>
              </CardContent>
            </Card>

            <Stack direction="row" justifyContent="flex-end">
              <Button
                type="submit"
                variant="contained"
                disabled={isSubmitting}
                startIcon={isSubmitting ? <CircularProgress size={20} /> : null}
              >
                ذخیره
              </Button>
            </Stack>
          </Stack>
        </Form>
      </Stack>
    </Box>
  );
}
