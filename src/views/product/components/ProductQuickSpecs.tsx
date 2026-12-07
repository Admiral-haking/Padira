import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import { Link as MuiLink, Stack, Typography } from '@mui/material';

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

  // Keep size/color and the selected variant's identity ahead of general rows.
  return [
    ...groups.filter((group) => group.key === 'variant'),
    ...groups.filter((group) => group.key !== 'variant'),
  ].flatMap((group) => group.rows);
}

/** Compact PDP facts; full details remain available at the anchored specs section. */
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
    <Stack spacing={1.25}>
      <Typography component="h2" sx={{ fontSize: 14.5, fontWeight: 800 }}>
        {productTypeName ? `ویژگی‌های ${productTypeName}` : 'ویژگی‌های کالا'}
      </Typography>

      <Stack component="dl" sx={{ m: 0 }}>
        {visible.map((row) => (
          <Stack
            key={`${row.label}-${row.value}`}
            direction="row"
            alignItems="center"
            sx={{ minWidth: 0, borderBottom: '1px solid', borderColor: 'divider' }}
          >
            <Typography component="dt" sx={{ width: '32%', color: 'text.secondary', fontSize: 13 }}>
              {row.label}
            </Typography>
            <Typography
              component="dd"
              sx={{ width: '68%', py: 1.5, m: 0, color: 'text.primary', fontSize: 13, minWidth: 0 }}
            >
              {row.value}
            </Typography>
          </Stack>
        ))}
      </Stack>

      {hasMore ? (
        <MuiLink
          href="#product-specs"
          underline="none"
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 0.25,
            fontSize: 13,
            fontWeight: 700,
            color: 'info.main',
            width: 'fit-content',
          }}
        >
          مشاهده همه مشخصات
          <ChevronLeftRoundedIcon sx={{ fontSize: 18 }} />
        </MuiLink>
      ) : null}
    </Stack>
  );
}
