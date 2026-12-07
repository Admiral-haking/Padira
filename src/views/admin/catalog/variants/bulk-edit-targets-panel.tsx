import { Box, Checkbox, Chip, FormControlLabel, Stack, Typography } from '@mui/material';

import { PRICEABLE_SITES } from '@/catalog/site-labels';
import { BulkPlatformTargetCards } from './bulk-platform-target-cards';
import {
  BulkVendorTargetsSelector,
  type BoothOptions,
  type MarketplaceService,
  type VendorTargets,
} from './bulk-vendor-targets-selector';

type BulkEditTargetsPanelProps = {
  siteTargets: string[];
  platformTargets: string[];
  vendorTargets: VendorTargets;
  boothOptions: BoothOptions;
  busy: boolean;
  onToggleSite: (site: string) => void;
  onTogglePlatform: (target: string, checked: boolean) => void;
  onVendorChange: (service: MarketplaceService, vendors: string[]) => void;
};

export function BulkEditTargetsPanel({
  siteTargets,
  platformTargets,
  vendorTargets,
  boothOptions,
  busy,
  onToggleSite,
  onTogglePlatform,
  onVendorChange,
}: BulkEditTargetsPanelProps) {
  return (
    <Box
      sx={{
        p: 1.5,
        borderRadius: 2,
        bgcolor: 'rgba(25, 118, 210, 0.06)',
        border: '1px solid',
        borderColor: 'info.200',
      }}
    >
      <Stack gap={0.75}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'stretch', sm: 'center' }}
          gap={1}
        >
          <Box>
            <Typography variant="subtitle2">مقصد اعمال</Typography>
            <Typography variant="caption" color="text.secondary">
              هر کارت یک مقصد مستقل است؛ می‌توانید چند مقصد را هم‌زمان انتخاب کنید.
            </Typography>
          </Box>
          <Chip
            size="small"
            color={platformTargets.length ? 'primary' : 'default'}
            label={platformTargets.length ? `${platformTargets.length} مقصد` : 'بدون مقصد'}
          />
        </Stack>
        <Stack direction={{ xs: 'column', sm: 'row' }} gap={0.75}>
          {PRICEABLE_SITES.map(({ key, label }) => (
            <FormControlLabel
              key={key}
              control={
                <Checkbox
                  checked={siteTargets.includes(key)}
                  onChange={() => onToggleSite(key)}
                  disabled={busy}
                />
              }
              label={label}
            />
          ))}
        </Stack>
        <Typography variant="caption" color="text.secondary">
          قیمت و تخفیف سایت فقط برای سایت‌های انتخاب‌شده ثبت می‌شود؛ وضعیت فروش مارکت‌پلیس‌ها نیز با
          کنترل موجودی امن همان اتصال اعمال می‌شود.
        </Typography>
        <BulkPlatformTargetCards
          targets={platformTargets}
          busy={busy}
          onToggle={onTogglePlatform}
        />
        <Typography variant="caption" color="text.secondary">
          هر کارت مستقل است. درصد تخفیف برای قیمت هر واریانت جداگانه محاسبه می‌شود؛ قیمت نهایی
          واردشده ثابت است. موجودی همیشه از دفتر موجودی سایت محاسبه و با همگام‌سازی به اتصال‌های
          انتخاب‌شده ارسال می‌شود.
        </Typography>
        <BulkVendorTargetsSelector
          options={boothOptions}
          selected={vendorTargets}
          busy={busy}
          onChange={onVendorChange}
        />
      </Stack>
    </Box>
  );
}
