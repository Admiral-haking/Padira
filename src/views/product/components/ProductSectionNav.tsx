'use client';

import { Box, Stack } from '@mui/material';
import { useEffect, useState } from 'react';

import { PDP_HEADER_OFFSET, PDP_SECTION_NAV_HEIGHT, PDP_SCROLL_MARGIN } from '../pdp-tokens';

export type ProductSectionLink = { id: string; label: string };

type ProductSectionNavProps = {
  sections: ProductSectionLink[];
};

/**
 * Sticky in-page tab bar with scroll-spy, the way Digikala lets you jump between
 * مشخصات / نظرات / پرسش‌ها without scrolling back to a table of contents.
 *
 * Sits at the site header's bottom edge (`PDP_HEADER_OFFSET`) so the two stack
 * rather than overlap. Sections whose element is missing — a product with no
 * questions, say — are dropped at mount rather than rendering a dead tab.
 */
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
        // Track every intersecting section and pick the topmost one, so scrolling
        // past a short section doesn't leave the previous tab highlighted.
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveId(visible[0].target.id);
      },
      {
        // Shrink the viewport to a band just below the sticky chrome: a section
        // counts as "current" only once its heading clears the nav.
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
    <Box
      component="nav"
      aria-label="بخش‌های صفحه محصول"
      sx={{
        position: 'sticky',
        top: PDP_HEADER_OFFSET,
        zIndex: 2,
        bgcolor: 'background.paper',
        borderBottom: '1px solid',
        borderColor: 'divider',
        borderTop: '1px solid',
        borderTopColor: 'divider',
        mb: 0,
      }}
    >
      <Stack
        direction="row"
        gap={0.5}
        sx={{
          minHeight: PDP_SECTION_NAV_HEIGHT,
          alignItems: 'stretch',
          overflowX: 'auto',
          px: { xs: 1.5, md: 2 },
          scrollbarWidth: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
        }}
      >
        {present.map((section) => {
          const isActive = section.id === activeId;
          return (
            <Box
              key={section.id}
              component="a"
              href={`#${section.id}`}
              aria-current={isActive ? 'true' : undefined}
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                px: 1,
                minHeight: 44,
                whiteSpace: 'nowrap',
                fontSize: { xs: 12, md: 13 },
                fontWeight: isActive ? 800 : 600,
                color: isActive ? 'secondary.main' : 'text.secondary',
                textDecoration: 'none',
                borderBottom: '2px solid',
                borderBottomColor: isActive ? 'secondary.main' : 'transparent',
                transition: 'color 150ms ease, border-color 150ms ease',
                '&:hover': { color: 'text.primary' },
                '&:focus-visible': { outline: '2px solid', outlineColor: 'info.main' },
              }}
            >
              {section.label}
            </Box>
          );
        })}
      </Stack>
    </Box>
  );
}
