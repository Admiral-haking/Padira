'use client';

import { Box, Checkbox, MenuItem, Stack, TextField, Typography } from '@mui/material';

export type MarketplaceService = 'dgk' | 'snp' | 'bsl';
export type BoothOptions = Record<MarketplaceService, string[]>;
export type VendorTargets = Partial<Record<MarketplaceService, string[]>>;

type BulkVendorTargetsSelectorProps = {
  options: BoothOptions;
  selected: VendorTargets;
  busy: boolean;
  onChange: (service: MarketplaceService, vendors: string[]) => void;
};

const labels: Record<MarketplaceService, string> = {
  dgk: 'غرفه‌های دیجی‌کالا',
  snp: 'غرفه‌های اسنپ‌شاپ',
  bsl: 'غرفه‌های باسلام',
};

export function BulkVendorTargetsSelector({
  options,
  selected,
  busy,
  onChange,
}: BulkVendorTargetsSelectorProps) {
  return (
    <Stack gap={0.75} sx={{ mt: 1 }}>
      <Typography variant="caption" fontWeight={700}>
        غرفه‌های مقصد
      </Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={0.75} flexWrap="wrap" useFlexGap>
        {(['dgk', 'snp', 'bsl'] as const).map((service) => {
          const selectedVendors = selected[service] ?? [];
          return (
            <Box key={service} sx={{ flex: '1 1 180px', minWidth: 180 }}>
              <TextField
                select
                size="small"
                fullWidth
                label={labels[service]}
                SelectProps={{
                  multiple: true,
                  renderValue: (value) =>
                    (value as string[]).length ? (value as string[]).join('، ') : 'همهٔ غرفه‌ها',
                }}
                value={selectedVendors}
                onChange={(event) => {
                  const vendors =
                    typeof event.target.value === 'string'
                      ? event.target.value.split(',').filter(Boolean)
                      : (event.target.value as string[]);
                  onChange(service, vendors);
                }}
                disabled={busy}
              >
                {options[service].map((vendor) => (
                  <MenuItem key={vendor} value={vendor}>
                    <Checkbox size="small" checked={selectedVendors.includes(vendor)} />
                    {vendor}
                  </MenuItem>
                ))}
              </TextField>
            </Box>
          );
        })}
      </Stack>
      <Typography variant="caption" color="text.secondary">
        در حالت «همهٔ غرفه‌ها»، تمام اتصال‌های همان مارکت‌پلیس اعمال می‌شوند؛ انتخاب یک غرفه فقط
        همان غرفه را تغییر می‌دهد.
      </Typography>
    </Stack>
  );
}
