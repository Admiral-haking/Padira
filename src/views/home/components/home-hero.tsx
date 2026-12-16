import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PADIRA_DEMO_COPY } from '@/content/padira-demo-content';

/** A readable shop label over the operator-managed hero artwork. */
export default function HomeHero({ children }: { children: ReactNode }) {
  return (
    <section
      aria-labelledby="padira-home-hero-title"
      className="relative isolate w-full overflow-hidden bg-secondary"
    >
      {children}
      <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-end p-2.5 sm:p-5 md:p-7">
        <Card className="pointer-events-auto w-[min(74%,25rem)] gap-1 rounded-none border-0 bg-background/95 p-2.5 text-foreground shadow-none sm:w-[min(58%,30rem)] sm:gap-3 sm:p-5 md:w-[min(47%,34rem)] md:gap-4 md:p-7">
          <Badge
            variant="secondary"
            className="rounded-none px-2 py-0.5 text-[9px] sm:px-2.5 sm:py-1 sm:text-xs"
          >
            فروشگاه لوازم قنادی پادیرا
          </Badge>
          <h1
            id="padira-home-hero-title"
            className="max-w-[14ch] text-lg leading-6 font-black tracking-tight sm:text-3xl sm:leading-tight md:text-4xl md:leading-[1.3]"
          >
            {PADIRA_DEMO_COPY.hero.title}
          </h1>
          <p className="max-w-[36ch] text-[10px] leading-4 text-muted-foreground sm:text-sm sm:leading-6">
            {PADIRA_DEMO_COPY.hero.description}
          </p>
          <Button
            asChild
            className="h-8 w-fit rounded-none px-3 text-[11px] font-bold sm:h-11 sm:px-5 sm:text-sm"
          >
            <Link href="/store" style={{ color: 'var(--primary-foreground)' }}>
              {PADIRA_DEMO_COPY.hero.action}
              <ArrowLeft aria-hidden="true" />
            </Link>
          </Button>
          <p className="text-[9px] font-medium text-muted-foreground sm:text-xs">
            مواد اولیه <span aria-hidden="true">·</span> قالب <span aria-hidden="true">·</span>{' '}
            ابزار <span aria-hidden="true">·</span> تزئین
          </p>
        </Card>
      </div>
    </section>
  );
}
