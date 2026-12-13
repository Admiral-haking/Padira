import Link from 'next/link';
import { ArrowLeft, PackageSearch } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export default function EmptyState() {
  return (
    <Card className="border-dashed shadow-none">
      <CardContent className="flex flex-col items-center px-6 py-10 text-center">
        <div className="mb-4 grid size-12 place-items-center rounded-full bg-muted text-muted-foreground">
          <PackageSearch aria-hidden="true" className="size-6" />
        </div>
        <h2 className="text-lg font-bold">هنوز سفارشی ثبت نشده است</h2>
        <p className="mt-2 mb-5 max-w-md text-sm leading-6 text-muted-foreground">
          از فروشگاه بازدید کنید، محصول قنادی دلخواهتان را انتخاب کنید و اولین سفارش خود را ثبت کنید.
        </p>
        <Button asChild>
          <Link href="/store">شروع خرید<ArrowLeft aria-hidden="true" /></Link>
        </Button>
      </CardContent>
    </Card>
  );
}
