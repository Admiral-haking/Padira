'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

import type { CategoryDocument } from '@/business/model-access/catalog/Category';
import { Button } from '@/components/ui/button';
import type { useMegaMenuController } from './mega-menu.mega-menu-controller';

type Model = ReturnType<typeof useMegaMenuController>;

function mediaSource(mediaId: unknown): string | null {
  const value = String(mediaId ?? '').trim();
  return value ? `/api/media/${value}` : null;
}

function CategoryThumb({ item, size = 28 }: { item: CategoryDocument; size?: number }) {
  const src = mediaSource(item.mediaId);

  return (
    <span
      className="relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-background text-xs font-bold text-muted-foreground"
      style={{ width: size, height: size }}
    >
      {src ? (
        <Image
          src={src}
          alt=""
          fill
          sizes={`${size}px`}
          loading="lazy"
          style={{ objectFit: 'contain', padding: 2 }}
        />
      ) : (
        item.name?.trim().charAt(0) || '•'
      )}
    </span>
  );
}

type FeaturedItem = { key: string; label: string; href: string };

function MegaMenuPanel({
  model,
  selectedRoot,
  promoMedia,
  featured,
}: {
  model: Model;
  selectedRoot: CategoryDocument | undefined;
  promoMedia: string | null;
  featured: FeaturedItem[];
}) {
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPortalTarget(document.body);
  }, []);

  useEffect(() => {
    if (!model.open || !portalTarget) return undefined;

    const panel = panelRef.current;
    if (!panel) return undefined;

    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const getFocusable = () =>
      Array.from(panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')).filter(
        (element) => element.getClientRects().length > 0,
      );
    const focusable = getFocusable();
    (focusable[0] ?? panel).focus({ preventScroll: true });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const current = getFocusable();
      if (current.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }

      const first = current[0];
      const last = current[current.length - 1];
      if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === panel)
      ) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    panel.addEventListener('keydown', handleKeyDown);
    return () => {
      panel.removeEventListener('keydown', handleKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [model.open, portalTarget]);

  if (!model.open || !portalTarget) return null;

  const { roots, selected, setSelected, subs, closeNow, cancelClose, scheduleClose } = model;

  return createPortal(
    <>
      <div
        aria-hidden="true"
        onMouseEnter={scheduleClose}
        onClick={closeNow}
        className="fixed inset-x-0 bottom-0 top-[var(--shell-top-offset,140px)] z-[1200] bg-black/[0.22]"
      />
      <div
        ref={panelRef}
        id="desktop-mega-menu-panel"
        role="dialog"
        aria-modal="false"
        aria-label="دسته‌بندی محصولات"
        tabIndex={-1}
        onMouseEnter={cancelClose}
        onMouseLeave={scheduleClose}
        className="fixed left-1/2 z-[1201] -translate-x-1/2 overflow-hidden rounded-2xl border border-border bg-background text-foreground shadow-[0_12px_36px_rgba(16,16,16,.14)] outline-none"
        style={{
          top: 'var(--shell-top-offset, 140px)',
          width: 'min(calc(100vw - 32px), 1280px)',
          height: 'min(500px, calc(100dvh - var(--shell-top-offset, 140px) - 10px))',
          maxHeight: 'min(500px, calc(100dvh - var(--shell-top-offset, 140px) - 10px))',
        }}
      >
        <div className="flex h-full flex-nowrap">
          <nav
            aria-label="دسته‌بندی‌های اصلی"
            className="w-44 shrink-0 overflow-y-auto border-e border-border bg-background p-2"
          >
            {roots.map((item, index) => {
              const isSelected = `${item._id}` === selected;
              return (
                <button
                  key={`${item._id}`}
                  type="button"
                  data-menu-focus={index === 0 ? 'first' : undefined}
                  aria-pressed={isSelected}
                  onMouseEnter={() => setSelected(`${item._id}`)}
                  onFocus={() => setSelected(`${item._id}`)}
                  onClick={() => setSelected(`${item._id}`)}
                  className={`mb-1 flex min-h-10 w-full items-center gap-2 border-b-2 px-2 py-1 text-start text-sm transition-colors hover:text-secondary ${isSelected ? 'border-secondary text-foreground' : 'border-transparent text-muted-foreground'}`}
                >
                  <CategoryThumb item={item} size={26} />
                  <span className="min-w-0 flex-1 truncate">{item.name}</span>
                </button>
              );
            })}
          </nav>

          <div className="h-full w-[190px] shrink-0 overflow-y-auto bg-muted px-5 py-2">
            {selectedRoot ? (
              <Link
                href={`/store/${selectedRoot.path}`}
                onClick={closeNow}
                className="flex min-h-10 w-full items-center justify-between text-xs text-muted-foreground underline"
              >
                همه محصولات {selectedRoot.name}
                <ChevronLeft size={13} aria-hidden="true" />
              </Link>
            ) : null}
            <div className="mt-1 flex flex-col gap-px">
              {subs.map((item) => (
                <Link
                  key={`${item._id}`}
                  href={`/store/${item.path}`}
                  onClick={closeNow}
                  className="flex min-h-11 w-full items-center justify-between gap-2 text-[13px] font-medium text-foreground hover:text-secondary"
                >
                  <span className="min-w-0">{item.name}</span>
                  <ChevronLeft size={12} aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>

          <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden p-3">
            {selectedRoot ? (
              <Link
                href={`/store/${selectedRoot.path}`}
                onClick={closeNow}
                className="relative flex h-[120px] w-full shrink-0 items-center overflow-hidden rounded-xl px-8 text-white min-[1536px]:px-12"
                style={{
                  background:
                    'linear-gradient(115deg, #111 0%, #1f1f1f 48%, rgba(165,42,42,.94) 100%)',
                }}
              >
                <div className="relative z-10 max-w-[58%]">
                  <p className="text-[13px] text-white/70">انتخاب‌های تازه پادیرا</p>
                  <p className="mt-1 text-xl font-extrabold min-[1536px]:text-2xl">
                    کالکشن {selectedRoot.name}
                  </p>
                  <p className="mt-2 text-xs text-white/80">
                    مشاهده همه مدل‌ها و زیر‌دسته‌های منتخب
                  </p>
                </div>
                <span className="absolute end-3 top-[-30px] size-[180px] overflow-hidden rounded-xl bg-white/10 min-[1536px]:end-8">
                  {promoMedia ? (
                    <Image
                      src={promoMedia}
                      alt=""
                      fill
                      sizes="180px"
                      loading="lazy"
                      style={{ objectFit: 'contain', padding: 18, opacity: 0.92 }}
                    />
                  ) : null}
                </span>
              </Link>
            ) : null}

            <div className="mt-auto flex min-h-[86px] items-end gap-4">
              <div className="min-w-0 flex-1 overflow-hidden">
                <div className="flex min-w-max gap-3">
                  {featured.map((item, index) => (
                    <Link
                      key={item.key}
                      href={item.href}
                      onClick={closeNow}
                      title={item.label}
                      className={`h-16 shrink-0 place-items-center overflow-hidden rounded-xl border border-border bg-background px-3 text-center text-[13px] font-bold leading-relaxed text-foreground ${index < 4 ? 'grid' : 'hidden min-[1536px]:grid'} w-24 min-[1536px]:w-28`}
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>
              <p className="w-[118px] shrink-0 text-lg font-extrabold leading-tight text-secondary">
                برندهای محبوب
              </p>
            </div>
          </div>
        </div>
      </div>
    </>,
    portalTarget,
  );
}

export function renderMegaMenu(model: Model) {
  const { brands, open, openNow, scheduleClose, roots, selected, subs } = model;
  const selectedRoot = roots.find((item) => `${item._id}` === selected) ?? roots[0];
  const promoMedia = selectedRoot ? mediaSource(selectedRoot.mediaId) : null;
  const featured = brands.length
    ? brands.slice(0, 7).map((brand) => ({
        key: brand.name,
        label: brand.name,
        href: `/search?q=${encodeURIComponent(brand.name)}`,
      }))
    : subs.slice(0, 7).map((item) => ({
        key: `${item._id}`,
        label: item.name,
        href: `/store/${item.path}`,
      }));

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        onClick={openNow}
        onMouseEnter={openNow}
        onFocus={openNow}
        onBlur={(event) => {
          const nextTarget = event.relatedTarget;
          const panel = document.getElementById('desktop-mega-menu-panel');
          if (nextTarget instanceof Node && panel?.contains(nextTarget)) return;
          scheduleClose();
        }}
        onMouseLeave={scheduleClose}
        id="mega-btn-md"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="desktop-mega-menu-panel"
        className="h-10 shrink-0 gap-2 px-3 text-[13px] font-medium text-foreground hover:bg-muted min-[1536px]:px-5"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width={22} height={22} viewBox="0 0 24 24">
          <path
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth={1.5}
            d="M4 7h3m13 0h-9m9 10h-3M4 17h9m-9-5h16"
          />
        </svg>
        دسته‌بندی کالاها
      </Button>
      <MegaMenuPanel
        model={model}
        selectedRoot={selectedRoot}
        promoMedia={promoMedia}
        featured={featured}
      />
    </>
  );
}
