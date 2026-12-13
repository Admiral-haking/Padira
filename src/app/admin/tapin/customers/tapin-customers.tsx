'use client';
import { useCallback, useEffect, useState } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { TapinInput, TapinSelect } from '../tapin-ui';
import { axiosRequest, safeJson } from '@/utils/axios-request';
type Customer = {
  customer_id: string;
  first_name: string;
  last_name: string;
  mobile: string;
  phone?: string;
  email?: string;
  postal_code?: string;
  state: number;
  city: number;
  category_id?: string;
  created_at: string;
};
type Category = { category_id: string; title: string };
type Shop = { id: string; title: string };
function useTapinCustomersView() {
  const [rows, setRows] = useState<Customer[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    mobile: '',
    phone: '',
    email: '',
    postalCode: '',
    state: '',
    city: '',
    createdAt: '',
    categoryId: '',
    shopId: '',
  });
  const [filters, setFilters] = useState(form);
  const load = useCallback(async () => {
    const p = new URLSearchParams({ page: String(page) });
    Object.entries(filters).forEach(([key, value]) => value && p.set(key, value));
    const response = await axiosRequest(`/api/admin/tapin/customers?${p}`, {
      credentials: 'include',
      cache: 'no-store',
    });
    const result = await safeJson<{
      data?: {
        customers: { list: Customer[]; total_count: number };
        categories: Category[];
        shops: Shop[];
      };
    }>(response);
    if (!response.ok || result.error || !result.data)
      setError(result.error || 'دریافت مشتریان ناموفق بود.');
    else {
      setRows(result.data.customers.list);
      setTotal(result.data.customers.total_count);
      setCategories(result.data.categories);
      setShops(result.data.shops);
      setError('');
    }
  }, [page, filters]);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <div className="mx-auto w-full max-w-[1536px] space-y-4 p-4 sm:px-6 lg:py-6">
      <h1 className="text-2xl font-extrabold tracking-tight">مشتریان تاپین</h1>
      {error ? <Alert role="alert" className="border-destructive/30 bg-destructive/5 text-destructive">{error}</Alert> : null}
        <Card>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <TapinInput
                label="نام"
                value={form.firstName}
                onChange={(value) => setForm({ ...form, firstName: value })}
              />
              <TapinInput
                label="تلفن"
                value={form.phone}
                onChange={(value) => setForm({ ...form, phone: value })}
              />
              <TapinInput
                label="ایمیل"
                value={form.email}
                onChange={(value) => setForm({ ...form, email: value })}
              />
              <TapinInput
                label="کد پستی"
                value={form.postalCode}
                onChange={(value) => setForm({ ...form, postalCode: value })}
              />
              <TapinInput
                label="کد استان"
                value={form.state}
                onChange={(value) => setForm({ ...form, state: value })}
              />
              <TapinInput
                label="کد شهر"
                value={form.city}
                onChange={(value) => setForm({ ...form, city: value })}
              />
              <TapinInput
                label="تاریخ ایجاد"
                placeholder="1404-01-01"
                value={form.createdAt}
                onChange={(value) => setForm({ ...form, createdAt: value })}
              />
              <TapinInput
                label="نام خانوادگی"
                value={form.lastName}
                onChange={(value) => setForm({ ...form, lastName: value })}
              />
              <TapinInput
                label="موبایل"
                value={form.mobile}
                onChange={(value) => setForm({ ...form, mobile: value })}
              />
              <TapinSelect
                label="گروه"
                value={form.categoryId}
                onChange={(value) => setForm({ ...form, categoryId: value })}
                options={[
                  { value: '', label: 'همه' },
                  ...categories.map((item) => ({ value: item.category_id, label: item.title })),
                ]}
              />
              <TapinSelect
                label="فروشگاه"
                value={form.shopId}
                onChange={(value) => setForm({ ...form, shopId: value })}
                options={[
                  { value: '', label: 'پیش‌فرض' },
                  ...shops.map((item) => ({ value: item.id, label: item.title })),
                ]}
              />
              <Button
                variant="outline"
                className="self-end"
                onClick={() => {
                  setPage(1);
                  setFilters({ ...form });
                }}
              >
                جست‌وجو
              </Button>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-0">
            <Table className="min-w-[900px]">
              <TableHeader>
                <TableRow>
                  <TableHead>نام</TableHead>
                  <TableHead>موبایل</TableHead>
                  <TableHead>ایمیل</TableHead>
                  <TableHead>کد پستی</TableHead>
                  <TableHead>استان/شهر</TableHead>
                  <TableHead>گروه</TableHead>
                  <TableHead>تاریخ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.customer_id}>
                    <TableCell>{row.first_name} {row.last_name}</TableCell>
                    <TableCell dir="ltr">{row.mobile}</TableCell>
                    <TableCell>{row.email || '—'}</TableCell>
                    <TableCell>{row.postal_code || '—'}</TableCell>
                    <TableCell>{row.state}/{row.city}</TableCell>
                    <TableCell>
                      {categories.find((item) => item.category_id === row.category_id)?.title ?? '—'}
                    </TableCell>
                    <TableCell>{row.created_at}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="flex items-center justify-center gap-3 p-4">
            <Button variant="outline" disabled={page <= 1} onClick={() => setPage((v) => v - 1)}>
              قبل
            </Button>
            <p className="text-sm text-muted-foreground">صفحه {page.toLocaleString('fa-IR')}</p>
            <Button variant="outline" disabled={page * 20 >= total} onClick={() => setPage((v) => v + 1)}>
              بعد
            </Button>
            </div>
          </CardContent>
        </Card>
    </div>
  );
}

export default function TapinCustomers() {
  return useTapinCustomersView();
}
