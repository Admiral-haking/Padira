import LocalShippingOutlinedIcon from '@mui/icons-material/LocalShippingOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import { Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';

type ProductBuyBoxRowsProps = {
  storeName: string;
  guarantee?: string;
  dispatchMessage: string;
  /**
   * Nationwide delivery range (e.g. "۲ تا ۵ روز کاری"), computed on the server so
   * it cannot disagree with the client across the 14:00 cutoff.
   */
};

/**
 * The icon rows that sit above the price in Digikala's buy box: who is selling,
 * what the warranty is, when it ships.
 *
 * `storeName` is threaded down from the server rather than hardcoded — پادیرا and
 * پادیرا share this codebase, so a literal brand string here would print the
 * wrong shop on one of the two storefronts.
 */
function Row({ icon, label, value }: { icon: ReactNode; label: string; value: ReactNode }) {
  return (
    <Stack direction="row" alignItems="center" gap={0.6} sx={{ minWidth: 0 }}>
      <Stack
        aria-hidden
        sx={{
          width: 22,
          height: 22,
          flexShrink: 0,
          alignItems: 'center',
          justifyContent: 'center',
          color: 'text.secondary',
        }}
      >
        {icon}
      </Stack>
      <Typography component="span" sx={{ fontSize: 11.5, color: 'text.secondary', flexShrink: 0 }}>
        {label}
      </Typography>
      <Typography
        component="span"
        sx={{
          fontSize: 11.5,
          fontWeight: 700,
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {value}
      </Typography>
    </Stack>
  );
}

export default function ProductBuyBoxRows({
  storeName,
  guarantee,
  dispatchMessage,
}: ProductBuyBoxRowsProps) {
  return (
    <Stack spacing={0.65}>
      <Row
        icon={<StorefrontOutlinedIcon sx={{ fontSize: 19 }} />}
        label="فروشنده"
        value={storeName}
      />
      {guarantee ? (
        <Row
          icon={<VerifiedUserOutlinedIcon sx={{ fontSize: 19 }} />}
          label="گارانتی"
          value={guarantee}
        />
      ) : null}
      <Stack direction="row" alignItems="flex-start" gap={0.6}>
        <Stack
          aria-hidden
          sx={{
            width: 22,
            height: 22,
            flexShrink: 0,
            alignItems: 'center',
            justifyContent: 'center',
            color: 'text.secondary',
          }}
        >
          <LocalShippingOutlinedIcon sx={{ fontSize: 19 }} />
        </Stack>
        <Stack sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: 11.5, color: 'text.secondary', lineHeight: 1.6 }}>
            {dispatchMessage}
          </Typography>
        </Stack>
      </Stack>
    </Stack>
  );
}
