'use client';
import { useCategorySaveController } from './save.category-save-controller';
import { renderCategorySave } from './save.category-save-view';

import { useEffect, useMemo, useState } from 'react';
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
  Stack,
  Typography,
  MenuItem,
  Container,
} from '@mui/material';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { toast } from 'sonner';
import { useRouter, useSearchParams } from 'next/navigation';

import type { CategorySchema } from '@/business/model-access/catalog/Category';
import { slugSchema } from '@/catalog/validation/sharedSchemas';
import { Form, Field } from '@/components/hook-form';

export const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export type CategoryDTO = Pick<
  CategorySchema,
  'name' | 'slug' | 'position' | 'isActive' | 'seoTitle' | 'seoDescription'
> & {
  id?: string;
  parentId?: string | null;
  imageId?: string | null;
  mediaId?: string | null;
  productTypeId?: string | null;
};

export type CategoryOption = {
  id: string;
  name: string;
  path: string;
  depth: number;
};

export type ProductTypeOption = {
  id: string;
  name: string;
};

export type CategoryFormValues = {
  name: string;
  slug: string;
  parentId: string | '' | null;
  position?: number;
  isActive: boolean;
  seoTitle: string;
  seoDescription: string;
  imageId?: string | null;
  mediaId: string | '' | null;
  productTypeId: string | '' | null;
};

export interface CategorySaveProps {
  defaultValues?: CategoryDTO | null;
  categories: CategoryOption[];
  excludedParentIds?: string[];
  productTypes: ProductTypeOption[];
}

export const categoryFormSchema = z
  .object({
    name: z.string().trim().min(1, 'نام دسته‌بندی الزامی است').max(200, 'حداکثر ۲۰۰ کاراکتر'),
    slug: slugSchema,
    parentId: z
      .string()
      .min(1)
      .regex(objectIdRegex, 'شناسه نامعتبر است')
      .or(z.literal(''))
      .or(z.null())
      .optional()
      .default(''),
    position: z
      .number({ error: 'مقدار نامعتبر است' })
      .int('باید عدد صحیح باشد')
      .nonnegative('نمی‌تواند منفی باشد')
      .optional(),
    isActive: z.boolean().default(true),
    seoTitle: z.string().trim().max(200, 'حداکثر ۲۰۰ کاراکتر').optional().default(''),
    seoDescription: z.string().trim().max(500, 'حداکثر ۵۰۰ کاراکتر').optional().default(''),
    imageId: z
      .string()
      .trim()
      .regex(objectIdRegex, 'شناسه تصویر نامعتبر است')
      .optional()
      .or(z.literal(''))
      .or(z.null())
      .optional(),
    mediaId: z
      .string()
      .trim()
      .regex(objectIdRegex, 'شناسه رسانه نامعتبر است')
      .optional()
      .or(z.literal(''))
      .or(z.null())
      .optional()
      .default(''),
    productTypeId: z
      .string()
      .trim()
      .min(1, 'شناسه نامعتبر است')
      .regex(objectIdRegex, 'شناسه نامعتبر است')
      .or(z.literal(''))
      .or(z.null())
      .optional()
      .default(''),
  })
  .superRefine((values, ctx) => {
    const isRoot = !values.parentId || `${values.parentId}`.trim().length === 0;
    const hasProductType = !!(values.productTypeId && `${values.productTypeId}`.trim().length > 0);
    if (isRoot && !hasProductType) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['productTypeId'],
        message: 'انتخاب نوع محصول برای دسته‌بندی ریشه الزامی است',
      });
    }
  });

export function buildDefaultValues(category?: Partial<CategoryDTO> | null): CategoryFormValues {
  return {
    name: category?.name ?? '',
    slug: category?.slug ?? '',
    parentId: category?.parentId ?? '',
    position: category?.position ?? undefined,
    isActive: category?.isActive ?? true,
    seoTitle: category?.seoTitle ?? '',
    seoDescription: category?.seoDescription ?? '',
    imageId: category?.imageId ?? null,
    mediaId: category?.mediaId ?? '',
    productTypeId: category?.productTypeId ?? '',
  };
}

export function normalizeParentId(value: string | '' | null | undefined): string | null {
  if (!value || value.toString().trim().length === 0) return null;
  return value;
}

export function normalizeProductTypeId(
  value: string | '' | null | undefined,
): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = value.toString().trim();
  if (!trimmed) {
    return null;
  }
  return trimmed;
}

export function trimmed(value?: string | null): string | undefined {
  if (value == null) return undefined;
  const next = value.trim();
  return next.length > 0 ? next : undefined;
}

export default function CategorySave({
  defaultValues = null,
  categories,
  excludedParentIds = [],
  productTypes,
}: CategorySaveProps) {
  const model = useCategorySaveController({
    defaultValues,
    categories,
    excludedParentIds,
    productTypes,
  });
  return renderCategorySave(model);
}
