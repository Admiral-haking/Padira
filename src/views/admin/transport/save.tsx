'use client';
import { useTransportSaveViewController } from './save.transport-save-view-controller';
import { renderTransportSaveView } from './save.transport-save-view-view';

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

export const pricingRowSchema = z.object({
  destRegion: z.string().optional(),
  state: z.string().optional(),
  city: z.string().optional(),
  basePrice: z.string().trim().min(1, 'قیمت پایه را وارد کنید'),
  baseWeightLimit: z.string().trim().min(1, 'حد وزن پایه را وارد کنید'),
  baseWeightUnit: z.enum(['g', 'kg']),
  overageStepWeight: z.string().trim().min(1, 'گام اضافه وزن را وارد کنید'),
  overageStepUnit: z.enum(['g', 'kg']),
  overageStepPrice: z.string().trim().min(1, 'قیمت هر گام اضافه را وارد کنید'),
  maxWeight: z.string().trim().optional(),
  label: z.string().optional(),
});

export const transportFormSchema = z
  .object({
    name: z.string().trim().min(1, 'نام روش الزامی است'),
    isActive: z.boolean().optional(),
    pricingRows: z.array(pricingRowSchema).min(1, 'حداقل یک ردیف قیمت لازم است'),
  })
  .superRefine((data, ctx) => {
    data.pricingRows.forEach((row, index) => {
      const basePrice = Number(row.basePrice);
      if (Number.isNaN(basePrice) || basePrice < 0) {
        ctx.addIssue({
          path: ['pricingRows', index, 'basePrice'],
          code: z.ZodIssueCode.custom,
          message: 'قیمت پایه معتبر نیست',
        });
      }
      const baseLimit = Number(row.baseWeightLimit);
      if (Number.isNaN(baseLimit) || baseLimit <= 0) {
        ctx.addIssue({
          path: ['pricingRows', index, 'baseWeightLimit'],
          code: z.ZodIssueCode.custom,
          message: 'وزن پایه باید بزرگ‌تر از صفر باشد',
        });
      }
      const stepWeight = Number(row.overageStepWeight);
      if (Number.isNaN(stepWeight) || stepWeight <= 0) {
        ctx.addIssue({
          path: ['pricingRows', index, 'overageStepWeight'],
          code: z.ZodIssueCode.custom,
          message: 'گام اضافه وزن باید بزرگ‌تر از صفر باشد',
        });
      }
      const stepPrice = Number(row.overageStepPrice);
      if (Number.isNaN(stepPrice) || stepPrice < 0) {
        ctx.addIssue({
          path: ['pricingRows', index, 'overageStepPrice'],
          code: z.ZodIssueCode.custom,
          message: 'قیمت گام اضافه معتبر نیست',
        });
      }
      if (row.maxWeight) {
        const maxWeight = Number(row.maxWeight);
        if (Number.isNaN(maxWeight) || maxWeight <= 0) {
          ctx.addIssue({
            path: ['pricingRows', index, 'maxWeight'],
            code: z.ZodIssueCode.custom,
            message: 'حداکثر وزن باید مثبت باشد',
          });
        }
      }
    });
  });

export type TransportFormValues = z.infer<typeof transportFormSchema>;

export type TransportDTO = {
  id?: string;
  name: string;
  isActive?: boolean;
  pricingRows: Array<{
    destRegion?: string;
    basePrice: number;
    baseWeightLimit: number;
    baseWeightUnit: 'g' | 'kg';
    overageStepWeight: number;
    overageStepUnit: 'g' | 'kg';
    overageStepPrice: number;
    maxWeight?: number;
    label?: string;
  }>;
};

export interface TransportSaveProps {
  defaultValues?: TransportDTO | null;
}

export function buildDefaultValues(dto?: TransportDTO | null): TransportFormValues {
  return {
    name: dto?.name ?? '',
    isActive: dto?.isActive ?? true,
    pricingRows: (dto?.pricingRows ?? []).map((row) => {
      const { province, city } = deriveProvinceCityFromRegion(row.destRegion);
      return {
        destRegion: row.destRegion ?? '',
        state: province,
        city,
        basePrice: String(row.basePrice),
        baseWeightLimit: String(row.baseWeightLimit),
        baseWeightUnit: row.baseWeightUnit,
        overageStepWeight: String(row.overageStepWeight),
        overageStepUnit: row.overageStepUnit,
        overageStepPrice: String(row.overageStepPrice),
        maxWeight: row.maxWeight != null ? String(row.maxWeight) : '',
        label: row.label ?? '',
      };
    }),
  };
}

export function createEmptyPricingRow(): TransportFormValues['pricingRows'][number] {
  return {
    destRegion: '',
    state: '',
    city: '',
    basePrice: '',
    baseWeightLimit: '',
    baseWeightUnit: 'kg',
    overageStepWeight: '',
    overageStepUnit: 'kg',
    overageStepPrice: '',
    maxWeight: '',
    label: '',
  };
}

export default function TransportSaveView({ defaultValues = null }: TransportSaveProps) {
  const model = useTransportSaveViewController({ defaultValues });
  return renderTransportSaveView(model);
}
