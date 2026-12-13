'use client';

import Link from 'next/link';
import { ArrowRight, Calculator, TriangleAlert } from 'lucide-react';

import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardTitle } from '@/components/ui/card';
import { INVENTORY_GLOSSARY, type GlossaryTerm } from './inventory-glossary-data';

function GlossaryCard({ item }: { item: GlossaryTerm }) {
  return (
    <Card className="h-full gap-0 rounded-xl border-border p-4 shadow-none">
      <CardContent className="space-y-3 p-0">
        <CardTitle className="text-base font-extrabold">{item.term}</CardTitle>
        <p className="text-sm leading-7 text-muted-foreground">{item.short}</p>
        <p className="text-sm leading-8">{item.detail}</p>

        {item.formula ? (
          <div className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/[0.05] px-3 py-2">
            <Calculator aria-hidden="true" className="size-4 shrink-0 text-primary" />
            <p className="text-sm font-bold">{item.formula}</p>
          </div>
        ) : null}

        {item.pitfall ? (
          <div className="flex items-start gap-2 rounded-lg bg-warning/10 px-3 py-2">
            <TriangleAlert aria-hidden="true" className="mt-1 size-4 shrink-0 text-warning-foreground" />
            <p className="text-xs leading-6">{item.pitfall}</p>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

export default function InventoryGlossaryView() {
  return (
    <main className="container mx-auto max-w-6xl space-y-5 px-4 py-5 md:space-y-6 md:py-10">
      <section className="space-y-3 rounded-2xl bg-gradient-to-br from-primary to-slate-950 p-5 text-primary-foreground md:p-8">
        <Badge className="w-fit border-white/30 bg-white text-slate-900 hover:bg-white">
          مفاهیم موجودی
        </Badge>
        <h1 className="text-2xl font-extrabold leading-tight md:text-3xl">
          موجودی در این سیستم چطور شمرده می‌شود؟
        </h1>
        <p className="max-w-4xl text-sm leading-8 text-primary-foreground/85 md:text-base">
          اعدادی که در صفحه‌های ریسک موجودی، مقایسه موجودی و تاریخچه می‌بینید هرکدام معنی دقیق
          خودشان را دارند. این صفحه همان تعریف‌هایی است که tooltipهای پنل هم از آن استفاده
          می‌کنند.
        </p>
      </section>

      <Alert className="border-primary/20 bg-primary/[0.04] leading-8">
        قاعده‌ای که همه‌چیز از آن می‌آید:{' '}
        <strong>قابل فروش = موجودی اصلی − مجموع رزروها</strong>. هر جا این تساوی برقرار نباشد، یک
        خطای واقعی وجود دارد و آن ردیف نباید تا اصلاح، sync شود.
      </Alert>

      <section aria-label="تعریف مفاهیم موجودی" className="grid gap-3 md:grid-cols-2">
        {INVENTORY_GLOSSARY.map((item) => (
          <GlossaryCard key={item.term} item={item} />
        ))}
      </section>

      <nav aria-label="پیوندهای راهنمای موجودی" className="flex flex-wrap gap-2">
        <Button asChild variant="outline">
          <Link href="/admin/inventory-risk">ریسک موجودی</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/admin/inventory-comparison">مقایسه موجودی</Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href="/admin/help">
            <ArrowRight aria-hidden="true" />
            برگشت به آموزش پنل
          </Link>
        </Button>
      </nav>
    </main>
  );
}
