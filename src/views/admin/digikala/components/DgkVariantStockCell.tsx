import { Stack, Typography } from '@mui/material';
import DgkStockPatchControl from './stock-patch-control';

type Props = {
  vendorId: string;
  variantId: number;
  stock: number;
  busy: boolean;
  onUpdated: (stock: number) => void;
};

export function DgkVariantStockCell({ vendorId, variantId, stock, busy, onUpdated }: Props) {
  return (
    <Stack gap={0.75}>
      <Typography variant="caption" color="text.secondary">
        فعلی: {stock.toLocaleString('fa-IR')}
      </Typography>
      <DgkStockPatchControl
        vendorId={vendorId}
        dgkVariantId={variantId}
        initialStock={stock}
        onUpdated={onUpdated}
        disabled={busy}
      />
    </Stack>
  );
}
