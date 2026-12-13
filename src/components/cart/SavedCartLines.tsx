import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import type { CartLine } from '@/hooks/cart/useCart';
import CartLineItem from './CartLineItem';

type SavedCartLinesProps = { lines: CartLine[] };

export function SavedCartLines({ lines }: SavedCartLinesProps) {
  if (lines.length === 0) return null;
  return (
    <Accordion type="single" collapsible className="rounded-xl border border-border bg-muted/30">
      <AccordionItem value="saved-lines" className="border-0">
        <AccordionTrigger className="px-3 py-3 hover:no-underline md:px-4">
          <span className="flex flex-1 items-center justify-between gap-3">
            <span className="text-right">
              <span className="block text-sm font-extrabold">ذخیره‌شده برای بعد</span>
              <span className="mt-1 block text-xs text-muted-foreground">
                در مبلغ این سفارش حساب نمی‌شود
              </span>
            </span>
            <Badge variant="outline" className="rounded-lg">
              {lines.length} مورد
            </Badge>
          </span>
        </AccordionTrigger>
        <AccordionContent className="px-3 pb-3 md:px-4">
          <div className="space-y-2">
            {lines.map((line) => (
              <CartLineItem key={`saved-${line.variantId}`} line={line} mode="saved" />
            ))}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
