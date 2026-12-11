import type { ReactNode } from 'react';

import { PDP_SCROLL_MARGIN } from '../pdp-tokens';

type PdpSectionProps = {
  /** Anchor id — also the scroll-spy target for the sticky section nav. */
  id?: string;
  title?: string;
  /** Rendered at the inline-end of the title row (e.g. a "see all" link). */
  action?: ReactNode;
  children: ReactNode;
  /** Drops the surface and padding for sections that bring their own container. */
  bare?: boolean;
};

/** Shared section surface for product detail content and anchored navigation. */
export default function PdpSection({ id, title, action, children, bare }: PdpSectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={id && title ? `${id}-heading` : undefined}
      className={bare ? '' : 'bg-card p-3 md:p-4'}
      style={{ scrollMarginTop: Math.max(PDP_SCROLL_MARGIN.xs, PDP_SCROLL_MARGIN.md) }}
    >
      {title ? (
        <div className="mb-3 flex items-center justify-between gap-2 md:mb-4">
          <h2
            id={id ? `${id}-heading` : undefined}
            className="text-[15px] font-semibold md:text-[17px]"
          >
            {title}
          </h2>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}
