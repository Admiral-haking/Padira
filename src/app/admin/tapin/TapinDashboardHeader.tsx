import Link from 'next/link';
import { memo } from 'react';
import { Button } from '@/components/ui/button';

type Props = { loading: boolean; syncFailures?: number; onSync: () => void; onRetry: () => void };

export const TapinDashboardHeader = memo(function TapinDashboardHeader({
  loading,
  syncFailures,
  onSync,
  onRetry,
}: Props) {
  return (
    <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
      <h1 className="text-2xl font-extrabold tracking-tight text-foreground">مدیریت تاپین</h1>
      <div className="flex flex-wrap gap-2">
        {[
          ['/admin/tapin/products', 'محصولات تاپین'],
          ['/admin/tapin/customers', 'مشتریان تاپین'],
          ['/admin/tapin/shops', 'فروشگاه‌ها'],
          ['/admin/tapin/history', 'تاریخچه کامل'],
        ].map(([href, label]) => (
          <Button key={href} asChild variant="outline">
            <Link href={href}>{label}</Link>
          </Button>
        ))}
        <Button disabled={loading} onClick={onSync}>
          همگام‌سازی اکنون
        </Button>
        <Button
          variant="outline"
          className="border-amber-500/40 text-amber-800 hover:bg-amber-500/10 dark:text-amber-200"
          disabled={loading || !syncFailures}
          onClick={onRetry}
        >
          تلاش دوباره / تطبیق خطاها
        </Button>
      </div>
    </header>
  );
});
