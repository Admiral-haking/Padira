import { ProductSchema } from '@/business/model-access/catalog/Product';
import Orderly from '@/components/orderly';
import { PATCH } from '@/services/http/client';
import {
  Button,
  Checkbox,
  Chip,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import { toast } from 'sonner';
import { VariantsView } from '../../catalog/variants';
import ZoomableImage from '@/components/zoomable-image';

export interface BslVariants {
  _id: string;
  productId?: string;
  variantId?: string;
  barcode: string;
  bslVariantId: number;
  bslProductId: number;
  quantity: number;
  displayName: string;
  vendorId: string;
  sku: string;
  match: ProductSchema[];
}

type BslProductsTableProps = {
  items: BslVariants[];
  page: number;
  vendorId: string;
  selectedProductIds: number[];
  allVisibleSelected: boolean;
  onToggleProduct: (productId: number) => void;
  onToggleVisible: () => void;
  onOpenArchive: (productIds: number[]) => void;
  onReload: () => void;
};

export default function BslProductsTable({
  items,
  page,
  vendorId,
  selectedProductIds,
  allVisibleSelected,
  onToggleProduct,
  onToggleVisible,
  onOpenArchive,
  onReload,
}: BslProductsTableProps) {
  return (
    <TableContainer>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell width={48}>
              <Checkbox
                size="small"
                checked={allVisibleSelected}
                indeterminate={selectedProductIds.length > 0 && !allVisibleSelected}
                onChange={onToggleVisible}
                inputProps={{ 'aria-label': 'انتخاب محصولات باسلام' }}
              />
            </TableCell>
            <TableCell width={48}>#</TableCell>
            <TableCell width="48%">کالا</TableCell>
            <TableCell width="24%">موجودی</TableCell>
            <TableCell width="16%">کد محصول</TableCell>
            <TableCell width={116}></TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {items.map((item, index) => (
            <TableRow key={item._id}>
              <TableCell>
                <Checkbox
                  size="small"
                  checked={selectedProductIds.includes(item.bslProductId)}
                  onChange={() => onToggleProduct(item.bslProductId)}
                  inputProps={{ 'aria-label': `انتخاب ${item.displayName}` }}
                />
              </TableCell>
              <TableCell>{index + 1 + (page - 1) * 50}</TableCell>
              <TableCell>
                <Stack direction="row" alignItems="center" gap={1}>
                  <ZoomableImage
                    src={
                      item.match[0]?.variants[0]?.mediaIds?.[0]
                        ? `/api/media/${item.match[0]?.variants[0]?.mediaIds?.[0]}`
                        : undefined
                    }
                    width={40}
                    height={40}
                    alt={item.displayName}
                  />
                  <Stack>
                    <Typography variant="body2" color="text.primary">
                      {item.displayName}
                    </Typography>
                    {item.match.map((match) => (
                      <Typography
                        key={match.slug}
                        color="text.secondary"
                        variant="caption"
                        component={Link}
                        target="_blank"
                        href={`/product/${match.slug}`}
                      >
                        {match.title},
                      </Typography>
                    ))}
                  </Stack>
                </Stack>
              </TableCell>
              <TableCell>
                <Stack direction="row" gap={1}>
                  {item.match[0]?.variants.find((variant) => `${variant._id}` === item.variantId)
                    ?.inventory.quantity === item.quantity ? (
                    <Chip label={item.quantity} color="success" />
                  ) : (
                    <>
                      {item.match[0]?.variants.find(
                        (variant) => `${variant._id}` === item.variantId,
                      ) && (
                        <Chip
                          label={`سایت: ${item.match[0]?.variants.find((variant) => `${variant._id}` === item.variantId)?.inventory.quantity}`}
                          color="default"
                        />
                      )}
                      <Chip label={`باسلام: ${item.quantity}`} color="warning" variant="outlined" />
                    </>
                  )}
                </Stack>
              </TableCell>
              <TableCell>{item.sku || item.barcode || 'N/A'}</TableCell>
              <TableCell align="right">
                <Stack direction="row" gap={0.5} justifyContent="flex-end" flexWrap="wrap">
                  <Button
                    variant="outlined"
                    color="warning"
                    size="small"
                    onClick={() => onOpenArchive([item.bslProductId])}
                  >
                    بایگانی
                  </Button>
                  {!item.match[0] && (
                    <Orderly
                      buttonProps={{
                        variant: 'contained',
                        color: 'warning',
                        size: 'small',
                        children: ' اتصال به سایت',
                      }}
                      mountChildrenOnOpen
                      hideFinish
                      title={`اتصال ${item.displayName}`}
                    >
                      <VariantsView
                        search={item.displayName}
                        onSelect={(variant) => {
                          const toastId = toast.loading(
                            `در حال به روز رسانی ${variant?.displayName || 'واریانت'}...`,
                          );
                          PATCH(`/api/basalaam`, {
                            vendorId,
                            product_id: item.bslProductId,
                            variant_id: item.bslVariantId || 0,
                            barcode: variant.barcode || variant.sku,
                          })
                            .then(() => {
                              toast.success('تنوع محصول به روز رسانی شد');
                              onReload();
                            })
                            .catch(() => toast.error('خطا در بارگیری تنوع محصولات'))
                            .finally(() => toast.dismiss(toastId));
                        }}
                      />
                    </Orderly>
                  )}
                </Stack>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
