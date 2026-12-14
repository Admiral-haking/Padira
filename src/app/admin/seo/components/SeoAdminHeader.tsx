'use client';

import { LoaderCircle, RefreshCw, Sparkles, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function SeoAdminHeader({
  loading,
  busy,
  onLoad,
  onAction,
  onFullAutomation,
}: {
  loading: boolean;
  busy: string | null;
  onLoad: () => void;
  onAction: (key: string, url: string, body?: unknown) => void;
  onFullAutomation: () => void;
}) {
  return (
    <header className="flex flex-col justify-between gap-5 md:flex-row">
      <div className="min-w-0">
        <h1 className="text-2xl font-black sm:text-3xl">موتور سئوی خودکار</h1>
        <p className="mt-2 max-w-3xl text-sm leading-7 text-muted-foreground">
          بهینه‌سازی خودکار متادیتا و داده ساختاریافته با DeepSeek و کلمات کلیدی ترند — اعمال خودکار
          با امکان بازگردانی. نقش ادمین فقط مانیتورینگ است.
        </p>
      </div>
      <div className="flex flex-wrap items-start gap-2 md:max-w-[760px] md:justify-end">
        <Button variant="outline" className="h-9" onClick={onLoad} disabled={loading}>
          {loading ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : (
            <RefreshCw aria-hidden="true" className="size-4" />
          )}
          بروزرسانی
        </Button>
        <Button
          variant="outline"
          onClick={() => onAction('google', '/api/admin/seo/automation', { action: 'sync_google' })}
          disabled={busy !== null}
        >
          {busy === 'google' ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : null}
          دریافت داده گوگل
        </Button>
        <Button
          variant="outline"
          onClick={() => onAction('inspect', '/api/admin/seo/automation', { action: 'inspect' })}
          disabled={busy !== null}
        >
          {busy === 'inspect' ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : null}
          بررسی ایندکس
        </Button>
        <Button
          variant="outline"
          onClick={() => onAction('sitemap', '/api/admin/seo/automation', { action: 'sitemap' })}
          disabled={busy !== null}
        >
          {busy === 'sitemap' ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : null}
          ارسال sitemap
        </Button>
        <Button
          variant="outline"
          onClick={() => onAction('trends', '/api/admin/seo/keywords')}
          disabled={busy !== null}
        >
          {busy === 'trends' ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : (
            <TrendingUp aria-hidden="true" className="size-4" />
          )}
          بروزرسانی ترندها
        </Button>
        <Button
          variant="default"
          onClick={() => onAction('run', '/api/admin/seo/run', { batchSize: 30 })}
          disabled={busy !== null}
        >
          {busy === 'run' ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : (
            <Sparkles aria-hidden="true" className="size-4" />
          )}
          اجرای بهینه‌سازی
        </Button>
        <Button
          variant="default"
          className="bg-emerald-700 text-white hover:bg-emerald-800"
          onClick={onFullAutomation}
          disabled={busy !== null}
        >
          {busy === 'full' ? (
            <>
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
              در حال اجرا…
            </>
          ) : (
            'اتوماسیون کامل'
          )}
        </Button>
        <Button
          variant="outline"
          onClick={() => onAction('suggest', '/api/admin/seo/suggestions', { batchSize: 8 })}
          disabled={busy !== null}
        >
          {busy === 'suggest' ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : null}
          تولید پیشنهاد متن
        </Button>
        <Button
          variant="outline"
          onClick={() => onAction('landing', '/api/admin/seo/landing', { limit: 3 })}
          disabled={busy !== null}
        >
          {busy === 'landing' ? (
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          ) : null}
          ساخت صفحه فرود
        </Button>
      </div>
    </header>
  );
}
