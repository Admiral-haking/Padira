import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { buildAdminMetadata } from '@/lib/admin-metadata';

export async function generateMetadata() {
  return buildAdminMetadata('نتیجه پرداخت تاپین');
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const value = (key: string) => (typeof params[key] === 'string' ? params[key] : '');
  const success = value('success') === '1';
  return (
    <div className="mx-auto w-full max-w-xl p-4 py-8 sm:px-6">
      <Card>
        <CardContent className="space-y-4">
            <h1 className="text-xl font-bold">نتیجه افزایش اعتبار تاپین</h1>
            <Alert
              role={success ? 'status' : 'alert'}
              className={
                success
                  ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-900 dark:text-emerald-100'
                  : 'border-destructive/30 bg-destructive/5 text-destructive'
              }
            >
              {value('message') || (success ? 'پرداخت با موفقیت ثبت شد.' : 'پرداخت تکمیل نشد.')}
            </Alert>
            {success && (
              <div className="space-y-2">
                <p>فروشگاه: {value('shopTitle') || '—'}</p>
                <p>
                  مبلغ: {(Number(value('amount')) / 10 || 0).toLocaleString('fa-IR')} تومان
                </p>
                <p>شناسه پرداخت: {value('tranId') || '—'}</p>
              </div>
            )}
            <Button asChild>
              <Link href="/admin/tapin">
              بازگشت و بررسی تراکنش‌ها
              </Link>
            </Button>
        </CardContent>
      </Card>
    </div>
  );
}
