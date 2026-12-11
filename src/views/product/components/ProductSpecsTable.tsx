import { Table, TableBody, TableCell, TableHead, TableRow } from '@/components/ui/table';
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

/** Full public specification table, grouped by product, variant and purchase data. */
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
      <div className="space-y-5">
        {groups.map((group) => (
          <section key={group.key} aria-label={group.title}>
            <h3 className="mb-2 text-sm font-extrabold">{group.title}</h3>
            <Table className="table-fixed text-[13px]">
              <TableBody>
                {group.rows.map((row) => (
                  <TableRow
                    key={group.key + '-' + row.key + '-' + row.value}
                    className="hover:bg-transparent"
                  >
                    <TableHead
                      scope="row"
                      className="h-auto w-[34%] max-w-[34%] px-0 py-2 text-start font-normal text-muted-foreground lg:w-[18%] lg:max-w-[220px]"
                    >
                      {row.label}
                    </TableHead>
                    <TableCell className="w-[66%] min-w-0 break-words px-0 py-2 font-normal text-foreground lg:w-[82%]">
                      {row.value}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </section>
        ))}
      </div>
    </PdpSection>
  );
}
