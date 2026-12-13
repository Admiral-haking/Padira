'use client';

import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import SearchBox from '@/components/search';

import type { BlogCategoryItem } from '../data';

const DEFAULT_HERO_TITLE = 'دانش و نکته‌های کاربردی برای قنادی';
const DEFAULT_HERO_SUBTITLE =
  'از انتخاب مواد اولیه تا تکنیک‌های پخت و تزئین، ایده‌هایی برای خانه و کارگاه قنادی.';

type BlogHeroProps = {
  searchTerm: string;
  selectedCategory: BlogCategoryItem | null;
  total: number;
  allCount: number;
  heroTitle?: string | null;
  heroSubtitle?: string | null;
  title?: string;
};

export default function BlogHero({
  searchTerm,
  selectedCategory,
  total,
  allCount,
  heroTitle,
  heroSubtitle,
  title,
}: BlogHeroProps) {
  const sanitizedTitle = typeof heroTitle === 'string' ? heroTitle.trim() : '';
  const sanitizedSubtitle = typeof heroSubtitle === 'string' ? heroSubtitle.trim() : '';
  const headline = sanitizedTitle || DEFAULT_HERO_TITLE;
  const baseSubtitle = sanitizedSubtitle || DEFAULT_HERO_SUBTITLE;
  const subtitle = selectedCategory ? 'در حال مرور ' + selectedCategory.name : baseSubtitle;
  const storeName = title?.trim() || 'پادیرا';

  return (
    <section className="relative overflow-hidden rounded-2xl border border-border bg-card px-4 py-6 text-foreground sm:px-6 md:px-8 md:py-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -end-20 -top-24 size-64 rounded-full bg-warning/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 start-1/3 size-72 rounded-full bg-accent/10 blur-3xl"
      />

      <div className="relative space-y-5 md:space-y-7">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="shrink-0 text-xs font-bold tracking-wider text-muted-foreground">
              مجلهٔ {storeName}
            </span>
            <Separator className="flex-1" />
          </div>
          <h1 className="max-w-3xl text-2xl font-extrabold leading-snug md:text-4xl">{headline}</h1>
          <p className="max-w-2xl text-sm leading-7 text-muted-foreground">{subtitle}</p>
        </div>

        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <SearchBox
            onSearchUrl="/blog"
            initialQuery={searchTerm}
            preserveQueryParams
            placeholder="دنبال چه راهنمایی می‌گردید؟"
            containerClassName="max-w-none md:max-w-[420px]"
            className="border border-border bg-background text-foreground placeholder:text-muted-foreground hover:bg-background focus-visible:bg-background"
          />
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="bg-muted px-3 py-1 text-foreground">
              {allCount.toLocaleString('fa-IR')} مقاله
            </Badge>
            <span className="text-sm text-muted-foreground">
              {total === allCount
                ? 'همهٔ مقاله‌ها نمایش داده می‌شوند'
                : total.toLocaleString('fa-IR') + ' نتیجه پیدا شد'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
