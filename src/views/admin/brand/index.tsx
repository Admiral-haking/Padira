'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { LoaderCircle, PackageOpen, Plus, Tags, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { RHFUploadImage } from '@/components/hook-form/rhf-upload-image';
import useRequestCache from '@/hooks/use-request-cache';
import { axiosRequest } from '@/utils/axios-request';

type BrandListItem = {
  id: string;
  name: string;
  mediaId: string | null;
  position: number;
};

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const brandFormSchema = z.object({
  name: z.string().trim().min(1, 'نام برند الزامی است').max(120),
  mediaId: z
    .string()
    .trim()
    .refine((value) => !value || objectIdRegex.test(value), { message: 'شناسه تصویر معتبر نیست' })
    .optional(),
  // Kept as a string: `z.coerce.number()` widens the resolver's *input* type to
  // `unknown`, which no longer matches `UseFormReturn` and breaks the Form
  // generic. The value is parsed once on submit instead.
  position: z
    .string()
    .trim()
    .refine((value) => value === '' || /^\d{1,3}$/.test(value), {
      message: 'ترتیب باید عددی بین ۰ تا ۹۹۹ باشد',
    }),
});

type BrandFormValues = z.infer<typeof brandFormSchema>;

const fetcher = async (url: string): Promise<{ data?: BrandListItem[] }> => {
  const response = await axiosRequest(url, { credentials: 'include', cache: 'no-store' });
  if (!response.ok)
    throw new Error((await response.text().catch(() => '')) || 'خطا در دریافت برندها');
  return response.json();
};

export default function BrandAdminView() {
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const { data, error, isLoading, mutate } = useRequestCache('/api/brands', fetcher);

  const methods = useForm<BrandFormValues>({
    resolver: zodResolver(brandFormSchema),
    defaultValues: { name: '', mediaId: '', position: '0' },
  });

  const {
    handleSubmit,
    reset,
    register,
    formState: { errors, isSubmitting },
  } = methods;

  const brands = data?.data ?? [];

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const response = await axiosRequest('/api/brands', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: values.name.trim(),
          mediaId: values.mediaId?.trim() || undefined,
          position: Number(values.position || 0),
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error || 'ثبت برند با خطا مواجه شد');
      }
      toast.success('برند ثبت شد.');
      reset({ name: '', mediaId: '', position: '0' });
      mutate();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'ثبت برند با خطا مواجه شد';
      setFormError(message);
      toast.error(message);
    }
  });

  async function onDelete(id: string) {
    setDeletingId(id);
    try {
      const response = await axiosRequest(`/api/brands/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!response.ok) throw new Error('حذف برند با خطا مواجه شد');
      toast.success('برند حذف شد.');
      mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'حذف برند با خطا مواجه شد');
    } finally {
      setDeletingId(null);
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center" role="status">
        <LoaderCircle className="size-8 animate-spin text-primary" aria-hidden="true" />
        <span className="sr-only">در حال بارگیری برندها...</span>
      </div>
    );
  }

  return (
    <div dir="rtl" className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
      <header className="flex items-start gap-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Tags className="size-5" aria-hidden="true" />
        </span>
        <div className="space-y-1">
          <p className="text-xs font-semibold tracking-wide text-primary">مدیریت کاتالوگ</p>
          <h1 className="text-2xl font-bold tracking-tight">برندها</h1>
          <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
            لوگو و ترتیب نمایش برندهای محصولات فروشگاه را مدیریت کنید.
          </p>
        </div>
      </header>

      {error ? (
        <Alert role="alert" className="border-destructive/40 bg-destructive/5 text-destructive">
          <AlertTitle>دریافت برندها ناموفق بود</AlertTitle>
          <AlertDescription>دریافت فهرست برندها با خطا مواجه شد.</AlertDescription>
        </Alert>
      ) : null}
      {formError ? (
        <Alert role="alert" className="border-destructive/40 bg-destructive/5 text-destructive">
          <AlertTitle>ثبت برند ناموفق بود</AlertTitle>
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      ) : null}

      <FormProvider {...methods}>
        <form noValidate autoComplete="off" onSubmit={onSubmit}>
          <Card className="overflow-hidden">
            <CardHeader className="border-b bg-muted/20 px-5 py-5 sm:px-6">
              <div className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-lg bg-background text-primary shadow-sm">
                  <Plus className="size-4" aria-hidden="true" />
                </span>
                <div className="space-y-1">
                  <CardTitle className="text-lg">افزودن برند</CardTitle>
                  <CardDescription>
                    نام باید با مقدار «برند» در اطلاعات محصولات یکسان باشد.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-5 px-5 pt-5 sm:px-6">
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="brand-name">نام برند *</Label>
                  <Input
                    id="brand-name"
                    autoComplete="off"
                    {...register('name')}
                    aria-invalid={Boolean(errors.name)}
                  />
                  {errors.name?.message ? (
                    <p className="text-xs text-destructive" role="alert">
                      {errors.name.message}
                    </p>
                  ) : null}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="brand-position">ترتیب نمایش</Label>
                  <Input
                    id="brand-position"
                    type="number"
                    min={0}
                    max={999}
                    step={1}
                    {...register('position')}
                    aria-invalid={Boolean(errors.position)}
                  />
                  {errors.position?.message ? (
                    <p className="text-xs text-destructive" role="alert">
                      {errors.position.message}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      عدد کوچک‌تر، برند را زودتر نمایش می‌دهد.
                    </p>
                  )}
                </div>
              </div>
              <RHFUploadImage
                name="mediaId"
                label="لوگوی برند (اختیاری)"
                helperText="ابعاد پیشنهادی: ۶۰۰ × ۶۰۰ پیکسل (مربع). تصویر کامل داخل کادر جا می‌شود و برش نمی‌خورد. بدون لوگو، نام برند به‌صورت متنی نمایش داده می‌شود."
                scope="gallery"
              />
            </CardContent>
            <CardFooter className="justify-end border-t px-5 py-4 sm:px-6">
              <Button type="submit" disabled={isSubmitting} aria-busy={isSubmitting}>
                {isSubmitting ? (
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Plus className="size-4" aria-hidden="true" />
                )}
                ثبت برند
              </Button>
            </CardFooter>
          </Card>
        </form>
      </FormProvider>

      <Card className="overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between gap-4 border-b px-5 py-4 sm:px-6">
          <div className="space-y-1">
            <CardTitle className="text-lg">برندهای ثبت‌شده</CardTitle>
            <CardDescription>
              فهرست برندهایی که در ویترین فروشگاه نمایش داده می‌شوند.
            </CardDescription>
          </div>
          <Badge variant="secondary">{brands.length.toLocaleString('fa-IR')} برند</Badge>
        </CardHeader>
        <CardContent className="p-0">
          {brands.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
              <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <PackageOpen className="size-5" aria-hidden="true" />
              </span>
              <div className="max-w-2xl space-y-1.5">
                <p className="font-medium">هنوز برندی ثبت نشده است</p>
                <p className="text-sm leading-6 text-muted-foreground">
                  تا وقتی برندی در این فهرست نباشد، بخش «برندهای برتر» صفحهٔ اصلی به‌صورت خودکار از
                  نام برندهای ثبت‌شده روی محصولات ساخته می‌شود.
                </p>
              </div>
            </div>
          ) : (
            <Table aria-label="برندهای ثبت‌شده">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-24">لوگو</TableHead>
                  <TableHead>نام</TableHead>
                  <TableHead className="w-32">ترتیب</TableHead>
                  <TableHead className="w-20 text-end">حذف</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {brands.map((brand) => (
                  <TableRow key={brand.id}>
                    <TableCell>
                      {brand.mediaId ? (
                        <img
                          src={`/api/media/${brand.mediaId}`}
                          alt={`لوگوی ${brand.name}`}
                          loading="lazy"
                          className="size-12 rounded-lg border bg-background p-1 object-contain"
                        />
                      ) : (
                        <span className="flex size-12 items-center justify-center rounded-lg border bg-muted/40 text-sm font-semibold text-muted-foreground">
                          {brand.name.slice(0, 1)}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="font-medium">{brand.name}</TableCell>
                    <TableCell>{brand.position.toLocaleString('fa-IR')}</TableCell>
                    <TableCell className="text-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`حذف ${brand.name}`}
                        onClick={() => onDelete(brand.id)}
                        disabled={deletingId === brand.id}
                      >
                        {deletingId === brand.id ? (
                          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Trash2 className="size-4 text-destructive" aria-hidden="true" />
                        )}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
