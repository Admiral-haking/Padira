'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

/** Convert Persian/Arabic-Indic digits to ASCII and keep only digits. */
function toLatinDigits(input: string): string {
  let out = '';
  for (const ch of input) {
    const c = ch.codePointAt(0)!;
    if (c >= 0x06f0 && c <= 0x06f9) out += String(c - 0x06f0);
    else if (c >= 0x0660 && c <= 0x0669) out += String(c - 0x0660);
    else if (ch >= '0' && ch <= '9') out += ch;
  }
  return out;
}

function PageJumpField({ pages, onJump }: { pages: number; onJump: (page: number) => void }) {
  const [jump, setJump] = useState('');

  function submit() {
    const digits = toLatinDigits(jump);
    if (!digits) return;
    const target = Math.min(Math.max(1, Math.floor(Number(digits))), Math.max(1, pages));
    onJump(target);
    setJump('');
  }

  return (
    <div className="flex items-center gap-2">
      <label className="whitespace-nowrap text-xs text-muted-foreground" htmlFor="page-jump">
        برو به صفحه:
      </label>
      <Input
        id="page-jump"
        className="h-9 w-16 px-2 text-center"
        value={jump}
        onChange={(event) => setJump(toLatinDigits(event.target.value))}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            submit();
          }
        }}
        placeholder={`۱-${pages.toLocaleString('fa-IR')}`}
        inputMode="numeric"
        dir="ltr"
      />
      <Button type="button" size="sm" variant="outline" onClick={submit}>
        برو
      </Button>
    </div>
  );
}

/** Standalone "jump to page" control used by custom list pagination. */
export function PageJumper({ pages, onJump }: { pages: number; onJump: (page: number) => void }) {
  if (!pages || pages <= 1) return null;
  return <PageJumpField pages={pages} onJump={onJump} />;
}

function getVisiblePages(page: number, pages: number): Array<number | 'ellipsis'> {
  if (pages <= 7) {
    return Array.from({ length: pages }, (_, index) => index + 1);
  }
  if (page <= 4) {
    return [1, 2, 3, 4, 5, 'ellipsis', pages];
  }
  if (page >= pages - 3) {
    return [1, 'ellipsis', pages - 4, pages - 3, pages - 2, pages - 1, pages];
  }
  return [1, 'ellipsis', page - 1, page, page + 1, 'ellipsis', pages];
}

export default function AppPagination({
  page,
  pages,
  onChange,
}: {
  pages: number;
  page: number;
  onChange?: (page: number) => unknown;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function hrefForPage(targetPage: number) {
    const target = Math.min(Math.max(1, Math.floor(targetPage)), Math.max(1, pages));
    const params = new URLSearchParams(searchParams?.toString());
    params.delete('add');
    if (target <= 1) params.delete('page');
    else params.set('page', target.toString());
    const query = params.toString();
    return query ? `${pathname}?${query}` : (pathname ?? '?');
  }

  function navigate(targetPage: number) {
    const target = Math.min(Math.max(1, Math.floor(targetPage)), Math.max(1, pages));
    if (onChange) return onChange(target);
    const params = new URLSearchParams(window.location.search);
    params.delete('add');
    if (target <= 1) params.delete('page');
    else params.set('page', target.toString());
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : (pathname ?? '?'));
  }

  function navigateFromClick(event: React.MouseEvent<HTMLAnchorElement>, targetPage: number) {
    event.preventDefault();
    navigate(targetPage);
  }

  const visiblePages = getVisiblePages(page, pages);

  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <Pagination className="mx-0 w-auto" aria-label="صفحه‌بندی">
        <PaginationContent className="flex-wrap">
          <PaginationItem>
            <PaginationPrevious
              href={hrefForPage(Math.max(1, page - 1))}
              aria-disabled={page <= 1}
              tabIndex={page <= 1 ? -1 : undefined}
              className={page <= 1 ? 'pointer-events-none opacity-50' : undefined}
              onClick={(event) => navigateFromClick(event, page - 1)}
            />
          </PaginationItem>
          {visiblePages.map((item, index) => (
            <PaginationItem key={`${item}-${index}`}>
              {item === 'ellipsis' ? (
                <PaginationEllipsis />
              ) : (
                <PaginationLink
                  href={hrefForPage(item)}
                  isActive={item === page}
                  aria-label={`صفحه ${item.toLocaleString('fa-IR')}`}
                  onClick={(event) => navigateFromClick(event, item)}
                >
                  {item.toLocaleString('fa-IR')}
                </PaginationLink>
              )}
            </PaginationItem>
          ))}
          <PaginationItem>
            <PaginationNext
              href={hrefForPage(Math.min(pages, page + 1))}
              aria-disabled={page >= pages}
              tabIndex={page >= pages ? -1 : undefined}
              className={page >= pages ? 'pointer-events-none opacity-50' : undefined}
              onClick={(event) => navigateFromClick(event, page + 1)}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>

      {pages > 1 ? (
        <div className="hidden items-center gap-2 md:flex">
          <PageJumpField pages={pages} onJump={navigate} />
          <span className="whitespace-nowrap text-xs text-muted-foreground">
            از {pages.toLocaleString('fa-IR')}
          </span>
        </div>
      ) : null}
    </div>
  );
}
