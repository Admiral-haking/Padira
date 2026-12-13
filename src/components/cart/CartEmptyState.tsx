import Link from 'next/link';
import Image from 'next/image';
import { Store } from 'lucide-react';
import { PADIRA_FALLBACK_ASSETS } from '@/content/padira-demo-content';
import { Button } from '@/components/ui/button';

export function CartEmptyState() {
  return (
    <section className="rounded-2xl border border-dashed border-border p-8 text-center md:p-10">
      <Image
        src={PADIRA_FALLBACK_ASSETS.tools}
        alt=""
        width={190}
        height={190}
        unoptimized
        className="mx-auto mb-2 h-auto w-[min(60%,190px)] opacity-95"
      />
      <h2 className="mb-2 text-base font-bold text-muted-foreground">سبد خرید شما خالی است.</h2>
      <p className="mb-4 text-sm text-muted-foreground">
        محصولات مورد نظر خود را به سبد اضافه کنید.
      </p>
      <Button asChild size="lg" className="rounded-lg font-extrabold">
        <Link href="/store">
          <Store className="size-4" aria-hidden="true" />
          مشاهده محصولات
        </Link>
      </Button>
    </section>
  );
}
