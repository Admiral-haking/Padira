import Image from 'next/image';
import { CalendarDays } from 'lucide-react';

import {
  PADIRA_DEMO_CATALOG_ENABLED,
  PADIRA_DEMO_CATEGORIES,
  PADIRA_DEMO_COPY,
  PADIRA_DEMO_PRODUCTS,
} from '@/content/padira-demo-content';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

const samplePrice = new Intl.NumberFormat('fa-IR');

export function DemoCategoryPreview() {
  if (!PADIRA_DEMO_CATALOG_ENABLED) return null;

  return (
    <section aria-labelledby="demo-categories-title" className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Badge variant="outline" className="border-primary/20 bg-primary/5 text-primary">
            پیش‌نمایش محلی
          </Badge>
          <h2 id="demo-categories-title" className="text-xl font-black tracking-tight sm:text-2xl">
            {PADIRA_DEMO_COPY.sections.categories}
          </h2>
        </div>
        <p className="max-w-xl text-sm leading-7 text-muted-foreground">
          این دسته‌بندی‌های نمونه فقط برای دیدن ظاهر فروشگاه در محیط توسعه هستند.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {PADIRA_DEMO_CATEGORIES.map((category) => (
          <Card
            key={category.slug}
            className="gap-0 overflow-hidden rounded-2xl border-border/70 bg-card p-0 shadow-none"
          >
            <div className="relative aspect-[4/3] overflow-hidden bg-muted/40">
              <Image
                src={category.imageSrc}
                alt={category.label}
                fill
                sizes="(max-width: 639px) 46vw, (max-width: 1023px) 23vw, 260px"
                className="object-cover"
              />
            </div>
            <CardContent className="space-y-2 p-3 sm:p-4">
              <h3 className="font-bold leading-6">{category.label}</h3>
              <p className="line-clamp-2 text-xs leading-6 text-muted-foreground sm:text-sm">
                {category.description}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}

export function DemoProductPreview() {
  if (!PADIRA_DEMO_CATALOG_ENABLED) return null;

  return (
    <section aria-labelledby="demo-products-title" className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Badge variant="outline" className="border-primary/20 bg-primary/5 text-primary">
            پیش‌نمایش محلی
          </Badge>
          <h2 id="demo-products-title" className="text-xl font-black tracking-tight sm:text-2xl">
            {PADIRA_DEMO_COPY.sections.demoProducts}
          </h2>
        </div>
        <p className="max-w-xl text-sm leading-7 text-muted-foreground">
          کالاها و قیمت‌های این بخش نمونه‌اند و امکان سفارش ندارند.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
        {PADIRA_DEMO_PRODUCTS.map((product) => (
          <Card
            key={product.id}
            className="gap-0 overflow-hidden rounded-2xl border-border/70 bg-card p-0 shadow-none"
          >
            <div className="relative aspect-square overflow-hidden bg-muted/40">
              <Image
                src={product.imageSrc}
                alt={product.title}
                fill
                sizes="(max-width: 639px) 46vw, (max-width: 1023px) 30vw, 180px"
                className="object-cover"
              />
              <Badge className="absolute right-2 top-2 border-0 bg-background/90 text-foreground shadow-sm">
                نمونه
              </Badge>
            </div>
            <CardContent className="flex min-h-32 flex-col gap-2 p-3">
              <h3 className="line-clamp-2 min-h-10 text-sm font-bold leading-5">{product.title}</h3>
              <p className="text-xs text-muted-foreground">{product.detail}</p>
              <p className="mt-auto text-xs leading-5 text-muted-foreground">
                قیمت نمونه
                <span className="mt-0.5 block text-sm font-extrabold text-foreground">
                  {samplePrice.format(product.samplePrice)} تومان
                </span>
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Alert className="border-primary/20 bg-primary/[0.035] text-foreground">
        <CalendarDays aria-hidden="true" className="size-4 text-primary" />
        <AlertTitle>جایگاه فروش مناسبتی</AlertTitle>
        <AlertDescription className="leading-7 text-muted-foreground">
          این بخش برای پیشنهادهای مناسبتی آماده است؛ مدیر فروشگاه بعداً عنوان و محصولات هر مناسبت را
          تکمیل می‌کند.
        </AlertDescription>
      </Alert>
    </section>
  );
}
