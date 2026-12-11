'use client';

import { Award, CalendarDays, CreditCard, Headset } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

import { Card } from '@/components/ui/card';

type ProductPolicyBoxProps = {
  /** Product-level guarantee text when available (falls back to اصالت کالا). */
  guarantee?: string;
  /** Lay the four items out in a single horizontal row on wide screens. */
  horizontal?: boolean;
};

type PolicyItem = {
  icon: LucideIcon;
  title: string;
  description: string;
};

/** Fixed return, warranty and support information for the product page. */
export default function ProductPolicyBox({ guarantee, horizontal = false }: ProductPolicyBoxProps) {
  const guaranteeText = guarantee?.trim();

  const items: PolicyItem[] = [
    {
      icon: CalendarDays,
      title: '۷ روز ضمانت بازگشت',
      description:
        'اگر کالا سالم و آسیب‌ندیده باشد، تا ۷ روز پس از تحویل امکان مرجوع کردن و بازگشت وجه وجود دارد.',
    },
    {
      icon: Award,
      title: guaranteeText ? 'گارانتی کالا' : 'اصالت و سلامت کالا',
      description:
        guaranteeText ??
        'کالا اصل و از منابع معتبر تأمین شده و پیش از ارسال از نظر سلامت بررسی می‌شود.',
    },
    {
      icon: CreditCard,
      title: 'پرداخت امن',
      description:
        'پرداخت از طریق درگاه امن بانکی انجام می‌شود و امکان پرداخت در محل نیز فراهم است.',
    },
    {
      icon: Headset,
      title: 'پشتیبانی پس از خرید',
      description:
        'در صورت مغایرت یا ایراد کالا، تیم پشتیبانی پیگیری تعویض یا مرجوعی را انجام می‌دهد.',
    },
  ];

  return (
    <Card
      role="region"
      aria-label="سیاست بازگشت و گارانتی"
      className="gap-3 rounded-xl border-accent/15 bg-gradient-to-br from-accent/[0.06] via-card to-card p-3 shadow-none sm:p-4"
    >
      <header className="space-y-1">
        <h2 className="text-[15px] font-bold md:text-[17px]">با خیال راحت خرید کنید</h2>
        <p className="text-xs leading-relaxed text-muted-foreground">
          اصالت، پرداخت و پشتیبانی سفارش شما نزد ما تضمین شده است.
        </p>
      </header>

      <div
        className={`grid gap-2 ${
          horizontal ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-4' : 'grid-cols-1 sm:grid-cols-2'
        }`}
      >
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <article
              key={item.title}
              className="flex min-h-[82px] items-start gap-2 rounded-lg border border-accent/10 bg-card p-2"
            >
              <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-md bg-accent/10 text-accent">
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold">{item.title}</h3>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted-foreground">
                  {item.description}
                </p>
              </div>
            </article>
          );
        })}
      </div>
    </Card>
  );
}
