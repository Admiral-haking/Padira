'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import {
  TableContainer,
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  CardHeader,
  CircularProgress,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import { Field, Form } from '@/components/hook-form';
import Splash from '@/components/splash';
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
    formState: { isSubmitting },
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

  if (isLoading) return <Splash />;

  return (
    <Stack spacing={2}>
      {error && <Alert severity="error">دریافت برندها با خطا مواجه شد.</Alert>}
      {formError && <Alert severity="error">{formError}</Alert>}

      <Form methods={methods} onSubmit={onSubmit}>
        <Card>
          <CardHeader
            title="برند جدید"
            subheader="نام برند باید دقیقاً با مقدار «برند» روی محصولات یکی باشد؛ همین اسم است که محصولات را به این کاشی وصل می‌کند."
          />
          <CardContent>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 6 }}>
                <Field.Text name="name" label="نام برند *" fullWidth />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Field.Text
                  name="position"
                  label="ترتیب نمایش"
                  type="number"
                  fullWidth
                  helperText="عدد کوچک‌تر جلوتر نمایش داده می‌شود."
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <Field.UploadImage
                  name="mediaId"
                  label="لوگوی برند (اختیاری)"
                  helperText="ابعاد پیشنهادی: ۶۰۰ × ۶۰۰ پیکسل (مربع). تصویر کامل داخل کادر جا می‌شود و برش نمی‌خورد. بدون لوگو، نام برند به‌صورت متنی نمایش داده می‌شود."
                  scope="gallery"
                />
              </Grid>
            </Grid>
          </CardContent>
          <CardActions sx={{ px: 2, pb: 2 }}>
            <Button
              type="submit"
              variant="contained"
              disabled={isSubmitting}
              startIcon={isSubmitting ? <CircularProgress size={18} color="inherit" /> : null}
            >
              ثبت برند
            </Button>
          </CardActions>
        </Card>
      </Form>

      <Card>
        <CardHeader title="برندهای ثبت‌شده" subheader={`${brands.length} برند`} />
        <CardContent>
          {brands.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              هنوز برندی ثبت نشده است. تا وقتی برندی اینجا نباشد، بخش «برندهای برتر» در صفحه اصلی
              به‌صورت خودکار از روی نام برندهای موجود روی محصولات ساخته می‌شود.
            </Typography>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>لوگو</TableCell>
                    <TableCell>نام</TableCell>
                    <TableCell>ترتیب</TableCell>
                    <TableCell align="left">حذف</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {brands.map((brand) => (
                    <TableRow key={brand.id}>
                      <TableCell>
                        {brand.mediaId ? (
                          <Box
                            component="img"
                            src={`/api/media/${brand.mediaId}`}
                            alt={brand.name}
                            sx={{ width: 48, height: 48, objectFit: 'contain' }}
                          />
                        ) : (
                          <Typography variant="caption" color="text.secondary">
                            —
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>{brand.name}</TableCell>
                      <TableCell>{brand.position}</TableCell>
                      <TableCell align="left">
                        <IconButton
                          aria-label={`حذف ${brand.name}`}
                          onClick={() => onDelete(brand.id)}
                          disabled={deletingId === brand.id}
                        >
                          {deletingId === brand.id ? (
                            <CircularProgress size={18} />
                          ) : (
                            <DeleteOutlineIcon />
                          )}
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardContent>
      </Card>
    </Stack>
  );
}
