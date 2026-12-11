'use client';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Checkbox } from '@/components/ui/checkbox';
import { resolveColorSwatch } from '@/components/product/card.shared';
import type { StoreFilterAttribute } from '../data';
import type { ParsedAttributeFilters } from './use-store-filters';

type StoreFilterGroupProps = {
  attribute: StoreFilterAttribute;
  selected: ParsedAttributeFilters;
  onToggle: (key: string, value: string) => void;
};

/** A compact, collapsible facet group shared by desktop and mobile filters. */
export default function StoreFilterGroup({ attribute, selected, onToggle }: StoreFilterGroupProps) {
  const chosen = new Set(selected[attribute.key] ?? []);

  return (
    <Accordion type="single" collapsible defaultValue={attribute.key} className="border-b">
      <AccordionItem value={attribute.key} className="border-0">
        <AccordionTrigger className="min-h-12 py-3 text-start hover:no-underline">
          <span className="flex items-center gap-2">
            <span className="text-[13px] font-extrabold">{attribute.label}</span>
            {chosen.size > 0 ? (
              <span className="grid min-h-5 min-w-5 place-items-center rounded-full bg-secondary px-1 text-[11px] font-extrabold text-secondary-foreground">
                {chosen.size.toLocaleString('fa-IR')}
              </span>
            ) : null}
          </span>
        </AccordionTrigger>
        <AccordionContent className="pb-3">
          <div className="max-h-[232px] space-y-0.5 overflow-y-auto">
            {attribute.options.map((option) => {
              const checked = chosen.has(option.value);
              const swatchBackground = option.swatches?.length
                ? option.swatches.length > 1
                  ? `linear-gradient(90deg, ${option.swatches.map(resolveColorSwatch).join(', ')})`
                  : resolveColorSwatch(option.swatches[0])
                : undefined;
              return (
                <label
                  key={option.value}
                  className="flex min-h-10 cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-[13px] leading-snug hover:bg-muted/70"
                >
                  <Checkbox
                    checked={checked}
                    onChange={() => onToggle(attribute.key, option.value)}
                    aria-label={`${attribute.label}: ${option.label}`}
                    className="size-4 shrink-0 rounded border-input accent-primary"
                  />
                  {swatchBackground ? (
                    <span
                      aria-hidden="true"
                      className="size-4 shrink-0 rounded-full border border-border"
                      style={{ background: swatchBackground }}
                    />
                  ) : null}
                  <span>{option.label}</span>
                </label>
              );
            })}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
