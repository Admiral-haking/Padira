'use client';

import { useEffect, useMemo, useState } from 'react';
import { useForm, type Control } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { LoaderCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Form as FormProvider,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { RHFUploadImage } from '@/components/hook-form/rhf-upload-image';
import { apiFetch } from '@/utils/api';

const metaOverrideSchema = z.object({
  slug: z.string().trim().min(1, 'مسیر الزامی است').regex(/^\//, 'مسیر باید با / شروع شود'),
  title: z.string().optional(),
  description: z.string().optional(),
  canonical: z.string().url('آدرس canonical معتبر نیست').optional().or(z.literal('')),
  noindex: z.boolean().optional(),
  ogImageId: z
    .string()
    .trim()
    .regex(/^[0-9a-fA-F]{24}$/, 'شناسه تصویر باید شناسه معتبر باشد')
    .optional()
    .or(z.literal(''))
    .or(z.null()),
  jsonLd: z.string().optional(),
});

type MetaOverrideFormValues = z.infer<typeof metaOverrideSchema>;

type MetaOverrideDTO = {
  id?: string;
  slug: string;
  seo?: {
    title?: string;
    description?: string;
    canonical?: string;
    noindex?: boolean;
    ogImageId?: string;
    jsonLd?: unknown;
  };
};

interface MetaOverrideSaveProps {
  defaultValues?: MetaOverrideDTO | null;
}

type MetaTextFieldName = 'slug' | 'title' | 'description' | 'canonical' | 'jsonLd';

function MetaTextField({
  control,
  name,
  label,
  description,
  multiline = false,
  rows = 3,
  type = 'text',
}: {
  control: Control<MetaOverrideFormValues>;
  name: MetaTextFieldName;
  label: string;
  description?: string;
  multiline?: boolean;
  rows?: number;
  type?: string;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field, fieldState: { error } }) => (
        <FormItem>
          <FormLabel htmlFor={`meta-${name}`}>{label}</FormLabel>
          <FormControl>
            {multiline ? (
              <Textarea
                {...field}
                id={`meta-${name}`}
                value={String(field.value ?? '')}
                rows={rows}
                aria-invalid={Boolean(error)}
                aria-describedby={[
                  description ? `meta-${name}-description` : '',
                  error ? `meta-${name}-error` : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              />
            ) : (
              <Input
                {...field}
                id={`meta-${name}`}
                value={String(field.value ?? '')}
                type={type}
                aria-invalid={Boolean(error)}
                aria-describedby={[
                  description ? `meta-${name}-description` : '',
                  error ? `meta-${name}-error` : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              />
            )}
          </FormControl>
          {description ? (
            <FormDescription id={`meta-${name}-description`}>{description}</FormDescription>
          ) : null}
          <FormMessage id={`meta-${name}-error`}>{error?.message}</FormMessage>
        </FormItem>
      )}
    />
  );
}

function buildDefaultValues(dto?: MetaOverrideDTO | null): MetaOverrideFormValues {
  return {
    slug: dto?.slug ?? '',
    title: dto?.seo?.title ?? '',
    description: dto?.seo?.description ?? '',
    canonical: dto?.seo?.canonical ?? '',
    noindex: dto?.seo?.noindex ?? false,
    ogImageId: dto?.seo?.ogImageId ?? null,
    jsonLd: dto?.seo?.jsonLd ? formatJson(dto.seo.jsonLd) : '',
  };
}

function formatJson(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return '';
  }
}

function parseJsonLd(input: string): unknown {
  const trimmed = input.trim();
  if (!trimmed) return undefined;
  try {
    return JSON.parse(trimmed);
  } catch (error) {
    throw new Error('ساختار JSON-LD معتبر نیست');
  }
}

export default function MetaOverrideSaveView({ defaultValues = null }: MetaOverrideSaveProps) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);

  const isEditing = useMemo(() => Boolean(defaultValues?.id), [defaultValues?.id]);

  const methods = useForm<MetaOverrideFormValues>({
    resolver: zodResolver(metaOverrideSchema),
    defaultValues: buildDefaultValues(defaultValues ?? undefined),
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

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    let jsonLd: unknown | undefined;
    try {
      if (values.jsonLd) {
        jsonLd = parseJsonLd(values.jsonLd);
      }
    } catch (error) {
      setFormError((error as Error).message);
      return;
    }

    const ogImageId = typeof values.ogImageId === 'string' ? values.ogImageId.trim() : undefined;

    const seoPayload: Record<string, unknown> = {
      title: values.title?.trim() || undefined,
      description: values.description?.trim() || undefined,
      canonical: values.canonical?.trim() || undefined,
      noindex: values.noindex ?? undefined,
      ogImageId,
      jsonLd,
    };

    if (!seoPayload.title) delete seoPayload.title;
    if (!seoPayload.description) delete seoPayload.description;
    if (!seoPayload.canonical) delete seoPayload.canonical;
    if (!seoPayload.ogImageId) delete seoPayload.ogImageId;
    if (!seoPayload.jsonLd) delete seoPayload.jsonLd;
    if (seoPayload.noindex === undefined) delete seoPayload.noindex;

    const payload: Record<string, unknown> = {
      slug: values.slug.trim(),
    };

    if (Object.keys(seoPayload).length > 0) {
      payload.seo = seoPayload;
    }

    const url = isEditing
      ? `/api/seo/meta-overrides/${defaultValues?.id}`
      : '/api/seo/meta-overrides';
    const method = isEditing ? 'PATCH' : 'POST';

    try {
      await apiFetch(url, { method, data: payload }, 'ذخیره تنظیمات سئو با خطا مواجه شد');

      toast.success(isEditing ? 'تنظیمات سئو به‌روزرسانی شد.' : 'تنظیمات سئو ثبت شد.');
      router.push('/admin/seo/meta-overrides');
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'ذخیره تنظیمات سئو با خطا مواجه شد';
      setFormError(message);
      toast.error(message);
    }
  });

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 p-4 md:p-8">
      <h1 className="text-2xl font-black tracking-tight md:text-3xl">
        {isEditing ? 'ویرایش Meta Override' : 'ثبت Meta Override جدید'}
      </h1>

      {formError ? (
        <Alert role="alert" className="border-destructive/30 bg-destructive/5 text-destructive">
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      ) : null}

      <FormProvider {...methods}>
        <form onSubmit={onSubmit} noValidate className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>اطلاعات اصلی</CardTitle>
              <CardDescription>مسیر و توضیحات سئو را وارد کنید</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-5 md:grid-cols-2">
              <MetaTextField
                control={methods.control}
                name="slug"
                label="مسیر *"
                description="مثال: /landing"
              />
              <FormField
                control={methods.control}
                name="noindex"
                render={({ field, fieldState: { error } }) => (
                  <FormItem className="flex flex-row items-center justify-between space-y-0 rounded-lg border p-4">
                    <div className="space-y-1">
                      <FormLabel htmlFor="meta-noindex">عدم ایندکس (noindex)</FormLabel>
                      <FormDescription id="meta-noindex-description">
                        فعال‌کردن این گزینه صفحه را از فهرست موتورهای جست‌وجو خارج می‌کند.
                      </FormDescription>
                      <FormMessage id="meta-noindex-error">{error?.message}</FormMessage>
                    </div>
                    <FormControl>
                      <Switch
                        id="meta-noindex"
                        checked={Boolean(field.value)}
                        onChange={field.onChange}
                        aria-label="عدم ایندکس صفحه"
                        aria-describedby={error ? 'meta-noindex-error' : 'meta-noindex-description'}
                        aria-invalid={Boolean(error)}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              <MetaTextField control={methods.control} name="title" label="عنوان" />
              <MetaTextField
                control={methods.control}
                name="canonical"
                label="Canonical"
                type="url"
              />
              <div className="md:col-span-2">
                <MetaTextField
                  control={methods.control}
                  name="description"
                  label="توضیحات"
                  multiline
                  rows={4}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>تنظیمات پیشرفته</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <RHFUploadImage
                name="ogImageId"
                label="تصویر OG"
                helperText="تصویر مناسب برای اشتراک‌گذاری در شبکه‌های اجتماعی بارگذاری کنید"
                multiple={false}
              />
              <MetaTextField
                control={methods.control}
                name="jsonLd"
                label="JSON-LD"
                multiline
                rows={8}
                description="اسکریپت JSON-LD را به صورت JSON معتبر وارد کنید"
              />
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <LoaderCircle aria-hidden="true" className="ms-2 size-4 animate-spin" />
              ) : null}
              ذخیره
            </Button>
          </div>
        </form>
      </FormProvider>
    </div>
  );
}
