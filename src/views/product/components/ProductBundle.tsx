'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import Image from 'next/image';
import Link from 'next/link';
import { CircleCheck, LoaderCircle, ShoppingCart, Tag } from 'lucide-react';
import { toast } from 'sonner';

import { Alert } from '@/components/ui/alert';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import CurrencyMark from '@/components/product/currency-mark';
import { useCart } from '@/hooks/cart/useCart';
import type { UpsellProduct, UpsellProductResponse } from '@/components/cart/cart-page-types';
import { PRICE_FORMATTER, formatPrice } from '@/components/cart/cart-page-helpers';

const BUNDLE_IMAGE_FALLBACK = '/posters/padira-category-tools.svg';

function BundleItemRow({
  item,
  selected,
  onToggle,
}: {
  item: UpsellProduct;
  selected: boolean;
  onToggle: (itemId: string) => void;
}) {
  return (
    <article
      className={cn(
        'flex flex-col gap-3 rounded-xl border p-3 sm:flex-row sm:items-center',
        selected ? 'border-accent/30 bg-accent/[0.06]' : 'border-border bg-card',
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Checkbox
          checked={selected}
          onChange={() => onToggle(item.id)}
          aria-label={'انتخاب ' + item.title}
          className="size-5 shrink-0 accent-primary"
        />
        <div className="relative size-[68px] shrink-0 overflow-hidden rounded-xl bg-muted/70">
          <Image
            src={item.imageUrl || BUNDLE_IMAGE_FALLBACK}
            alt={item.title}
            fill
            sizes="68px"
            className="object-contain p-1.5"
          />
        </div>
        <div className="min-w-0 flex-1">
          <Link
            href={'/product/' + item.slug}
            className="block truncate font-bold text-foreground no-underline hover:text-accent"
          >
            {item.title}
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1 font-extrabold">
              {PRICE_FORMATTER.format(Math.max(0, Math.floor(item.finalPrice)))}
              <CurrencyMark size={17} />
            </span>
            {item.originalPrice && item.originalPrice > item.finalPrice ? (
              <span className="text-sm text-muted-foreground line-through">
                {formatPrice(item.originalPrice)}
              </span>
            ) : null}
          </div>
        </div>
      </div>
      <Button asChild variant="outline" size="sm" className="min-h-11 rounded-full font-extrabold">
        <Link href={'/product/' + item.slug}>مشاهده</Link>
      </Button>
    </article>
  );
}

function BundleSummary({
  selectedCount,
  totalFinal,
  totalSavings,
  onAdd,
}: {
  selectedCount: number;
  totalFinal: number;
  totalSavings: number;
  onAdd: () => void;
}) {
  if (selectedCount === 0) {
    return (
      <Alert className="border-accent/20 bg-accent/[0.06] text-foreground">
        برای ساخت باندل، حداقل یک کالای مکمل را انتخاب کنید.
      </Alert>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col justify-between gap-2 sm:flex-row">
        <div className="flex items-center gap-2">
          <CircleCheck aria-hidden="true" className="size-4 text-success" />
          <p className="text-sm text-foreground">
            {selectedCount} کالا برای افزودن گروهی انتخاب شده است.
          </p>
        </div>
        {totalSavings > 0 ? (
          <div className="flex items-center gap-2 text-destructive">
            <Tag aria-hidden="true" className="size-4" />
            <p className="text-sm font-bold">صرفه‌جویی: {formatPrice(totalSavings)}</p>
          </div>
        ) : null}
      </div>

      <div className="flex flex-col items-stretch justify-between gap-3 rounded-xl border border-accent/15 bg-accent/[0.08] p-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs text-muted-foreground">جمع باندل</p>
          <strong className="mt-1 flex items-center gap-1 text-lg font-black">
            {PRICE_FORMATTER.format(Math.max(0, Math.floor(totalFinal)))}
            <CurrencyMark size={19} />
          </strong>
        </div>
        <Button
          type="button"
          size="lg"
          onClick={onAdd}
          className="min-h-11 rounded-full px-6 font-extrabold"
        >
          <ShoppingCart aria-hidden="true" className="size-4" />
          افزودن باندل به سبد
        </Button>
      </div>
    </div>
  );
}

export default function ProductBundle({ productId }: { productId: string }) {
  const { addFixedLine, addPerUnitLine } = useCart();
  const [items, setItems] = useState<UpsellProduct[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const impressionLogged = useRef<Set<string>>(new Set());

  useEffect(() => {
    let active = true;
    setLoading(true);
    axios
      .get<UpsellProductResponse>(
        '/api/cart/suggestions?limit=4&cart=' + encodeURIComponent(productId),
        {
          headers: { 'Cache-Control': 'no-store' },
        },
      )
      .then((response) => response.data)
      .then((data) => {
        if (!active) return;
        const nextItems = Array.isArray(data?.products)
          ? data.products.filter((item) => item?.id !== productId && item?.inStock !== false)
          : [];
        setItems(nextItems);
        setSelectedIds(nextItems.slice(0, 2).map((item) => item.id));

        const freshImpressions = nextItems.filter((item) => !impressionLogged.current.has(item.id));
        freshImpressions.forEach((item) => impressionLogged.current.add(item.id));
        if (freshImpressions.length > 0) {
          void axios.post('/api/cart/suggestions/events', {
            events: freshImpressions.map((item) => ({
              source: 'pdp',
              event: 'impression',
              algo: item.algo ?? 'curated',
              productId: item.id,
              contextProductIds: [productId],
            })),
          });
        }
      })
      .catch(() => {
        if (active) {
          setItems([]);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [productId]);

  const selectedItems = useMemo(
    () => items.filter((item) => selectedIds.includes(item.id)),
    [items, selectedIds],
  );

  const totalOriginal = selectedItems.reduce(
    (sum, item) => sum + (item.originalPrice ?? item.finalPrice),
    0,
  );
  const totalFinal = selectedItems.reduce((sum, item) => sum + item.finalPrice, 0);
  const totalSavings = Math.max(0, totalOriginal - totalFinal);

  function toggleItem(itemId: string) {
    setSelectedIds((current) =>
      current.includes(itemId) ? current.filter((id) => id !== itemId) : [...current, itemId],
    );
  }

  function addBundleToCart() {
    if (selectedItems.length === 0) {
      toast.error('حداقل یک کالای مکمل را انتخاب کنید.');
      return;
    }

    selectedItems.forEach((item) => {
      if (item.line.priceModel === 'per_unit') {
        addPerUnitLine(item.line, item.line.requestedQty ?? 1, item.line.requestedUnit);
      } else {
        addFixedLine(item.line, item.line.qty ?? 1);
      }
    });

    void axios.post('/api/cart/suggestions/events', {
      events: selectedItems.map((item) => ({
        source: 'pdp',
        event: 'add',
        algo: item.algo ?? 'curated',
        productId: item.id,
        contextProductIds: [productId],
      })),
    });

    toast.success(selectedItems.length + ' کالای مکمل به سبد اضافه شد.');
  }

  if (loading) {
    return (
      <Card className="gap-0 rounded-xl p-3 shadow-none">
        <CardContent className="flex justify-center py-5">
          <LoaderCircle aria-label="در حال بارگذاری پیشنهادها" className="size-7 animate-spin" />
        </CardContent>
      </Card>
    );
  }

  if (items.length === 0) return null;

  return (
    <Accordion
      type="single"
      collapsible
      className="rounded-xl border border-accent/15 bg-gradient-to-b from-card to-accent/[0.03]"
    >
      <AccordionItem value="product-bundle" className="border-0">
        <AccordionTrigger className="min-h-[60px] px-4 py-3 text-start hover:no-underline md:px-5">
          <span className="flex min-w-0 flex-col gap-1">
            <span className="text-[15px] font-extrabold">خرید مکمل پیشنهادی</span>
            <span className="text-xs font-normal text-muted-foreground">
              پیشنهادهای جانبی را فقط در صورت نیاز باز کنید تا تمرکز صفحه روی خرید اصلی بماند.
            </span>
          </span>
        </AccordionTrigger>
        <AccordionContent className="px-4 pb-4 md:px-5">
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">
              این کالاها معمولاً همراه همین محصول خرید می‌شوند و می‌توانید یکجا به سبد اضافه کنید.
            </p>

            <div className="flex flex-col gap-3">
              {items.map((item) => (
                <BundleItemRow
                  key={item.id}
                  item={item}
                  selected={selectedIds.includes(item.id)}
                  onToggle={toggleItem}
                />
              ))}
            </div>

            <Separator />

            <BundleSummary
              selectedCount={selectedItems.length}
              totalFinal={totalFinal}
              totalSavings={totalSavings}
              onAdd={addBundleToCart}
            />
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
