import { SURFACE_HEADER_OFFSET, SURFACE_STICKY_TOP } from '@/theme/surface-tokens';

/** Shared offsets keep the product page aligned beneath the Padira header. */
export const PDP_HEADER_OFFSET = SURFACE_HEADER_OFFSET;

/** Height of the sticky in-page section navigation. */
export const PDP_SECTION_NAV_HEIGHT = 44;

export const PDP_STICKY_TOP = SURFACE_STICKY_TOP;

/** Scroll offset for product detail sections below the header and section navigation. */
export const PDP_SCROLL_MARGIN = {
  xs: PDP_HEADER_OFFSET.xs + PDP_SECTION_NAV_HEIGHT + 8,
  md: PDP_HEADER_OFFSET.md + PDP_SECTION_NAV_HEIGHT + 8,
} as const;
