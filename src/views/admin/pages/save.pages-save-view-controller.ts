'use client';

import { axiosRequest } from '@/utils/axios-request';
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
import {
  PageStatus,
  STATUS_OPTIONS,
  objectIdRegex,
  slugRegex,
  pageFormSchema,
  PageFormValues,
  PageSeoDTO,
  PageDTO,
  PagesSaveProps,
  formatDateTimeInput,
  parseDateInput,
  formatJson,
  parseJson,
  slugify,
  buildDefaultValues,
} from './save';

export function usePagesSaveViewController({ pageId }: PagesSaveProps) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [loadingInitial, setLoadingInitial] = useState<boolean>(Boolean(pageId));
  const [loadError, setLoadError] = useState<string | null>(null);

  const methods = useForm<any>({
    resolver: zodResolver(pageFormSchema),
    defaultValues: buildDefaultValues(),
  });

  const {
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { isSubmitting },
  } = methods;

  const isEditing = useMemo(() => Boolean(pageId), [pageId]);

  useEffect(() => {
    let active = true;

    async function loadPage(id: string) {
      setLoadingInitial(true);
      setLoadError(null);
      setFormError(null);
      try {
        const response = await axiosRequest(`/api/pages/${id}`, {
          method: 'GET',
          credentials: 'include',
          cache: 'no-store',
        });
        if (!response.ok) {
          const message = (await response.text().catch(() => '')) || response.statusText;
          throw new Error(message || 'دریافت اطلاعات صفحه با خطا مواجه شد');
        }
        const json = await response.json();
        const data = json?.data;
        const seo = data?.seo
          ? {
              title: data.seo.title ?? '',
              description: data.seo.description ?? '',
              canonical: data.seo.canonical ?? '',
              noindex: data.seo.noindex ?? false,
              ogImageId: data.seo.ogImageId ? String(data.seo.ogImageId) : '',
              jsonLd: data.seo.jsonLd ?? null,
            }
          : null;

        const mapped: PageDTO = {
          id: data?._id ?? data?.id ?? id,
          title: data?.title ?? '',
          slug: data?.slug ?? '',
          content: data?.content ?? '<p></p>',
          status: (data?.status ?? 'draft') as PageStatus,
          publishedAt: data?.publishedAt ?? null,
          seo,
        };
        if (!active) return;
        reset(buildDefaultValues(mapped), { keepDefaultValues: false });
      } catch (error) {
        if (!active) return;
        const message =
          error instanceof Error ? error.message : 'دریافت اطلاعات صفحه با خطا مواجه شد';
        setLoadError(message);
        reset(buildDefaultValues(), { keepDefaultValues: false });
      } finally {
        if (active) {
          setLoadingInitial(false);
        }
      }
    }

    if (pageId) {
      loadPage(pageId);
    } else {
      setLoadError(null);
      setFormError(null);
      reset(buildDefaultValues(), { keepDefaultValues: false });
      setLoadingInitial(false);
    }

    return () => {
      active = false;
    };
  }, [pageId, reset]);

  const titleValue = watch('title');

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    let jsonLd: unknown | undefined;
    try {
      jsonLd = parseJson(values.jsonLd);
    } catch (error) {
      setFormError((error as Error).message);
      return;
    }

    const payload: Record<string, unknown> = {
      title: values.title.trim(),
      slug: values.slug.trim(),
      status: values.status,
      content: values.content,
    };

    const publishedAt = parseDateInput(values.publishedAt);
    if (publishedAt) {
      payload.publishedAt = publishedAt;
    }

    const seoPayload: Record<string, unknown> = {
      title: values.seoTitle?.trim() || undefined,
      description: values.seoDescription?.trim() || undefined,
      canonical: values.canonical?.trim() || undefined,
      noindex: values.noindex ?? undefined,
      ogImageId: values.ogImageId?.trim() || undefined,
      jsonLd,
    };

    Object.keys(seoPayload).forEach((key) => {
      if (seoPayload[key] === undefined || seoPayload[key] === '') {
        delete seoPayload[key];
      }
    });

    if (Object.keys(seoPayload).length > 0) {
      payload.seo = seoPayload;
    }

    const url = isEditing && pageId ? `/api/pages/${pageId}` : '/api/pages';
    const method = isEditing ? 'PATCH' : 'POST';

    try {
      const response = await axiosRequest(url, {
        method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const text = (await response.text().catch(() => '')) || response.statusText;
        if (response.status === 409) {
          throw new Error('این اسلاگ قبلاً استفاده شده است. لطفاً اسلاگ دیگری انتخاب کنید.');
        }
        throw new Error(text || 'ذخیره صفحه با خطا مواجه شد');
      }

      toast.success(isEditing ? 'صفحه با موفقیت به‌روزرسانی شد.' : 'صفحه جدید ثبت شد.');
      router.push('/admin/pages');
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'ذخیره صفحه با خطا مواجه شد';
      setFormError(message);
      toast.error(message);
    }
  });

  return {
    pageId,
    router,
    formError,
    setFormError,
    loadingInitial,
    setLoadingInitial,
    loadError,
    setLoadError,
    methods,
    handleSubmit,
    reset,
    setValue,
    watch,
    isSubmitting,
    isEditing,
    titleValue,
    onSubmit,
  };
}
