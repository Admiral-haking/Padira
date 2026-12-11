import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';

import type { ProductVariantDetail } from '../data';
import type { PublicProductSpecRow } from './product-spec-rows';
import { buildPublicProductSpecGroups } from './product-spec-rows';

const QUICK_SPEC_LIMIT = 5;

type ProductQuickSpecsProps = {
  variant?: ProductVariantDetail;
  brand?: string;
  productTypeName?: string;
  categoryName?: string;
  productAttributes?: PublicProductSpecRow[];
  guarantee?: string;
};

export type QuickSpecRow = { label: string; value: string };

/** Build the short list from the same contract used by the full specs table. */
export function collectQuickSpecs(
  variant: ProductVariantDetail | undefined,
  brand: string | undefined,
  productTypeName?: string,
  categoryName?: string,
  productAttributes: PublicProductSpecRow[] = [],
  guarantee?: string,
): QuickSpecRow[] {
  const groups = buildPublicProductSpecGroups({
    productTypeName,
    categoryName,
    brand,
    productAttributes,
    variantAttributes: variant?.attributeEntries,
    sku: variant?.sku,
    barcode: variant?.barcode,
    guarantee,
  });

  return [
    ...groups.filter((group) => group.key === 'variant'),
    ...groups.filter((group) => group.key !== 'variant'),
  ].flatMap((group) => group.rows);
}

/** Compact product facts; full details remain available at the anchored specs section. */
export default function ProductQuickSpecs({
  variant,
  brand,
  productTypeName,
  categoryName,
  productAttributes,
  guarantee,
}: ProductQuickSpecsProps) {
  const rows = collectQuickSpecs(
    variant,
    brand,
    productTypeName,
    categoryName,
    productAttributes,
    guarantee,
  );
  if (rows.length === 0) return null;

  const visible = rows.slice(0, QUICK_SPEC_LIMIT);
  const hasMore = rows.length > visible.length;

  return (
    <div className="space-y-3">
      <h2 className="text-sm font-extrabold">
        {productTypeName ? `ویژگی‌های ${productTypeName}` : 'ویژگی‌های کالا'}
      </h2>

      <dl className="m-0 divide-y divide-border">
        {visible.map((row) => (
          <div key={`${row.label}-${row.value}`} className="flex min-w-0 items-center">
            <dt className="w-[32%] shrink-0 text-[13px] text-muted-foreground">{row.label}</dt>
            <dd className="m-0 min-w-0 w-[68%] break-words py-3 text-[13px] text-foreground">
              {row.value}
            </dd>
          </div>
        ))}
      </dl>

      {hasMore ? (
        <Link
          href="#product-specs"
          className="inline-flex w-fit items-center gap-1 text-[13px] font-bold text-accent no-underline hover:underline"
        >
          مشاهده همه مشخصات
          <ChevronLeft aria-hidden="true" className="size-[18px]" />
        </Link>
      ) : null}
    </div>
  );
}
