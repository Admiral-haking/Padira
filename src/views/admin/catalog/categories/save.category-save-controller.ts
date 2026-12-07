'use client';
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
import {
  objectIdRegex,
  CategoryDTO,
  CategoryOption,
  ProductTypeOption,
  CategoryFormValues,
  CategorySaveProps,
  categoryFormSchema,
  buildDefaultValues,
  normalizeParentId,
  normalizeProductTypeId,
  trimmed,
} from './save';
import { apiFetch } from '@/utils/api';

export function useCategorySaveController({
  defaultValues = null,
  categories,
  excludedParentIds = [],
  productTypes,
}: CategorySaveProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);

  const parentId = searchParams?.get('parentId');

  const filteredParentOptions = useMemo(() => {
    if (!excludedParentIds.length) return categories;
    const excluded = new Set(excludedParentIds);
    return categories.filter((category) => !excluded.has(category.id));
  }, [categories, excludedParentIds]);

  const methods = useForm<any>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: buildDefaultValues(defaultValues ?? { parentId }),
  });

  const {
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = methods;

  useEffect(() => {
    reset(buildDefaultValues(defaultValues ?? undefined));
    setFormError(null);
  }, [defaultValues, reset]);

  const isEditing = Boolean(defaultValues?.id);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    const parentId = normalizeParentId(values.parentId);
    const payload: Record<string, unknown> = {
      name: values.name.trim(),
      slug: values.slug.trim(),
      parentId,
      isActive: values.isActive,
    };

    if (values.position != null) {
      payload.position = values.position;
    }

    const seoTitle = trimmed(values.seoTitle);
    if (seoTitle !== undefined) {
      payload.seoTitle = seoTitle;
    }

    const seoDescription = trimmed(values.seoDescription);
    if (seoDescription !== undefined) {
      payload.seoDescription = seoDescription;
    }

    if (typeof values.imageId === 'string') {
      const imageId = trimmed(values.imageId);
      if (imageId) {
        payload.imageId = imageId;
      }
    }

    if (values.mediaId === null) {
      payload.mediaId = null;
    } else if (typeof values.mediaId === 'string') {
      const mediaId = trimmed(values.mediaId);
      if (mediaId) {
        payload.mediaId = mediaId;
      } else if (values.mediaId === '') {
        payload.mediaId = null;
      }
    }

    const productTypeId = normalizeProductTypeId(values.productTypeId);
    if (productTypeId !== undefined) {
      payload.productTypeId = productTypeId;
    }

    const url = isEditing
      ? `/api/catalog/categories/${defaultValues?.id}`
      : '/api/catalog/categories';
    const method = isEditing ? 'PATCH' : 'POST';

    try {
      await apiFetch(url, { method, data: payload }, 'ذخیره دسته‌بندی با خطا مواجه شد');

      toast.success('دسته‌بندی با موفقیت ذخیره شد');
      router.push('/admin/catalog/categories');
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'ذخیره دسته‌بندی با خطا مواجه شد';
      setFormError(message);
    }
  });

  useEffect(() => {
    methods.setValue('parentId', parentId);
  }, [parentId]);

  return {
    defaultValues,
    categories,
    excludedParentIds,
    productTypes,
    searchParams,
    router,
    formError,
    setFormError,
    parentId,
    filteredParentOptions,
    methods,
    handleSubmit,
    reset,
    isSubmitting,
    isEditing,
    onSubmit,
  };
}
