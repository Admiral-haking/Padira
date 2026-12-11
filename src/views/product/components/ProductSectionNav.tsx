'use client';

import { useEffect, useState, type CSSProperties } from 'react';

import { Button } from '@/components/ui/button';
import { PDP_HEADER_OFFSET, PDP_SECTION_NAV_HEIGHT, PDP_SCROLL_MARGIN } from '../pdp-tokens';

export type ProductSectionLink = { id: string; label: string };

type ProductSectionNavProps = {
  sections: ProductSectionLink[];
};

/** Sticky section links with a scroll-spy for product details. */
export default function ProductSectionNav({ sections }: ProductSectionNavProps) {
  const [present, setPresent] = useState<ProductSectionLink[]>([]);
  const [activeId, setActiveId] = useState<string>('');

  useEffect(() => {
    const found = sections.filter((section) => document.getElementById(section.id));
    setPresent(found);
    if (found.length === 0) return;
    setActiveId((current) => current || found[0].id);

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveId(visible[0].target.id);
      },
      {
        rootMargin: `-${PDP_SCROLL_MARGIN.md}px 0px -55% 0px`,
        threshold: 0,
      },
    );

    found.forEach((section) => {
      const element = document.getElementById(section.id);
      if (element) observer.observe(element);
    });
    return () => observer.disconnect();
  }, [sections]);

  if (present.length < 2) return null;

  return (
    <nav
      aria-label="بخش‌های صفحه محصول"
      className="sticky top-[var(--pdp-nav-top-xs)] z-[2] border-y border-border bg-card md:top-[var(--pdp-nav-top-md)] lg:top-[var(--pdp-nav-top-lg)]"
      style={
        {
          '--pdp-nav-top-xs': `${PDP_HEADER_OFFSET.xs}px`,
          '--pdp-nav-top-md': `${PDP_HEADER_OFFSET.md}px`,
          '--pdp-nav-top-lg': `${PDP_HEADER_OFFSET.lg}px`,
        } as CSSProperties
      }
    >
      <div
        className="flex items-stretch gap-1 overflow-x-auto px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:px-4"
        style={{ minHeight: PDP_SECTION_NAV_HEIGHT }}
      >
        {present.map((section) => {
          const isActive = section.id === activeId;
          return (
            <Button
              key={section.id}
              asChild
              variant="ghost"
              size="sm"
              className={`h-11 shrink-0 rounded-none border-b-2 px-3 text-xs transition-colors md:text-[13px] ${
                isActive
                  ? 'border-primary font-extrabold text-primary'
                  : 'border-transparent font-semibold text-muted-foreground hover:text-foreground'
              }`}
            >
              <a href={`#${section.id}`} aria-current={isActive ? 'true' : undefined}>
                {section.label}
              </a>
            </Button>
          );
        })}
      </div>
    </nav>
  );
}
