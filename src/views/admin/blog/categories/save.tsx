'use client';
import { useBlogCategorySaveController } from './save.blog-category-save-controller';
import { renderBlogCategorySave } from './save.blog-category-save-view';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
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
  Typography,
} from '@mui/material';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';

import { Form, Field } from '@/components/hook-form';

export const objectIdRegex = /^[0-9a-fA-F]{24}$/;
export const slugRegex = /^[a-z0-9]+(?:[a-z0-9-\/]*[a-z0-9])?$/;

export interface BlogCategoryOption {
  id: string;
  name: string;
  path: string;
  depth: number;
}

export interface BlogCategorySeoDTO {
  title?: string | null;
  description?: string | null;
  canonical?: string | null;
  noindex?: boolean | null;
  ogImageId?: string | null;
  jsonLd?: unknown;
}

export interface BlogCategoryDTO {
  id?: string;
  name: string;
  slug: string;
  parentId?: string | null;
  position?: number | null;
  isActive: boolean;
  seo?: BlogCategorySeoDTO | null;
}

export interface BlogCategorySaveProps {
  defaultValues?: BlogCategoryDTO | null;
  categories: BlogCategoryOption[];
  excludedParentIds: string[];
}

export const categoryFormSchema = z.object({
  name: z.string().trim().min(1, 'نام دسته الزامی است').max(200, 'حداکثر ۲۰۰ کاراکتر'),
  slug: z
    .string()
    .trim()
    .min(1, 'اسلاگ دسته را وارد کنید')
    .regex(slugRegex, 'اسلاگ باید با حروف کوچک انگلیسی، اعداد و خط‌تیره ساخته شود'),
  parentId: z
    .string()
    .trim()
    .regex(objectIdRegex, 'شناسه نامعتبر است')
    .optional()
    .or(z.literal(''))
    .or(z.null()),
  position: z
    .number({ error: 'مقدار نامعتبر است' })
    .int('باید عدد صحیح باشد')
    .nonnegative('نمی‌تواند منفی باشد')
    .optional(),
  isActive: z.boolean().default(true),
  seoTitle: z.string().trim().max(160, 'حداکثر ۱۶۰ کاراکتر').optional().default(''),
  seoDescription: z.string().trim().max(320, 'حداکثر ۳۲۰ کاراکتر').optional().default(''),
  canonical: z.string().trim().url('آدرس canonical معتبر نیست').optional().or(z.literal('')),
  noindex: z.boolean().default(false),
  ogImageId: z
    .string()
    .trim()
    .regex(objectIdRegex, 'شناسه تصویر باید ۲۴ کاراکتر هگز باشد')
    .optional()
    .or(z.literal(''))
    .or(z.null()),
  jsonLd: z.string().optional(),
});

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;

export function slugify(value: string): string {
  const base = value
    .trim()
    .toLowerCase()
    .replace(/[^\w\s/-]+/g, '')
    .replace(/[_\s]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base.length > 0 ? base : `category-${Date.now().toString(36)}`;
}

export function formatJson(value: unknown): string {
  if (!value) return '';
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return '';
  }
}

export function parseJson(value?: string): unknown | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  try {
    return JSON.parse(trimmed);
  } catch {
    throw new Error('ساختار JSON-LD معتبر نیست');
  }
}

export function normalizeParentId(value: string | null | undefined): string | null {
  if (!value || value.trim().length === 0) return null;
  return value.trim();
}

export function trimmed(value?: string | null): string | undefined {
  if (value == null) return undefined;
  const next = value.trim();
  return next.length > 0 ? next : undefined;
}

export function buildDefaultValues(dto?: BlogCategoryDTO | null): CategoryFormValues {
  return {
    name: dto?.name ?? '',
    slug: dto?.slug ?? '',
    parentId: dto?.parentId ?? '',
    position: dto?.position ?? undefined,
    isActive: dto?.isActive ?? true,
    seoTitle: dto?.seo?.title ?? '',
    seoDescription: dto?.seo?.description ?? '',
    canonical: dto?.seo?.canonical ?? '',
    noindex: dto?.seo?.noindex ?? false,
    ogImageId: dto?.seo?.ogImageId ?? '',
    jsonLd: formatJson(dto?.seo?.jsonLd),
  };
}

export default function BlogCategorySave({
  defaultValues = null,
  categories,
  excludedParentIds,
}: BlogCategorySaveProps) {
  const model = useBlogCategorySaveController({ defaultValues, categories, excludedParentIds });
  return renderBlogCategorySave(model);
}
