'use client';

import Image from 'next/image';
import { Search } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { SearchSuggestion } from '@/services/search/search-suggestion-types';

type Props = {
  id: string;
  suggestions: SearchSuggestion[];
  activeIndex: number;
  onHover: (index: number) => void;
  onSelect: (suggestion: SearchSuggestion) => void;
};

export default function SuggestionsDropdown({
  id,
  suggestions,
  activeIndex,
  onHover,
  onSelect,
}: Props) {
  return (
    <div
      id={id}
      role="listbox"
      aria-label="پیشنهادهای جست‌وجو"
      className="absolute inset-x-0 top-[calc(100%+4px)] z-50 max-h-[min(52dvh,420px)] overflow-y-auto rounded-lg border bg-popover text-popover-foreground shadow-lg lg:max-h-[420px]"
    >
      {suggestions.map((suggestion, index) => {
        const active = index === activeIndex;
        return (
          <Button
            key={`${suggestion.kind}:${suggestion.text}:${index}`}
            id={`${id}-option-${index}`}
            type="button"
            tabIndex={-1}
            variant="ghost"
            role="option"
            aria-selected={active}
            onMouseEnter={() => onHover(index)}
            onClick={() => onSelect(suggestion)}
            className={cn(
              'h-auto min-h-11 w-full justify-start gap-2 rounded-none px-3 py-1.5 text-right font-normal',
              active && 'bg-accent text-accent-foreground',
            )}
          >
            {suggestion.imageUrl ? (
              <Image
                src={suggestion.imageUrl}
                alt=""
                width={32}
                height={32}
                unoptimized
                className="size-8 shrink-0 rounded-md bg-muted object-contain"
              />
            ) : (
              <span className="grid size-8 shrink-0 place-items-center text-muted-foreground">
                <Search aria-hidden="true" className="size-[18px]" />
              </span>
            )}
            <span className="min-w-0 flex-1 truncate">{suggestion.text}</span>
            {suggestion.kind === 'query' && (
              <span className="shrink-0 text-xs text-muted-foreground">جست‌وجو</span>
            )}
          </Button>
        );
      })}
    </div>
  );
}
