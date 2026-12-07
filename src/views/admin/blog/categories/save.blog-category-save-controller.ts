'use client';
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
import {
  objectIdRegex,
  slugRegex,
  BlogCategoryOption,
  BlogCategorySeoDTO,
  BlogCategoryDTO,
  BlogCategorySaveProps,
  categoryFormSchema,
  CategoryFormValues,
  slugify,
  formatJson,
  parseJson,
  normalizeParentId,
  trimmed,
  buildDefaultValues,
} from './save';
import axios from 'axios';
import { apiErrorMessage } from '@/utils/api';

export function useBlogCategorySaveController({
  defaultValues = null,
  categories,
  excludedParentIds,
}: BlogCategorySaveProps) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);

  const methods = useForm<any>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: buildDefaultValues(defaultValues),
  });

  const {
    handleSubmit,
    watch,
    formState: { isSubmitting },
    setValue,
  } = methods;

  const nameValue = watch('name');
  const isEditing = useMemo(() => Boolean(defaultValues?.id), [defaultValues?.id]);

  const filteredParentOptions = useMemo(() => {
    if (!excludedParentIds.length) return categories;
    const blocked = new Set(excludedParentIds);
    return categories.filter((item) => !blocked.has(item.id));
  }, [categories, excludedParentIds]);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    let jsonLd: unknown;

    try {
      jsonLd = parseJson(values.jsonLd);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'ساختار JSON-LD معتبر نیست';
      setFormError(message);
      return;
    }

    const payload: Record<string, unknown> = {
      name: values.name.trim(),
      slug: values.slug.trim().toLowerCase(),
      parentId: normalizeParentId(values.parentId ?? null),
      isActive: values.isActive,
    };

    if (typeof values.position === 'number') {
      payload.position = values.position;
    }

    const seo: Record<string, unknown> = {};
    const title = trimmed(values.seoTitle);
    if (title !== undefined) {
      seo.title = title;
    }
    const description = trimmed(values.seoDescription);
    if (description !== undefined) {
      seo.description = description;
    }
    const canonical = trimmed(values.canonical);
    if (canonical !== undefined) {
      seo.canonical = canonical;
    }
    if (typeof values.noindex === 'boolean') {
      seo.noindex = values.noindex;
    }
    const ogImageId = trimmed(values.ogImageId);
    if (ogImageId) {
      seo.ogImageId = ogImageId;
    }
    if (jsonLd !== undefined) {
      seo.jsonLd = jsonLd;
    }

    if (Object.keys(seo).length > 0) {
      payload.seo = seo;
    }

    const url = isEditing ? `/api/blog/categories/${defaultValues?.id}` : '/api/blog/categories';
    const method = isEditing ? 'PATCH' : 'POST';

    try {
      try {
        await axios.request({ url, method, withCredentials: true, data: payload });
      } catch (err) {
        if (axios.isAxiosError(err) && err.response?.status === 409) {
          setFormError('این اسلاگ قبلاً استفاده شده است.');
          return;
        }
        throw new Error(apiErrorMessage(err, 'ذخیره دسته با خطا مواجه شد.'));
      }

      toast.success('دسته وبلاگ با موفقیت ذخیره شد.');
      router.push('/admin/blog/categories');
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'ذخیره دسته با خطا مواجه شد.';
      setFormError(message);
    }
  });

  return {
    defaultValues,
    categories,
    excludedParentIds,
    router,
    formError,
    setFormError,
    methods,
    handleSubmit,
    watch,
    isSubmitting,
    setValue,
    nameValue,
    isEditing,
    filteredParentOptions,
    onSubmit,
  };
}
