import { HelpCircle } from 'lucide-react';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

export type ProductFaqEntry = { question: string; answer: string };

type ProductFaqProps = {
  entries?: ProductFaqEntry[];
};

/**
 * Visible product FAQ accordion (backlog item 13). Reuses the same approved
 * question/answer pairs that already feed the schema.org FAQPage node, so the
 * on-page content and the structured data never diverge.
 */
export default function ProductFaq({ entries }: ProductFaqProps) {
  const items = (entries ?? []).filter((entry) => entry.question?.trim() && entry.answer?.trim());
  if (items.length === 0) return null;

  return (
    <section
      aria-labelledby="product-faq-title"
      className="mt-3 rounded-2xl border bg-card p-3 md:mt-4 md:p-4"
    >
      <div className="mb-3 flex items-center gap-2">
        <HelpCircle aria-hidden="true" className="size-5 shrink-0 text-primary" />
        <h2 id="product-faq-title" className="text-base font-bold md:text-lg">
          پرسش‌های پرتکرار درباره این کالا
        </h2>
      </div>

      <Accordion type="multiple" className="flex flex-col gap-2">
        {items.map((item, index) => (
          <AccordionItem
            key={item.question + '-' + index}
            value={'faq-' + index}
            className="rounded-xl border px-3 last:border sm:px-4"
          >
            <AccordionTrigger className="min-h-11 py-3 text-start font-bold hover:no-underline">
              {item.question}
            </AccordionTrigger>
            <AccordionContent className="pb-3 text-sm leading-7 text-muted-foreground">
              {item.answer}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
