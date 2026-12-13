'use client';

import { ChangeEvent, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { TapinInput } from '../tapin-ui';
import { toast } from 'sonner';
import { axiosRequest, safeJson } from '@/utils/axios-request';

type Shop = { id: string; title: string };
type Form = Record<string, string> & { is_legal_shop: string };
const initial: Form = { is_legal_shop: 'false' };
const fields = [
  ['shop_name', 'نام فروشگاه'],
  ['first_name', 'نام مدیر'],
  ['last_name', 'نام خانوادگی مدیر'],
  ['email', 'ایمیل'],
  ['father_name', 'نام پدر'],
  ['phone', 'تلفن'],
  ['mobile', 'موبایل'],
  ['birth_date', 'تاریخ تولد میلادی (YYYY-MM-DD)'],
  ['certificate_code', 'شماره شناسنامه'],
  ['certificate_serial_number', 'سریال شناسنامه'],
  ['birthday_location', 'محل تولد'],
  ['national_code', 'کد ملی'],
  ['address', 'آدرس'],
  ['province', 'کد استان'],
  ['city', 'کد شهر'],
  ['postal_code', 'کد پستی'],
  ['unit', 'واحد'],
  ['floor', 'طبقه'],
  ['plaque', 'پلاک'],
  ['latitude', 'عرض جغرافیایی'],
  ['longitude', 'طول جغرافیایی'],
  ['website', 'وب‌سایت'],
  ['available_hours', 'ساعات کاری'],
  ['instagram_id', 'شناسه اینستاگرام'],
  ['shop_description', 'توضیحات'],
] as const;
const legalFields = [
  ['company_name', 'نام شرکت'],
  ['economic_code', 'کد اقتصادی'],
  ['company_national_code', 'شناسه ملی شرکت'],
  ['register_code', 'شناسه ثبت شرکت'],
] as const;

async function imageData(event: ChangeEvent<HTMLInputElement>) {
  const file = event.target.files?.[0];
  if (!file) return '';
  if (file.size > 1_000_000) throw new Error('حداکثر حجم تصویر یک مگابایت است.');
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function TapinShops() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [detail, setDetail] = useState<Record<string, unknown>>();
  const [form, setForm] = useState<Form>(initial);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const response = await axiosRequest('/api/admin/tapin/shops', { credentials: 'include' });
    const result = await safeJson<{ data?: { list: Shop[] } }>(response);
    if (response.ok && result.data) setShops(result.data.list);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const show = async (id: string) => {
    const response = await axiosRequest(`/api/admin/tapin/shops?shopId=${encodeURIComponent(id)}`, {
      credentials: 'include',
    });
    const result = await safeJson<{ data?: Record<string, unknown> }>(response);
    if (response.ok && result.data) setDetail(result.data);
    else toast.error(result.error || 'دریافت جزئیات ناموفق بود.');
  };
  const setImage = async (key: string, event: ChangeEvent<HTMLInputElement>) => {
    try {
      const data = await imageData(event);
      setForm((old) => ({ ...old, [key]: data }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'تصویر نامعتبر است.');
    }
  };
  const submit = async () => {
    setBusy(true);
    const numeric = new Set(['province', 'city', 'latitude', 'longitude']);
    const body = Object.fromEntries(
      Object.entries(form).map(([key, value]) => [
        key,
        key === 'is_legal_shop'
          ? value === 'true'
          : numeric.has(key)
            ? Number(value)
            : value || undefined,
      ]),
    );
    const response = await axiosRequest('/api/admin/tapin/shops', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const result = await safeJson<{ data?: { id: string } }>(response);
    if (!response.ok || result.error)
      toast.error(typeof result.error === 'string' ? result.error : 'اطلاعات فرم معتبر نیست.');
    else {
      toast.success(`فروشگاه با شناسه ${result.data?.id} ثبت شد.`);
      setForm(initial);
      await load();
    }
    setBusy(false);
  };
  const legal = form.is_legal_shop === 'true';
  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-4 p-4 sm:px-6 lg:py-6">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight">فروشگاه‌های تاپین</h1>
        <Button variant="outline" asChild>
          <Link href="/admin/tapin">بازگشت</Link>
        </Button>
      </header>
        <Card>
          <CardContent>
            <h2 className="mb-3 text-lg font-semibold">فروشگاه‌های متصل</h2>
            <div className="flex flex-wrap gap-2">
              {shops.map((shop) => (
                <Button key={shop.id} variant="outline" onClick={() => void show(shop.id)}>
                  {shop.title}
                </Button>
              ))}
            </div>
            {detail && (
              <Alert className="mt-4 border-sky-500/25 bg-sky-500/5 text-sky-900 dark:text-sky-100">
                <pre className="whitespace-pre-wrap break-words">{JSON.stringify(detail, null, 2)}</pre>
              </Alert>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="space-y-4">
            <h2 className="text-lg font-semibold">ثبت فروشگاه جدید</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {fields.map(([name, label]) => (
                <TapinInput
                  key={name}
                  label={label}
                  value={form[name] || ''}
                  multiline={name === 'address' || name === 'shop_description'}
                  wrapperClassName={name === 'address' || name === 'shop_description' ? 'md:col-span-2' : undefined}
                  onChange={(value) => setForm((old) => ({ ...old, [name]: value }))}
                />
              ))}
              <div className="grid gap-1.5">
                <Label htmlFor="tapin-logo-image" className="text-xs text-muted-foreground">لوگوی فروشگاه</Label>
                <input id="tapin-logo-image" type="file" accept="image/*" className="block w-full text-sm file:me-3 file:rounded-md file:border file:bg-background file:px-3 file:py-2" onChange={(e) => void setImage('logo_image', e)} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="tapin-id-card-image" className="text-xs text-muted-foreground">تصویر کارت ملی</Label>
                <input id="tapin-id-card-image" type="file" accept="image/*" className="block w-full text-sm file:me-3 file:rounded-md file:border file:bg-background file:px-3 file:py-2" onChange={(e) => void setImage('id_cart_image', e)} />
              </div>
              <div className="flex items-center gap-2 md:col-span-2">
                <Checkbox
                  id="tapin-legal-shop"
                  checked={legal}
                  onChange={(e) =>
                    setForm((old) => ({ ...old, is_legal_shop: String(e.target.checked) }))
                  }
                />
                <Label htmlFor="tapin-legal-shop">فروشگاه حقوقی است</Label>
              </div>
              {legalFields.map(
                ([name, label]) =>
                  legal && (
                    <TapinInput
                      key={name}
                      label={label}
                      value={form[name] || ''}
                      onChange={(value) => setForm((old) => ({ ...old, [name]: value }))}
                    />
                  ),
              )}
              <div className="md:col-span-2">
                <Button disabled={busy} onClick={() => void submit()}>
                  ثبت فروشگاه
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
    </div>
  );
}
