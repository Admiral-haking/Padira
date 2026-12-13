'use client';

import { useCallback, useEffect, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogOverlay, DialogTitle } from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TapinInput, TapinSelect } from '../tapin-ui';
import { toast } from 'sonner';
import { axiosRequest, safeJson } from '@/utils/axios-request';

type Product = {
  product_id: number;
  title: string;
  category_id: string;
  weight: number;
  price: number;
  description?: string | null;
  created_at?: string;
};
type Category = { category_id: string; title: string };
type Shop = { id: string; title: string };
type CatalogRow = {
  variantId: string;
  title: string;
  sku: string;
  price: number;
  weight?: number;
  tapinProductId?: number;
  tapinCategoryId?: string;
  tapinMappings?: Array<{ shopId: string; productId: number; categoryId: string }>;
};
const empty = { title: '', category_id: '', weight: 100, priceToman: 0, description: '' };

function useTapinProductsView() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [shopId, setShopId] = useState('');
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<Product | null | undefined>(undefined);
  const [form, setForm] = useState(empty);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catalogRows, setCatalogRows] = useState<CatalogRow[]>([]);
  const [catalogQuery, setCatalogQuery] = useState('');
  const [selectedVariants, setSelectedVariants] = useState<string[]>([]);
  const [syncCategory, setSyncCategory] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page) });
    if (shopId) params.set('shopId', shopId);
    if (appliedQuery) params.set(/^\d+$/.test(appliedQuery) ? 'productId' : 'title', appliedQuery);
    const response = await axiosRequest(`/api/admin/tapin/products?${params}`, {
      credentials: 'include',
      cache: 'no-store',
    });
    const result = await safeJson<{
      data?: {
        products: { list: Product[]; total_count: number };
        categories: Category[];
        shops: Shop[];
      };
    }>(response);
    if (!response.ok || result.error || !result.data)
      setError(result.error || 'دریافت محصولات ناموفق بود.');
    else {
      setProducts(result.data.products.list);
      setTotal(result.data.products.total_count);
      setCategories(result.data.categories);
      setShops(result.data.shops);
      setError('');
    }
    setLoading(false);
  }, [page, appliedQuery, shopId]);
  useEffect(() => {
    void load();
  }, [load]);
  const open = (product?: Product) => {
    setEditing(product ?? null);
    setForm(
      product
        ? {
            title: product.title,
            category_id: product.category_id,
            weight: product.weight,
            priceToman: Math.round(product.price / 10),
            description: product.description ?? '',
          }
        : { ...empty, category_id: categories[0]?.category_id ?? '' },
    );
  };
  const save = async () => {
    const body = {
      title: form.title,
      category_id: form.category_id,
      weight: Number(form.weight),
      price: Math.round(Number(form.priceToman) * 10),
      description: form.description || null,
    };
    const suffix = shopId ? `?shopId=${encodeURIComponent(shopId)}` : '';
    const url = editing
      ? `/api/admin/tapin/products/${editing.product_id}${suffix}`
      : `/api/admin/tapin/products${suffix}`;
    setLoading(true);
    const response = await axiosRequest(url, {
      method: editing ? 'PATCH' : 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const result = await safeJson(response);
    if (!response.ok || result.error)
      toast.error(typeof result.error === 'string' ? result.error : 'ذخیره محصول ناموفق بود.');
    else {
      toast.success(editing ? 'محصول ویرایش شد.' : 'محصول ساخته شد.');
      setEditing(undefined);
      await load();
    }
    setLoading(false);
  };
  const remove = async (product: Product) => {
    if (!window.confirm(`محصول «${product.title}» از تاپین حذف شود؟`)) return;
    const suffix = shopId ? `?shopId=${encodeURIComponent(shopId)}` : '';
    const response = await axiosRequest(
      `/api/admin/tapin/products/${product.product_id}${suffix}`,
      {
        method: 'DELETE',
        credentials: 'include',
      },
    );
    if (!response.ok) toast.error('حذف محصول ناموفق بود.');
    else {
      toast.success('محصول حذف شد.');
      await load();
    }
  };
  const loadCatalog = async () => {
    setLoading(true);
    const response = await axiosRequest(
      `/api/admin/tapin/products/catalog-sync?q=${encodeURIComponent(catalogQuery)}${shopId ? `&shopId=${encodeURIComponent(shopId)}` : ''}`,
      { credentials: 'include', cache: 'no-store' },
    );
    const result = await safeJson<{ data?: CatalogRow[] }>(response);
    if (!response.ok || result.error || !result.data)
      toast.error(result.error || 'دریافت کاتالوگ ناموفق بود.');
    else {
      setCatalogRows(result.data);
      setCatalogOpen(true);
      if (!syncCategory) setSyncCategory(categories[0]?.category_id ?? '');
    }
    setLoading(false);
  };
  const syncCatalog = async () => {
    setLoading(true);
    const response = await axiosRequest('/api/admin/tapin/products/catalog-sync', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        variantIds: selectedVariants,
        categoryId: syncCategory,
        shopId: shopId || undefined,
      }),
    });
    const result = await safeJson<{
      data?: { succeeded: number; results: Array<{ ok: boolean; error?: string }> };
    }>(response);
    if (!response.ok || result.error) toast.error(result.error || 'همگام‌سازی ناموفق بود.');
    else {
      const failed = result.data?.results.filter((item) => !item.ok) ?? [];
      toast.success(
        `${result.data?.succeeded ?? 0} واریانت همگام شد${failed.length ? `؛ ${failed.length} خطا` : ''}.`,
      );
      setSelectedVariants([]);
      await loadCatalog();
      await load();
    }
    setLoading(false);
  };
  return (
    <div className="mx-auto w-full max-w-[1536px] space-y-4 p-4 sm:px-6 lg:py-6">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <h1 className="text-2xl font-extrabold tracking-tight">محصولات تاپین</h1>
        <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => void loadCatalog()}>
              همگام‌سازی کاتالوگ
            </Button>
            <Button onClick={() => open()}>
              محصول جدید
            </Button>
        </div>
      </header>
        {error ? <Alert role="alert" className="border-destructive/30 bg-destructive/5 text-destructive">{error}</Alert> : null}
        <TapinSelect
          label="فروشگاه"
          value={shopId}
          onChange={(value) => {
            setShopId(value);
            setPage(1);
          }}
          options={[
            { value: '', label: 'فروشگاه پیش‌فرض' },
            ...shops.map((shop) => ({ value: shop.id, label: shop.title })),
          ]}
          className="max-w-sm"
        />
        <Card>
          <CardContent className="flex flex-col gap-3 py-5 sm:flex-row sm:items-end">
              <TapinInput
                wrapperClassName="flex-1"
                label="نام یا شناسه محصول"
                value={query}
                onChange={setQuery}
              />
              <Button
                variant="outline"
                onClick={() => {
                  setPage(1);
                  setAppliedQuery(query.trim());
                }}
              >
                جست‌وجو
              </Button>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-0">
            <Table className="min-w-[800px]">
              <TableHeader>
                <TableRow>
                  <TableHead>شناسه</TableHead>
                  <TableHead>نام</TableHead>
                  <TableHead>دسته‌بندی</TableHead>
                  <TableHead>وزن</TableHead>
                  <TableHead>قیمت</TableHead>
                  <TableHead>عملیات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((product) => (
                  <TableRow key={product.product_id}>
                    <TableCell>{product.product_id}</TableCell>
                    <TableCell>{product.title}</TableCell>
                    <TableCell>
                      {categories.find((item) => item.category_id === product.category_id)?.title ?? product.category_id}
                    </TableCell>
                    <TableCell>{product.weight.toLocaleString('fa-IR')} گرم</TableCell>
                    <TableCell>
                      {Math.round(product.price / 10).toLocaleString('fa-IR')} تومان
                    </TableCell>
                    <TableCell>
                      <Button size="sm" variant="outline" onClick={() => open(product)}>
                        ویرایش
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => remove(product)}>
                        حذف
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="flex items-center justify-center gap-3 p-4">
            <Button variant="outline" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>
              قبل
            </Button>
            <p className="text-sm text-muted-foreground">صفحه {page.toLocaleString('fa-IR')}</p>
            <Button
              variant="outline"
              disabled={page * 20 >= total || loading}
              onClick={() => setPage((value) => value + 1)}
            >
              بعد
            </Button>
            </div>
          </CardContent>
        </Card>
        <Dialog
          open={editing !== undefined}
          onOpenChange={(open) => {
            if (!open) setEditing(undefined);
          }}
        >
          <DialogOverlay />
          <DialogContent className="max-w-lg space-y-4">
            <DialogTitle>{editing ? 'ویرایش محصول تاپین' : 'محصول جدید تاپین'}</DialogTitle>
            <div className="space-y-4">
              <TapinInput
                label="نام"
                value={form.title}
                onChange={(value) => setForm({ ...form, title: value })}
              />
              <TapinSelect
                label="دسته‌بندی"
                value={form.category_id}
                onChange={(value) => setForm({ ...form, category_id: value })}
                options={categories.map((item) => ({ value: item.category_id, label: item.title }))}
              />
              <TapinInput
                type="number"
                label="وزن (گرم)"
                value={String(form.weight)}
                onChange={(value) => setForm({ ...form, weight: Number(value) })}
              />
              <TapinInput
                type="number"
                label="قیمت (تومان)"
                value={String(form.priceToman)}
                onChange={(value) => setForm({ ...form, priceToman: Number(value) })}
              />
              <TapinInput
                multiline
                minRows={3}
                label="توضیحات"
                value={form.description}
                onChange={(value) => setForm({ ...form, description: value })}
              />
            </div>
            <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditing(undefined)}>انصراف</Button>
            <Button
              disabled={loading || !form.title || !form.category_id || form.weight <= 0}
              onClick={save}
            >
              ذخیره
            </Button>
            </div>
          </DialogContent>
        </Dialog>
        <Dialog
          open={catalogOpen}
          onOpenChange={(open) => {
            if (!open) setCatalogOpen(false);
          }}
        >
          <DialogOverlay />
          <DialogContent className="max-w-6xl space-y-4">
            <DialogTitle>همگام‌سازی واریانت‌های داخلی با تاپین</DialogTitle>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(14rem,0.7fr)] sm:items-end">
                <TapinInput
                  label="جست‌وجوی نام یا SKU"
                  value={catalogQuery}
                  onChange={setCatalogQuery}
                />
                <Button variant="outline" onClick={() => void loadCatalog()}>جست‌وجو</Button>
                <TapinSelect
                  label="دسته‌بندی تاپین"
                  value={syncCategory}
                  onChange={setSyncCategory}
                  options={categories.map((item) => ({ value: item.category_id, label: item.title }))}
                />
            </div>
              <Alert className="border-sky-500/25 bg-sky-500/5 text-sky-900 dark:text-sky-100">
                واریانت متصل، به‌روزرسانی و واریانت جدید در تاپین ساخته می‌شود. قیمت‌ها از تومان به
                ریال تبدیل می‌شوند.
              </Alert>
              <Table className="min-w-[850px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12 px-2" />
                      <TableHead>محصول</TableHead>
                      <TableHead>SKU</TableHead>
                      <TableHead>وزن</TableHead>
                      <TableHead>قیمت</TableHead>
                      <TableHead>اتصال تاپین</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {catalogRows.map((row) => (
                      <TableRow key={row.variantId}>
                        <TableCell className="w-12 px-2">
                          <Checkbox
                            checked={selectedVariants.includes(row.variantId)}
                            disabled={!row.weight}
                            onChange={(event) =>
                              setSelectedVariants((items) =>
                                event.target.checked
                                  ? [...items, row.variantId]
                                  : items.filter((id) => id !== row.variantId),
                              )
                            }
                          />
                        </TableCell>
                        <TableCell>{row.title}</TableCell>
                        <TableCell>{row.sku}</TableCell>
                        <TableCell>
                          {row.weight
                            ? `${Number(row.weight).toLocaleString('fa-IR')} گرم`
                            : 'ثبت نشده'}
                        </TableCell>
                        <TableCell>{Number(row.price).toLocaleString('fa-IR')} تومان</TableCell>
                        <TableCell>
                          {(() => {
                            const mapped = shopId
                              ? row.tapinMappings?.find((item) => item.shopId === shopId)?.productId
                              : row.tapinProductId;
                            return mapped ? `#${mapped}` : 'جدید';
                          })()}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
              </Table>
            <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCatalogOpen(false)}>بستن</Button>
            <Button
              disabled={loading || !selectedVariants.length || !syncCategory}
              onClick={syncCatalog}
            >
              همگام‌سازی {selectedVariants.length.toLocaleString('fa-IR')} مورد
            </Button>
            </div>
          </DialogContent>
        </Dialog>
    </div>
  );
}

export default function TapinProducts() {
  return useTapinProductsView();
}
