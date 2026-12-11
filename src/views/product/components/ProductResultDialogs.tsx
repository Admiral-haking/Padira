'use client';

import { CheckCircle2 } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogTitle,
} from '@/components/ui/dialog';

type ProductResultDialogsProps = {
  showSuccess: boolean;
  onCloseSuccess: () => void;
};

export default function ProductResultDialogs({
  showSuccess,
  onCloseSuccess,
}: ProductResultDialogsProps) {
  return (
    <Dialog
      open={showSuccess}
      onOpenChange={(open) => {
        if (!open) onCloseSuccess();
      }}
    >
      <DialogOverlay className="bg-foreground/35" />
      <DialogContent
        aria-labelledby="add-to-cart-success-title"
        aria-describedby="add-to-cart-success-description"
        className="max-w-[410px] overflow-hidden rounded-2xl p-0 shadow-[0_12px_36px_rgba(16,16,16,.16)]"
      >
        <div className="flex flex-col items-center gap-2 p-5 text-center sm:p-6">
          <CheckCircle2 aria-hidden="true" className="size-12 text-success" />
          <DialogTitle id="add-to-cart-success-title" className="text-lg font-bold">
            محصول به سبد خرید اضافه شد
          </DialogTitle>
          <DialogDescription id="add-to-cart-success-description" className="leading-7">
            می‌توانید خرید را ادامه دهید یا کالاهای سبد را بررسی کنید.
          </DialogDescription>
        </div>
        <div className="flex flex-col-reverse gap-2 border-t bg-muted/30 p-4 sm:flex-row">
          <DialogClose asChild>
            <Button type="button" variant="outline" className="min-h-11 flex-1">
              ادامه خرید
            </Button>
          </DialogClose>
          <Button asChild className="min-h-11 flex-1">
            <Link href="/cart">مشاهده سبد خرید</Link>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
