import { SearchX } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <main
      dir="rtl"
      className="flex min-h-[65vh] items-center justify-center bg-background px-4 py-12 text-center text-foreground"
    >
      <Card className="w-full max-w-xl items-center gap-0 rounded-2xl border-border p-0 shadow-none">
        <CardHeader className="items-center gap-4 px-6 pb-3 pt-10 sm:px-10">
          <div className="grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary">
            <SearchX aria-hidden="true" className="size-7" />
          </div>
          <p className="text-sm font-extrabold tracking-wide text-primary">خطای ۴۰۴</p>
          <CardTitle className="text-2xl font-black sm:text-3xl">این صفحه پیدا نشد</CardTitle>
          <CardDescription className="max-w-md text-sm leading-7 sm:text-base">
            ممکن است آدرس تغییر کرده باشد. به خانه برگردید یا محصولات را ببینید.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex w-full flex-col justify-center gap-3 px-6 pb-10 pt-5 sm:w-auto sm:flex-row sm:px-10">
          <Button asChild size="lg">
            <Link href="/">برو به خانه</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/store">مشاهده فروشگاه</Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
