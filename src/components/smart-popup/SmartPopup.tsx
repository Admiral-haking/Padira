'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import { X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogOverlay, DialogTitle } from '@/components/ui/dialog';
import type { SmartPopupConfig, SmartPopupStep } from '@/hooks/admin/site-settings/hooks';

type SmartPopupProps = {
  config?: SmartPopupConfig | null;
};

function normalizePages(pages?: string[]) {
  return (pages ?? []).map((page) => String(page ?? '').trim()).filter(Boolean);
}

function pageMatches(pathname: string, pages: string[]) {
  if (!pages.length) return true;
  return pages.some((pattern) => {
    if (pattern === '*') return true;
    if (pattern.endsWith('/*')) {
      const prefix = pattern.slice(0, -1);
      return pathname.startsWith(prefix);
    }
    return pathname === pattern;
  });
}

function normalizeSteps(steps?: SmartPopupStep[]) {
  return (steps ?? []).filter((step) => {
    return Boolean(step?.title?.trim() || step?.body?.trim() || step?.imageUrl?.trim());
  });
}

export default function SmartPopup({ config }: SmartPopupProps) {
  const pathname = usePathname() || '/';
  const [open, setOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  const steps = useMemo(() => normalizeSteps(config?.steps), [config?.steps]);
  const pages = useMemo(() => normalizePages(config?.pages), [config?.pages]);
  const storageKey = `smart-popup:${config?.version || '1'}`;
  const currentStep = steps[stepIndex];
  const dialogTitleId = useId();

  useEffect(() => {
    if (!config?.enabled || !steps.length || !pageMatches(pathname, pages)) {
      setOpen(false);
      return;
    }

    if (config.showOnce !== false && window.localStorage.getItem(storageKey) === '1') {
      setOpen(false);
      return;
    }

    const timer = window.setTimeout(
      () => {
        setStepIndex(0);
        setOpen(true);
      },
      Math.max(0, Number(config.delayMs ?? 1200)),
    );

    return () => window.clearTimeout(timer);
  }, [
    config?.enabled,
    config?.showOnce,
    config?.delayMs,
    pages,
    pathname,
    steps.length,
    storageKey,
  ]);

  function closePopup() {
    if (config?.showOnce !== false) {
      window.localStorage.setItem(storageKey, '1');
    }
    setOpen(false);
  }

  if (!config?.enabled || !currentStep) return null;

  const imageUrl = currentStep.imageUrl?.trim();
  const progress = Math.round(((stepIndex + 1) / steps.length) * 100);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) setOpen(true);
        else closePopup();
      }}
    >
      <DialogOverlay className="bg-foreground/35" />
      <DialogContent
        aria-labelledby={dialogTitleId}
        className="bottom-[66px] top-auto mx-0 max-h-[calc(100dvh-6.5rem)] w-[calc(100%-2rem)] max-w-[380px] translate-y-0 overflow-hidden rounded-xl border border-border bg-card p-0 text-card-foreground shadow-xl sm:inset-x-auto sm:end-6 sm:bottom-4 sm:max-h-[calc(100dvh-3rem)] sm:w-[380px]"
      >
        <div className="relative bg-card">
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label="بستن پیشنهاد"
            onClick={closePopup}
            className="absolute end-2 top-2 z-10 size-11 rounded-full border bg-card/95 shadow-sm hover:bg-card"
          >
            <X aria-hidden="true" className="size-5" />
          </Button>

          {imageUrl ? (
            <img
              src={imageUrl}
              alt={currentStep.title || 'پیشنهاد پادیرا'}
              className="h-36 w-full bg-muted object-contain p-3 sm:h-[170px] sm:p-4"
            />
          ) : null}

          <div className="space-y-3 px-4 py-4">
            {steps.length > 1 ? (
              <div
                role="progressbar"
                aria-label="پیشرفت مراحل پیشنهاد"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress}
                className="h-1 overflow-hidden rounded-full bg-muted"
              >
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-300"
                  style={{ width: String(progress) + '%' }}
                />
              </div>
            ) : null}

            <div className="space-y-1.5">
              <DialogTitle id={dialogTitleId} className="text-base font-bold">
                {currentStep.title || 'پیشنهاد ویژهٔ پادیرا'}
              </DialogTitle>
              {currentStep.body ? (
                <p className="whitespace-pre-line text-[13px] leading-7 text-muted-foreground">
                  {currentStep.body}
                </p>
              ) : null}
            </div>

            <div className="flex min-w-0 gap-2">
              {currentStep.actionHref?.trim() && currentStep.actionLabel ? (
                <Button asChild className="min-h-11 min-w-0 flex-1 font-bold">
                  <a href={currentStep.actionHref.trim()} onClick={closePopup}>
                    <span className="truncate">{currentStep.actionLabel}</span>
                  </a>
                </Button>
              ) : null}

              {stepIndex >= steps.length - 1 ? (
                <Button
                  type="button"
                  variant={currentStep.actionHref?.trim() ? 'outline' : 'default'}
                  onClick={closePopup}
                  className="min-h-11 min-w-0 flex-1 font-bold"
                >
                  بستن
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={() => setStepIndex((current) => current + 1)}
                  className="min-h-11 min-w-0 flex-1 font-bold"
                >
                  مرحلهٔ بعد
                </Button>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
