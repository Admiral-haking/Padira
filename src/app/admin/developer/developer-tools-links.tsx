'use client';

import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import type { developerProtectedPages } from '@/lib/developer-access';

export function DeveloperToolsLinks({ pages }: { pages: typeof developerProtectedPages }) {
  return (
    <div className="space-y-4">
      <Alert className="border-blue-500/30 bg-blue-500/5 text-foreground">
        صفحه های زیر از منوی عمومی ادمین حذف شده اند و فقط از این بخش باز می شوند.
      </Alert>
      <div className="overflow-hidden rounded-xl border">
        {pages.map((page, index) => (
          <div
            key={page.href}
            className={`flex min-w-0 flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center ${
              index > 0 ? 'border-t' : ''
            }`}
          >
            <div className="min-w-0">
              <p className="font-bold">{page.title}</p>
              <p className="break-all text-sm text-muted-foreground" dir="ltr">
                {page.href}
              </p>
            </div>
            <Button asChild variant="outline" className="shrink-0 max-sm:w-full">
              <Link href={page.href}>
                <ExternalLink aria-hidden="true" className="size-4" />
                نمایش
              </Link>
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
