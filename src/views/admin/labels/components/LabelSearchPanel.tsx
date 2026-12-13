'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { Check, ListPlus, Package2, Pencil, Plus, RefreshCw, Search } from 'lucide-react';

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import ZoomableImage from '@/components/zoomable-image';
import type { LabelVariantRow } from '../labels-types';

type Props = {
  query: string;
  setQuery: (value: string) => void;
  onlyWithBarcode: boolean;
  setOnlyWithBarcode: (value: boolean) => void;
  results: LabelVariantRow[];
  /** Product count: the API keeps every product's variants on one page. */
  total: number;
  /** Variant count that matched the active search/filter. */
  variantTotal: number;
  page: number;
  setPage: (page: number) => void;
  pageSize: number;
  isLoading: boolean;
  isValidating: boolean;
  error: unknown;
  refresh: () => void;
  queuedIds: Set<string>;
  addToQueue: (item: LabelVariantRow) => void;
  addManyToQueue: (items: LabelVariantRow[]) => void;
};

function fa(value: number) {
  return value.toLocaleString('fa-IR');
}

function ResultRow({
  item,
  queued,
  onAdd,
  index,
}: {
  item: LabelVariantRow;
  queued: boolean;
  onAdd: () => void;
  index: number;
}) {
  const traits = [item.colorName, ...item.attributes.map((attribute) => attribute.value)]
    .filter(Boolean)
    .join(' · ');

  return (
    <div
      className={`flex min-w-0 flex-col gap-3 rounded-lg border p-3 transition-colors sm:flex-row sm:items-start ${queued ? 'border-primary/40 bg-primary/5' : 'bg-card hover:border-primary/40'}`}
    >
      <div className="min-w-0 flex-1 break-words">
        <p className="text-xs font-bold text-primary">واریانت {fa(index + 1)}</p>
        <p className="mt-1 text-sm font-semibold">
          {traits || 'واریانت بدون ویژگی ثبت‌شده'}
        </p>
        {item.attributes.length ? (
          <div className="mt-2 grid gap-1 sm:grid-cols-2">
            {item.attributes.map((attribute, attributeIndex) => (
              <p key={`${attribute.key}-${attributeIndex}`} className="text-xs text-muted-foreground">
                {attribute.key}:{' '}
                <span className="font-semibold text-foreground">{attribute.value}</span>
              </p>
            ))}
          </div>
        ) : null}

        <div className="mt-2 flex flex-wrap gap-1.5">
          <Badge
            variant="outline"
            className={`max-w-full break-all [direction:ltr] ${item.barcode ? '' : 'border-amber-300 text-amber-800'}`}
          >
            {item.barcode ? `بارکد ${item.barcode}` : 'بدون بارکد'}
          </Badge>
          {item.sku ? (
            <Badge variant="outline" className="max-w-full break-all [direction:ltr]">
              SKU {item.sku}
            </Badge>
          ) : null}
          {item.sellerCodes.map((seller) => (
            <Badge key={seller.service} variant="outline" className="max-w-full break-all">
              {seller.service === 'digikala'
                ? 'دیجی'
                : seller.service === 'snapp'
                  ? 'اسنپ'
                  : 'باسلام'}{' '}
              {seller.code || seller.serviceVariantId || '—'}
            </Badge>
          ))}
        </div>

        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
          <span className={item.quantity > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-muted-foreground'}>
            موجودی: {fa(item.quantity)} عدد
          </span>
          <span className="font-semibold">قیمت نهایی: {fa(item.finalPrice)} تومان</span>
          {item.price !== item.finalPrice ? (
            <span className="text-muted-foreground">قیمت پایه: {fa(item.price)} تومان</span>
          ) : null}
          {item.brand ? <span>برند: {item.brand}</span> : null}
          {!item.active || item.productStatus !== 'active' ? (
            <span className="text-amber-700 dark:text-amber-400">غیرفعال</span>
          ) : null}
          {queued ? <span className="font-semibold text-primary">در صف چاپ</span> : null}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1 self-end sm:self-start">
        <Button asChild size="icon" variant="ghost">
          <Link
            href={`/admin/catalog/variants?q=${encodeURIComponent(item.barcode || item.sku)}`}
            target="_blank"
            aria-label={`ویرایش بارکد ${item.title}`}
          >
            <Pencil className="size-4" />
          </Link>
        </Button>
        <Button
          size="icon"
          variant={queued ? 'secondary' : 'ghost'}
          aria-label={`افزودن ${item.title} به صف چاپ`}
          onClick={onAdd}
        >
          {queued ? <Check className="size-4" /> : <Plus className="size-4" />}
        </Button>
      </div>
    </div>
  );
}

function ProductGroup({
  title,
  productId,
  items,
  queuedIds,
  addToQueue,
  addManyToQueue,
}: {
  title: string;
  productId: string;
  items: LabelVariantRow[];
  queuedIds: Set<string>;
  addToQueue: (item: LabelVariantRow) => void;
  addManyToQueue: (items: LabelVariantRow[]) => void;
}) {
  const queued = items.filter((item) => queuedIds.has(item.variantId)).length;
  const withBarcode = items.filter((item) => Boolean(item.barcode)).length;
  return (
    <AccordionItem value={productId} className="overflow-hidden rounded-lg border-b-0">
      <div className="flex min-w-0 items-center gap-3 bg-muted/40 px-3">
          <ZoomableImage
            src={items[0]?.imageId ? `/api/media/${items[0].imageId}` : undefined}
            alt={title}
            width={68}
            height={68}
            style={{ objectFit: 'cover', borderRadius: 6, border: '1px solid var(--border)' }}
          />
        <AccordionTrigger className="min-h-20 min-w-0 flex-1 px-0 text-start hover:no-underline">
          <span className="flex min-w-0 w-full flex-col gap-3 sm:flex-row sm:items-center">
          <Package2 className="size-4 shrink-0 text-primary" />
          <span className="min-w-0 flex-1 break-words text-sm font-bold">{title}</span>
          <span className="flex flex-wrap gap-1.5">
            <Badge variant="outline">{fa(items.length)} تنوع</Badge>
            <Badge variant={withBarcode === items.length ? 'secondary' : 'outline'}>
              {fa(withBarcode)} بارکد
            </Badge>
            {queued > 0 ? <Badge>{fa(queued)} در صف</Badge> : null}
          </span>
          </span>
        </AccordionTrigger>
      </div>
      <AccordionContent className="bg-muted/20 px-3">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <p className="text-xs text-muted-foreground">
              واریانت‌ها زیر همین کالا هستند؛ هر ردیف را جداگانه یا همه را یک‌جا به صف اضافه کنید.
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => addManyToQueue(items)}
              aria-label={`افزودن همهٔ تنوع‌های ${title} به صف چاپ`}
            >
              <ListPlus className="size-4" />
              افزودن همه
            </Button>
          </div>
          {items.map((item, index) => (
            <ResultRow
              key={item.variantId}
              item={item}
              index={index}
              queued={queuedIds.has(item.variantId)}
              onAdd={() => addToQueue(item)}
            />
          ))}
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}

export default function LabelSearchPanel(props: Props) {
  const { results, queuedIds, addToQueue, addManyToQueue } = props;
  const productGroups = useMemo(() => {
    const groups = new Map<string, LabelVariantRow[]>();
    for (const item of results) {
      const current = groups.get(item.productId) ?? [];
      if (!current.some((entry) => entry.variantId === item.variantId)) {
        groups.set(item.productId, [...current, item]);
      }
    }
    return Array.from(groups.entries());
  }, [results]);
  const pageCount = Math.ceil(props.total / props.pageSize);

  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="space-y-4">
        <h2 className="font-semibold">انتخاب کالا برای چاپ لیبل</h2>
        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="ps-9"
            aria-label="جستجوی کالا"
            value={props.query}
            onChange={(event) => props.setQuery(event.target.value)}
            placeholder="نام کالا، برند، SKU یا بارکد…"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Switch
              id="label-only-with-barcode"
              checked={props.onlyWithBarcode}
              onChange={(event) => props.setOnlyWithBarcode(event.target.checked)}
            />
            <Label htmlFor="label-only-with-barcode">فقط دارای بارکد</Label>
          </div>
          <div className="flex-1" />
          <Button
            size="sm"
            variant="outline"
            disabled={!results.length}
            onClick={() => addManyToQueue(results)}
          >
            <ListPlus className="size-4" />
            افزودن کالاهای این صفحه
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label="بارگذاری دوبارهٔ کالاها"
            onClick={props.refresh}
            disabled={props.isValidating}
          >
            <RefreshCw className={`size-4 ${props.isValidating ? 'animate-spin' : ''}`} />
          </Button>
        </div>

        {props.isLoading || props.isValidating ? (
          <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full w-1/3 animate-pulse rounded-full bg-primary" />
          </div>
        ) : null}
        {Boolean(props.error) ? (
          <Alert className="border-destructive/40 text-destructive">
            {(props.error as Error)?.message ?? 'خطا در دریافت کالاها.'}
          </Alert>
        ) : null}

        <p className="text-sm font-semibold text-muted-foreground">
          {fa(productGroups.length)} کالا و {fa(results.length)} واریانت در این صفحه · نتیجهٔ
          جست‌وجو: {fa(props.total)} کالا / {fa(props.variantTotal)} تنوع
        </p>

        <Accordion type="multiple" className="space-y-2 px-0.5" key={props.page}>
          {productGroups.map(([productId, items]) => (
            <ProductGroup
              key={`${productId}-${items.map((item) => item.variantId).join('-')}`}
              productId={productId}
              title={items[0].title}
              items={items}
              queuedIds={queuedIds}
              addToQueue={addToQueue}
              addManyToQueue={addManyToQueue}
            />
          ))}
        </Accordion>
        {!props.isLoading && !props.error && results.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            کالایی با این مشخصات پیدا نشد.
          </p>
        ) : null}
        {!props.isLoading && !props.error && results.length > 0 && productGroups.length === 0 ? (
          <Alert className="border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
            دادهٔ کالا دریافت شد اما گروه‌بندی قابل نمایش نیست. دوباره بارگذاری کنید.
          </Alert>
        ) : null}

        {pageCount > 1 ? (
          <nav aria-label="صفحه‌بندی کالاها" className="flex items-center justify-center gap-3">
            <Button
              size="sm"
              variant="outline"
              disabled={props.page <= 1 || props.isLoading || props.isValidating}
              onClick={() => props.setPage(props.page - 1)}
            >
              قبلی
            </Button>
            <span className="text-xs text-muted-foreground">
              صفحهٔ {fa(props.page)} از {fa(pageCount)}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={props.page >= pageCount || props.isLoading || props.isValidating}
              onClick={() => props.setPage(props.page + 1)}
            >
              بعدی
            </Button>
          </nav>
        ) : null}
      </div>
    </div>
  );
}
