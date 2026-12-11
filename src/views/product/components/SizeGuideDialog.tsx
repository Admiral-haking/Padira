'use client';

import { Ruler, X } from 'lucide-react';

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

const PACK_ROWS: [string, string, string, string][] = [
  ['۱۰۰ گرم', 'تست دستور', 'پودرها', 'مصرف کم'],
  ['۲۵۰ گرم', 'مصرف خانگی', 'مواد اولیه', 'انتخاب روزمره'],
  ['۵۰۰ گرم', 'پخت مداوم', 'مواد اولیه', 'مناسب کارگاه کوچک'],
  ['۱ کیلوگرم', 'مصرف کارگاهی', 'مواد اولیه', 'صرفه‌جویی در خرید'],
];

const MEASURE_STEPS = [
  'اول مقدار موردنیاز دستور را از روی تعداد نفرات یا اندازه قالب مشخص کنید.',
  'برای مواد پودری، مقدار را با ترازو یا پیمانهٔ استاندارد اندازه بگیرید.',
  'اگر بین دو وزن مردد هستید، بستهٔ بزرگ‌تر را فقط در صورت مصرف نزدیک انتخاب کنید.',
  'پس از باز کردن، تاریخ و شرایط نگهداری درج‌شده روی بسته را رعایت کنید.',
];

type SizeGuideDialogProps = {
  open: boolean;
  onClose: () => void;
  sizeLabel?: string;
};

/** راهنمای انتخاب وزن، تعداد یا بسته‌بندی برای محصولات لوازم قنادی. */
export default function SizeGuideDialog({ open, onClose, sizeLabel }: SizeGuideDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <DialogOverlay />
      <DialogContent
        dir="rtl"
        aria-labelledby="size-guide-title"
        aria-describedby="size-guide-description"
        className="inset-x-3 max-h-[80dvh] max-w-[620px] overflow-y-auto rounded-2xl p-0 shadow-xl"
      >
        <header className="flex items-center justify-between gap-3 border-b border-border p-4">
          <div className="flex min-w-0 items-center gap-2">
            <Ruler aria-hidden="true" className="size-5 shrink-0 text-accent" />
            <DialogTitle id="size-guide-title" className="text-[15px] font-bold">
              راهنمای {sizeLabel ?? 'وزن و بسته‌بندی'}
            </DialogTitle>
          </div>
          <DialogClose
            aria-label="بستن راهنمای انتخاب مقدار"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X aria-hidden="true" className="size-5" />
          </DialogClose>
        </header>

        <div className="space-y-4 p-4">
          <DialogDescription id="size-guide-description">
            راهنمای انتخاب مقدار و بسته‌بندی محصولات لوازم قنادی.
          </DialogDescription>

          <section className="rounded-lg border border-accent/20 bg-accent/[0.06] p-3">
            <h3 className="mb-2 text-sm font-bold">چطور مقدار مناسب را انتخاب کنم؟</h3>
            <ol className="list-decimal space-y-1 pr-5 text-sm leading-relaxed text-muted-foreground">
              {MEASURE_STEPS.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </section>

          <div className="overflow-hidden rounded-lg border border-border">
            <Table aria-label="راهنمای انتخاب وزن و بسته‌بندی" className="min-w-[540px] text-xs">
              <TableHeader className="bg-muted/70">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="px-2 py-2 text-center text-foreground">
                    مقدار بسته
                  </TableHead>
                  <TableHead className="px-2 py-2 text-center text-foreground">
                    مناسب برای
                  </TableHead>
                  <TableHead className="px-2 py-2 text-center text-foreground">دسته</TableHead>
                  <TableHead className="px-2 py-2 text-center text-foreground">نکته</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {PACK_ROWS.map(([amount, use, category, note]) => (
                  <TableRow key={amount}>
                    <TableCell className="whitespace-nowrap px-2 py-2 text-center font-bold">
                      {amount}
                    </TableCell>
                    <TableCell className="whitespace-nowrap px-2 py-2 text-center">{use}</TableCell>
                    <TableCell className="whitespace-nowrap px-2 py-2 text-center">
                      {category}
                    </TableCell>
                    <TableCell className="whitespace-nowrap px-2 py-2 text-center">
                      {note}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <p className="text-xs leading-relaxed text-muted-foreground">
            مقدار دقیق مصرف به دستور، تعداد و نوع محصول بستگی دارد؛ مشخصات درج‌شده در صفحهٔ همان
            کالا اولویت دارد.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
