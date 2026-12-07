import { Chip, Stack } from '@mui/material';
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import HubRoundedIcon from '@mui/icons-material/HubRounded';
import PaletteOutlinedIcon from '@mui/icons-material/PaletteOutlined';
import { faNumber } from '@/components/admin/admin-tokens';
import type { VariantResponse } from './type';

export const VariantsPageSummary = memo(function VariantsPageSummary({
  items,
  mismatchCount,
}: {
  items: VariantResponse[];
  mismatchCount: number;
}) {
  const connected = items.filter(
    (item) => item.dgk?.length > 0 || item.snp?.length > 0 || item.bsl?.length > 0,
  ).length;
  const colored = items.filter((item) => Boolean(item.colorName || item.colorKey)).length;
  return (
    <Stack
      direction="row"
      useFlexGap
      flexWrap="wrap"
      sx={{ gap: 0.75, alignItems: 'center', px: { xs: 0.25, md: 0 }, minWidth: 0 }}
      aria-label="خلاصه وضعیت واریانت‌ها"
    >
      <Chip
        size="small"
        icon={<CheckCircleOutlineRoundedIcon />}
        label={`${faNumber(items.filter((item) => item.active !== false).length)} فعال`}
        color="success"
        variant="outlined"
      />
      <Chip
        size="small"
        icon={<HubRoundedIcon />}
        label={`${faNumber(connected)} متصل`}
        color="info"
        variant="outlined"
      />
      <Chip
        size="small"
        icon={<PaletteOutlinedIcon />}
        label={`${faNumber(colored)} رنگ‌دار`}
        variant="outlined"
      />
      {mismatchCount > 0 && (
        <Chip
          size="small"
          icon={<ErrorOutlineRoundedIcon />}
          label={`${faNumber(mismatchCount)} نیازمند بررسی`}
          color="warning"
          variant="outlined"
        />
      )}
    </Stack>
  );
});
import { memo } from 'react';
