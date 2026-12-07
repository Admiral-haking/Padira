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
  Divider,
  Grid,
  IconButton,
  MenuItem,
  Stack,
  Typography,
} from '@mui/material';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Form, Field } from '@/components/hook-form';
import type {
  BlogCategoryOption,
  BlogPostDTO,
  BlogPostSaveProps,
  BlogPostSeoDTO,
  BlogPostStatus,
} from './blog-post-types';
import { postFormSchema, type PostFormValues } from './blog-post-schema';
import {
  STATUS_OPTIONS,
  slugify,
  parseDateInput,
  parseJson,
  trimmed,
  buildDefaultValues,
} from './blog-post-helpers';
import axios from 'axios';
import { apiErrorMessage } from '@/utils/api';

export function useBlogPostSaveController({ defaultValues = null, categories }: BlogPostSaveProps) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);

  const methods = useForm<any>({
    resolver: zodResolver(postFormSchema),
    defaultValues: buildDefaultValues(defaultValues),
  });

  const {
    handleSubmit,
    watch,
    setValue,
    formState: { isSubmitting },
  } = methods;

  const titleValue = watch('title');
  const statusValue = watch('status');

  const isEditing = useMemo(() => Boolean(defaultValues?.id), [defaultValues?.id]);

  const categoryOptions = useMemo(
    () =>
      categories.map((category) => ({
        value: category.id,
        label: `${'—'.repeat(category.depth)} ${category.name}`,
      })),
    [categories],
  );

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
      title: values.title.trim(),
      slug: values.slug.trim().toLowerCase(),
      status: values.status,
      content: values.content,
    };

    const excerpt = trimmed(values.excerpt);
    if (excerpt !== undefined) {
      payload.excerpt = excerpt;
    }

    const categoriesPayload = Array.isArray(values.categories)
      ? values.categories.filter(Boolean)
      : [];
    if (categoriesPayload.length > 0) {
      payload.categories = categoriesPayload;
    } else if (isEditing) {
      payload.categories = [];
    }

    const tagsArray =
      typeof values.tags === 'string'
        ? values.tags
            .split(',')
            .map((tag: string) => tag.trim())
            .filter((tag: string) => tag.length > 0)
        : [];
    if (tagsArray.length > 0) {
      payload.tags = tagsArray;
    } else if (isEditing) {
      payload.tags = [];
    }

    const coverImageId = trimmed(values.coverImageId);
    if (coverImageId) {
      payload.coverImageId = coverImageId;
    } else if (isEditing) {
      payload.coverImageId = null;
    }

    const authorId = trimmed(values.authorId);
    if (authorId) {
      payload.authorId = authorId;
    } else if (isEditing) {
      payload.authorId = null;
    }

    const publishedAt = parseDateInput(values.publishedAt);
    if (publishedAt) {
      payload.publishedAt = publishedAt;
    }

    const seo: Record<string, unknown> = {};
    const seoTitle = trimmed(values.seoTitle);
    if (seoTitle !== undefined) {
      seo.title = seoTitle;
    }
    const seoDescription = trimmed(values.seoDescription);
    if (seoDescription !== undefined) {
      seo.description = seoDescription;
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
    } else if (isEditing) {
      seo.ogImageId = null;
    }
    if (jsonLd !== undefined) {
      seo.jsonLd = jsonLd;
    }
    if (Object.keys(seo).length > 0) {
      payload.seo = seo;
    }

    if (publishedAt === undefined && values.status === 'published' && !isEditing) {
      payload.publishedAt = new Date().toISOString();
    }

    const url = isEditing ? `/api/blog/posts/${defaultValues?.id}` : '/api/blog/posts';
    const method = isEditing ? 'PATCH' : 'POST';

    try {
      try {
        await axios.request({ url, method, withCredentials: true, data: payload });
      } catch (err) {
        if (axios.isAxiosError(err) && err.response?.status === 409) {
          setFormError('این اسلاگ قبلاً استفاده شده است.');
          return;
        }
        throw new Error(apiErrorMessage(err, 'ذخیره نوشته با خطا مواجه شد.'));
      }

      toast.success(isEditing ? 'نوشته با موفقیت به‌روزرسانی شد.' : 'نوشته جدید ایجاد شد.');
      router.push('/admin/blog/posts');
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'ذخیره نوشته با خطا مواجه شد.';
      setFormError(message);
    }
  });

  return {
    defaultValues,
    categories,
    router,
    formError,
    setFormError,
    methods,
    handleSubmit,
    watch,
    setValue,
    isSubmitting,
    titleValue,
    statusValue,
    isEditing,
    categoryOptions,
    onSubmit,
  };
}
