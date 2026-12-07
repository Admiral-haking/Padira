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
import { apiFetch } from '@/utils/api';

export function useTransportSaveViewController({ defaultValues = null }: TransportSaveProps) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);

  const isEditing = useMemo(() => Boolean(defaultValues?.id), [defaultValues?.id]);

  const methods = useForm<TransportFormValues>({
    resolver: zodResolver(transportFormSchema),
    defaultValues: buildDefaultValues(defaultValues ?? undefined),
  });

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { isSubmitting },
  } = methods;

  const { fields, append, remove } = useFieldArray({ control, name: 'pricingRows' });

  const pricingRowsWatch = useWatch({
    control,
    name: 'pricingRows',
  }) as TransportFormValues['pricingRows'];

  const cityOptionsByIndex = useMemo(
    () => (pricingRowsWatch ?? []).map((row) => getCitiesByProvinceName(row?.state)),
    [pricingRowsWatch],
  );

  useEffect(() => {
    (pricingRowsWatch ?? []).forEach((row, index) => {
      if (!row) {
        return;
      }
      const stateName = row.state ?? '';
      const cityName = row.city ?? '';

      if (!stateName && cityName) {
        setValue(`pricingRows.${index}.city`, '', { shouldValidate: true });
        return;
      }

      if (stateName && cityName && !isCityInProvince(cityName, stateName)) {
        setValue(`pricingRows.${index}.city`, '', { shouldValidate: true });
      }
    });
  }, [pricingRowsWatch, setValue]);

  useEffect(() => {
    reset(buildDefaultValues(defaultValues ?? undefined));
    setFormError(null);
  }, [defaultValues, reset]);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    const payload = {
      name: values.name.trim(),
      isActive: values.isActive ?? true,
      pricingRows: values.pricingRows.map((row) => {
        const normalizedState = row.state?.trim() ?? '';
        const normalizedCity = row.city?.trim() ?? '';
        const fallbackRegion = row.destRegion?.trim() ?? '';
        const destRegion = (normalizedCity || normalizedState || fallbackRegion).trim();

        return {
          destRegion: destRegion || undefined,
          basePrice: Number(row.basePrice.trim()),
          baseWeightLimit: Number(row.baseWeightLimit.trim()),
          baseWeightUnit: row.baseWeightUnit,
          overageStepWeight: Number(row.overageStepWeight.trim()),
          overageStepUnit: row.overageStepUnit,
          overageStepPrice: Number(row.overageStepPrice.trim()),
          maxWeight: row.maxWeight ? Number(row.maxWeight.trim()) : undefined,
          label: row.label?.trim() || undefined,
        };
      }),
    };

    const url = isEditing ? `/api/transport/${defaultValues?.id}` : '/api/transport';
    const method = isEditing ? 'PATCH' : 'POST';

    try {
      await apiFetch(url, { method, data: payload }, 'ذخیره تنظیمات حمل و نقل با خطا مواجه شد');

      toast.success(isEditing ? 'روش حمل و نقل به‌روزرسانی شد.' : 'روش حمل و نقل جدید ایجاد شد.');
      router.push('/admin/transport');
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'ذخیره تنظیمات با خطا مواجه شد';
      setFormError(message);
      toast.error(message);
    }
  });

  return {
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
  };
}
