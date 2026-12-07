import { Stack, Typography } from '@mui/material';

import type { ProductVariantDetail } from '../data';
import PdpSection from './PdpSection';
import type { PublicProductSpecRow } from './product-spec-rows';
import { buildPublicProductSpecGroups } from './product-spec-rows';

type ProductSpecsTableProps = {
  variant?: ProductVariantDetail;
  brand?: string;
  categoryName?: string;
  productTypeName?: string;
  productAttributes?: PublicProductSpecRow[];
  guarantee?: string;
};

/** Full public specification table, grouped by product, variant, and purchase data. */
export default function ProductSpecsTable({
  variant,
  brand,
  categoryName,
  productTypeName,
  productAttributes,
  guarantee,
}: ProductSpecsTableProps) {
  const groups = buildPublicProductSpecGroups({
    productTypeName,
    categoryName,
    brand,
    guarantee,
    productAttributes,
    variantAttributes: variant?.attributeEntries,
    sku: variant?.sku,
    barcode: variant?.barcode,
    priceModel: variant?.priceModel,
    unitOfMeasure: variant?.unitOfMeasure,
    inventoryTrackingUnit: variant?.inventoryTrackingUnit,
    inventoryQuantity: variant?.inventoryQuantity,
    minimumOrderQuantity: variant?.minimumOrderQuantity,
    maximumOrderQuantity: variant?.maximumOrderQuantity,
  });

  if (groups.length === 0) return null;

  return (
    <PdpSection id="product-specs" title="مشخصات">
      <Stack gap={2}>
        {groups.map((group) => (
          <Stack key={group.key} component="dl" sx={{ m: 0 }}>
            <Typography component="h3" sx={{ mb: 0.5, fontSize: 14, fontWeight: 800 }}>
              {group.title}
            </Typography>
            {group.rows.map((row) => (
              <Stack
                key={`${group.key}-${row.key}-${row.value}`}
                direction="row"
                alignItems="center"
                sx={{ borderBottom: '1px solid', borderColor: 'divider' }}
              >
                <Typography
                  component="dt"
                  sx={{
                    width: { xs: '34%', lg: '18%' },
                    maxWidth: { xs: '34%', lg: 220 },
                    color: 'text.secondary',
                    fontSize: 13,
                    py: 1,
                  }}
                >
                  {row.label}
                </Typography>
                <Typography
                  component="dd"
                  sx={{
                    width: { xs: '66%', lg: '82%' },
                    py: 1,
                    color: 'text.primary',
                    fontSize: 13,
                    fontWeight: 400,
                    m: 0,
                    minWidth: 0,
                    overflowWrap: 'anywhere',
                  }}
                >
                  {row.value}
                </Typography>
              </Stack>
            ))}
          </Stack>
        ))}
      </Stack>
    </PdpSection>
  );
}
