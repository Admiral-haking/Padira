'use client';
import { usePagesSaveViewController } from './save.pages-save-view-controller';
import { renderPagesSaveView } from './save.pages-save-view-view';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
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
  Divider,
  IconButton,
  MenuItem,
  Stack,
  Typography,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { Form, Field } from '@/components/hook-form';

export type PageStatus = 'draft' | 'published' | 'archived';

export const STATUS_OPTIONS: Array<{ value: PageStatus; label: string; description: string }> = [
  { value: 'draft', label: 'پیش‌نویس', description: 'برای ادامه ویرایش در آینده نگهداری می‌شود.' },
  { value: 'published', label: 'منتشر شده', description: 'صفحه در وب‌سایت قابل مشاهده خواهد بود.' },
  {
    value: 'archived',
    label: 'آرشیوشده',
    description: 'برای استناد داخلی نگهداری می‌شود و منتشر نمی‌شود.',
  },
];

export const objectIdRegex = /^[0-9a-fA-F]{24}$/;
export const slugRegex = /^[a-z0-9]+(?:[a-z0-9\-/]*[a-z0-9])?$/;

export const pageFormSchema = z.object({
  title: z.string().trim().min(1, 'عنوان صفحه الزامی است'),
  slug: z
    .string()
    .trim()
    .min(1, 'اسلاگ صفحه را وارد کنید')
    .regex(slugRegex, 'اسلاگ باید با حروف کوچک، اعداد و خط‌تیره ایجاد شود'),
  status: z.enum(['draft', 'published', 'archived']),
  content: z.string().min(1, 'لطفاً محتوای صفحه را وارد کنید'),
  publishedAt: z
    .string()
    .optional()
    .refine(
      (value) => !value || !Number.isNaN(new Date(value).valueOf()),
      'تاریخ انتشار معتبر نیست',
    ),
  seoTitle: z.string().trim().max(120, 'حداکثر ۱۲۰ کاراکتر').optional(),
  seoDescription: z.string().trim().max(320, 'حداکثر ۳۲۰ کاراکتر').optional(),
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

export type PageFormValues = z.infer<typeof pageFormSchema>;

export type PageSeoDTO = {
  title?: string | null;
  description?: string | null;
  canonical?: string | null;
  noindex?: boolean | null;
  ogImageId?: string | null;
  jsonLd?: unknown;
};

export type PageDTO = {
  id?: string;
  title: string;
  slug: string;
  status: PageStatus;
  content: string;
  publishedAt?: string | null;
  seo?: PageSeoDTO | null;
};

export interface PagesSaveProps {
  pageId?: string | null;
}

export function formatDateTimeInput(value?: string | null): string {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.valueOf())) return '';
  const offset = parsed.getTimezoneOffset() * 60000;
  return new Date(parsed.valueOf() - offset).toISOString().slice(0, 16);
}

export function parseDateInput(value?: string | null): string | undefined {
  if (!value) return undefined;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.valueOf())) return undefined;
  return parsed.toISOString();
}

export function formatJson(value: unknown): string {
  if (!value) return '';
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return '';
  }
}

export function parseJson(value: string | undefined): unknown | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  try {
    return JSON.parse(trimmed);
  } catch (error) {
    throw new Error('ساختار JSON-LD معتبر نیست');
  }
}

export function slugify(value: string): string {
  const base = value
    .trim()
    .toLowerCase()
    .replace(/[^\w\s/-]+/g, '')
    .replace(/[_\s]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (base.length > 0) return base;
  return `page-${Date.now().toString(36)}`;
}

export function buildDefaultValues(dto?: PageDTO | null): PageFormValues {
  return {
    title: dto?.title ?? '',
    slug: dto?.slug ?? '',
    status: dto?.status ?? 'draft',
    content: dto?.content ?? '<p></p>',
    publishedAt: formatDateTimeInput(dto?.publishedAt ?? undefined),
    seoTitle: dto?.seo?.title ?? '',
    seoDescription: dto?.seo?.description ?? '',
    canonical: dto?.seo?.canonical ?? '',
    noindex: dto?.seo?.noindex ?? false,
    ogImageId: dto?.seo?.ogImageId ?? '',
    jsonLd: formatJson(dto?.seo?.jsonLd),
  };
}

export default function PagesSaveView({ pageId }: PagesSaveProps) {
  const model = usePagesSaveViewController({ pageId });
  return renderPagesSaveView(model);
}
