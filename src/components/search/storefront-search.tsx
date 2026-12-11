'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Search, TrendingUp, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogOverlay, DialogTitle } from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import OptimizedImage from '@/components/image';
import { PADIRA_DEMO_COPY } from '@/content/padira-demo-content';
import SearchBox from './index';

const HISTORY_KEY = 'storefront-search-history';
const POPULAR_SEARCHES = PADIRA_DEMO_COPY.search.popular;

function readHistory(): string[] {
  try {
    const value = JSON.parse(window.localStorage.getItem(HISTORY_KEY) || '[]');
    return Array.isArray(value) ? value.filter((item) => typeof item === 'string').slice(0, 5) : [];
  } catch {
    return [];
  }
}

export type StorefrontSearchPromo = {
  src: string;
  href?: string;
  alt?: string;
};

export default function StorefrontSearch({
  placeholder,
  promo,
}: {
  placeholder?: string;
  promo?: StorefrontSearchPromo;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState<string[]>([]);

  useEffect(() => {
    if (open) setHistory(readHistory());
  }, [open]);

  function search(value: string) {
    const query = value.trim();
    if (query) {
      const next = [query, ...history.filter((item) => item !== query)].slice(0, 5);
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      setHistory(next);
    }
    setOpen(false);
    router.push(query ? `/search?q=${encodeURIComponent(query)}` : '/search');
  }

  return (
    <>
      <Button
        type="button"
        aria-label="باز کردن جست‌وجوی فروشگاه"
        onClick={() => setOpen(true)}
        variant="outline"
        className="h-11 w-full max-w-[632px] justify-start gap-2 rounded-lg border-transparent bg-muted px-4 text-start text-muted-foreground shadow-none hover:bg-muted/70 hover:text-muted-foreground"
      >
        <Search aria-hidden="true" className="size-[21px] opacity-65" />
        <span className="text-sm text-muted-foreground">{placeholder || 'جست‌وجو...'}</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogOverlay className="bg-black/35 backdrop-blur-[2px]" />
        <DialogContent
          aria-labelledby="storefront-search-title"
          className="fixed inset-x-3 bottom-[calc(64px+env(safe-area-inset-bottom))] top-auto z-50 mx-auto h-[min(64dvh,480px)] max-h-[calc(100dvh-24px)] w-[calc(100vw-24px)] max-w-[880px] translate-y-0 overflow-hidden rounded-xl border bg-card p-0 text-card-foreground shadow-xl sm:inset-x-5 sm:bottom-auto sm:top-1/2 sm:h-[400px] sm:-translate-y-1/2"
        >
          <div className="flex h-full min-h-0 flex-col">
            <header className="flex shrink-0 items-center gap-2 bg-background px-3 py-2 sm:px-4">
              <DialogTitle id="storefront-search-title" className="sr-only">
                جست‌وجوی فروشگاه
              </DialogTitle>
              <SearchBox
                onSearch={search}
                suggest
                containerClassName="max-w-none flex-1"
                className="h-11"
                autoFocus
                placeholder={placeholder || 'جست‌وجوی کالا، برند یا دسته‌بندی...'}
              />
              <Button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="بستن جست‌وجو"
                title="بستن جست‌وجو"
                variant="outline"
                size="icon"
                className="h-11 w-11 shrink-0 rounded-lg"
              >
                <X aria-hidden="true" />
              </Button>
            </header>

            <SearchPromoBanner promo={promo} onClose={() => setOpen(false)} />
            <Separator className="mx-3 mt-1 w-auto sm:mx-4" />
            <SearchSuggestions
              history={history}
              search={search}
              onClear={() => {
                window.localStorage.removeItem(HISTORY_KEY);
                setHistory([]);
              }}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function SearchPromoBanner({
  promo,
  onClose,
}: {
  promo?: StorefrontSearchPromo;
  onClose: () => void;
}) {
  return (
    <Link
      href={promo?.href || '/store'}
      onClick={onClose}
      aria-label={promo?.alt || 'مشاهده پیشنهادهای فروشگاه'}
      className="relative mx-3 hidden h-12 shrink-0 overflow-hidden rounded-lg border bg-muted sm:mx-4 sm:block"
    >
      {promo ? (
        <>
          <OptimizedImage
            src={promo.src}
            alt={promo.alt || ''}
            fill
            sizes="(max-width: 1023px) calc(100vw - 32px), 880px"
            containerStyle={{ backgroundColor: 'var(--muted)' }}
            style={{ objectFit: 'contain', opacity: 0.72, filter: 'saturate(.9)' }}
          />
          <div className="absolute inset-0 flex items-center bg-black/35 px-5 text-sm font-bold text-white [background:linear-gradient(90deg,rgba(16,16,16,.78),rgba(16,16,16,.12)_62%,rgba(16,16,16,.5))]">
            پیشنهاد ویژه پادیرا
          </div>
        </>
      ) : (
        <div className="flex h-full items-center px-5 text-sm font-bold">انتخاب تازه از پادیرا</div>
      )}
    </Link>
  );
}

function SearchSuggestions({
  history,
  search,
  onClear,
}: {
  history: string[];
  search: (value: string) => void;
  onClear: () => void;
}) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4">
      {history.length > 0 ? (
        <section className="mb-5 grid gap-2">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">جست‌وجوهای قبلی</h2>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onClear}
              className="min-h-10 text-muted-foreground"
            >
              پاک کردن
            </Button>
          </div>
          <div className="flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {history.map((item) => (
              <Button
                key={item}
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => search(item)}
                className="h-[34px] shrink-0 rounded-full text-xs font-semibold lg:text-[13px]"
              >
                {item}
              </Button>
            ))}
          </div>
        </section>
      ) : null}

      <section className="grid gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp aria-hidden="true" className="size-5 text-secondary" />
          <h2 className="text-sm font-semibold">جست‌وجوهای محبوب</h2>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {POPULAR_SEARCHES.map((item) => (
            <Button
              key={item}
              type="button"
              size="sm"
              variant="outline"
              onClick={() => search(item)}
              className="h-[34px] shrink-0 rounded-full bg-background text-xs font-semibold hover:bg-muted lg:text-[13px]"
            >
              {item}
            </Button>
          ))}
        </div>
      </section>
    </div>
  );
}
