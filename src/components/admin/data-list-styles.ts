export interface DataListStyleOptions {
  minWidth: number;
  mobileFieldColumns: 1 | 2;
  stickyHeader?: boolean;
}

/** CSS custom properties consumed by the responsive, shadcn-compatible list styles. */
export function dataListStyleVars({
  minWidth,
  mobileFieldColumns,
  stickyHeader = true,
}: DataListStyleOptions): Record<string, string> {
  return {
    '--data-list-min-width': `${minWidth}px`,
    '--data-list-mobile-grid': `repeat(${mobileFieldColumns === 1 ? 2 : 3}, minmax(0, 1fr))`,
    '--data-list-sticky-top': stickyHeader ? '0px' : 'auto',
  };
}
