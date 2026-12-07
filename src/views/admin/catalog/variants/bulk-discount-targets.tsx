import { Checkbox, FormControlLabel, Stack, Typography } from '@mui/material';

import { PRICEABLE_SITES } from '@/catalog/site-labels';

const discountTargets = [
  ['site', 'سایت'],
  ['dgk', 'دیجی‌کالا'],
  ['snp', 'اسنپ‌شاپ'],
  ['bsl', 'باسلام'],
] as const;

type BulkDiscountTargetsProps = {
  targets: string[];
  siteTargets: string[];
  disabled?: boolean;
  onToggleTarget: (target: string, checked: boolean) => void;
  onToggleSite: (site: string) => void;
};

export function BulkDiscountTargets({
  targets,
  siteTargets,
  disabled = false,
  onToggleTarget,
  onToggleSite,
}: BulkDiscountTargetsProps) {
  return (
    <Stack gap={1}>
      <Stack direction="row" gap={1} flexWrap="wrap">
        {discountTargets.map(([value, label]) => (
          <FormControlLabel
            key={value}
            control={
              <Checkbox
                checked={targets.includes(value)}
                onChange={(event) => onToggleTarget(value, event.target.checked)}
                disabled={disabled}
              />
            }
            label={label}
          />
        ))}
      </Stack>
      <Stack direction="row" gap={1} flexWrap="wrap">
        <Typography variant="caption" sx={{ width: '100%' }} fontWeight={700}>
          سایت‌های مقصد
        </Typography>
        {PRICEABLE_SITES.map(({ key, label }) => (
          <FormControlLabel
            key={key}
            control={
              <Checkbox
                checked={siteTargets.includes(key)}
                onChange={() => onToggleSite(key)}
                disabled={disabled}
              />
            }
            label={label}
          />
        ))}
      </Stack>
    </Stack>
  );
}
