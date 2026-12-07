import { Stack, Typography } from '@mui/material';
import { dgkPriceTomanLabel } from './variant-helpers';

export function DgkVariantPriceCell({ priceSale }: { priceSale?: unknown }) {
  const rial = Number(priceSale || 0);
  return (
    <Stack>
      <Typography variant="body2" fontWeight={700}>
        {dgkPriceTomanLabel(priceSale)}
      </Typography>
      <Typography variant="caption" color="text.secondary">
        {rial.toLocaleString('fa-IR')} ریال
      </Typography>
    </Stack>
  );
}
