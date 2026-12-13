import Image from 'next/image';
import { CalendarDays, Clock3, RefreshCw } from 'lucide-react';

import { Badge } from '@/components/ui/badge';

type BlogPostHeroProps = {
  title: string;
  excerpt?: string | null;
  coverImageUrl?: string | null;
  categories: Array<{ id: string; name: string }>;
  publishedLabel: string | null;
  updatedLabel: string | null;
  readingMinutes: number;
};

export default function BlogPostHero({
  title,
  excerpt,
  coverImageUrl,
  categories,
  publishedLabel,
  updatedLabel,
  readingMinutes,
}: BlogPostHeroProps) {
  return (
    <header className="relative isolate overflow-hidden rounded-none bg-gradient-to-br from-[var(--padira-cherry)] to-[var(--padira-espresso)] text-white md:rounded-2xl">
      {coverImageUrl ? (
        <Image
          src={coverImageUrl}
          alt=""
          fill
          unoptimized
          sizes="100vw"
          className="object-cover opacity-30"
          priority
        />
      ) : null}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-foreground/10 via-foreground/55 to-foreground/90"
      />
      <div
        aria-hidden="true"
        className="absolute -end-24 -top-32 size-80 rounded-full border border-white/15"
      />

      <div className="relative mx-auto max-w-4xl space-y-4 px-4 py-8 sm:px-6 md:space-y-5 md:py-12">
        {categories.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {categories.map((category) => (
              <Badge
                key={category.id}
                variant="outline"
                className="border-white/30 bg-white/10 text-white"
              >
                {category.name}
              </Badge>
            ))}
          </div>
        ) : null}

        <h1 className="text-2xl font-extrabold leading-tight sm:text-3xl md:text-4xl">{title}</h1>
        {excerpt ? (
          <p className="max-w-3xl text-sm leading-7 text-white/85 md:text-base">{excerpt}</p>
        ) : null}

        <div className="flex flex-col gap-2 text-sm text-white/80 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-5">
          {publishedLabel ? (
            <span className="inline-flex items-center gap-2">
              <CalendarDays aria-hidden="true" className="size-4" />
              تاریخ انتشار: {publishedLabel}
            </span>
          ) : null}
          {updatedLabel ? (
            <span className="inline-flex items-center gap-2">
              <RefreshCw aria-hidden="true" className="size-4" />
              آخرین به‌روزرسانی: {updatedLabel}
            </span>
          ) : null}
          <span className="inline-flex items-center gap-2">
            <Clock3 aria-hidden="true" className="size-4" />
            حدود {readingMinutes.toLocaleString('fa-IR')} دقیقه مطالعه
          </span>
        </div>
      </div>
    </header>
  );
}
