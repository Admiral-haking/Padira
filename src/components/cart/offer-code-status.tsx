'use client';

import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import LocalShippingRoundedIcon from '@mui/icons-material/LocalShippingRounded';
import { Box, Button, Chip, CircularProgress, Stack, Typography } from '@mui/material';

import type { OfferCodeCheckResult } from '@/app/(public)/cart/actions';

type OfferCodeStatusProps = {
  result: OfferCodeCheckResult;
  isChecking: boolean;
  onRemove: () => void;
};

/** The rules of the code, as wrapping chips so a long list never overflows on a phone. */
function RestrictionChips({ labels, tone }: { labels: string[]; tone: 'success' | 'warning' }) {
  if (!labels.length) return null;
  return (
    <Stack direction="row" flexWrap="wrap" gap={0.5} sx={{ mt: 0.75 }}>
      {labels.map((label) => (
        <Chip
          key={label}
          label={label}
          size="small"
          variant="outlined"
          sx={{
            height: 'auto',
            maxWidth: '100%',
            borderColor: `rgba(var(--mui-palette-${tone}-mainChannel) / 0.4)`,
            color: `${tone}.main`,
            bgcolor: `rgba(var(--mui-palette-${tone}-mainChannel) / 0.08)`,
            '& .MuiChip-label': {
              px: 0.85,
              py: 0.4,
              fontSize: '0.7rem',
              fontWeight: 700,
              whiteSpace: 'normal',
              lineHeight: 1.6,
            },
          }}
        />
      ))}
    </Stack>
  );
}

function StatusShell({
  tone,
  icon,
  stale,
  children,
}: {
  tone: 'success' | 'warning' | 'error';
  icon: React.ReactNode;
  stale?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Stack
      direction="row"
      gap={1}
      sx={{
        mt: 1,
        p: { xs: 1, sm: 1.15 },
        borderRadius: 1.5,
        border: '1px solid',
        borderColor: `rgba(var(--mui-palette-${tone}-mainChannel) / 0.3)`,
        bgcolor: `rgba(var(--mui-palette-${tone}-mainChannel) / 0.08)`,
        opacity: stale ? 0.55 : 1,
        transition: 'opacity 150ms ease',
      }}
    >
      <Box sx={{ color: `${tone}.main`, display: 'flex', pt: 0.15 }}>{icon}</Box>
      <Box sx={{ minWidth: 0, flex: 1 }}>{children}</Box>
    </Stack>
  );
}

export default function OfferCodeStatus({ result, isChecking, onRemove }: OfferCodeStatusProps) {
  // While re-checking, the previous verdict stays on screen dimmed: replacing it
  // with a spinner on every quantity tick would make the panel flash.
  if (isChecking && result.status === 'idle') {
    return (
      <Stack direction="row" alignItems="center" gap={0.75} sx={{ mt: 1 }}>
        <CircularProgress size={14} />
        <Typography variant="caption" color="text.secondary">
          در حال بررسی کد تخفیف...
        </Typography>
      </Stack>
    );
  }

  if (result.status === 'idle') return null;

  if (result.status === 'error') {
    return (
      <StatusShell
        tone="error"
        stale={isChecking}
        icon={<ErrorOutlineRoundedIcon fontSize="small" />}
      >
        <Typography variant="caption" fontWeight={700} color="error.main" display="block">
          {result.message}
        </Typography>
      </StatusShell>
    );
  }

  if (result.status === 'applied') {
    return (
      <StatusShell
        tone="success"
        stale={isChecking}
        icon={<CheckCircleRoundedIcon fontSize="small" />}
      >
        <Typography variant="caption" fontWeight={800} color="success.main" display="block">
          کد «{result.code}» اعمال شد.
        </Typography>
        {result.discountLabel ? (
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.25 }}>
            {result.discountLabel} از مبلغ سفارش کم شد.
          </Typography>
        ) : null}
        {result.transportFree ? (
          <Stack direction="row" alignItems="center" gap={0.5} sx={{ mt: 0.25 }}>
            <LocalShippingRoundedIcon sx={{ fontSize: 14 }} color="success" />
            <Typography variant="caption" color="text.secondary">
              هزینه ارسال رایگان شد.
            </Typography>
          </Stack>
        ) : null}
        <RestrictionChips labels={result.restrictions} tone="success" />
      </StatusShell>
    );
  }

  return (
    <StatusShell tone="warning" stale={isChecking} icon={<InfoOutlinedIcon fontSize="small" />}>
      <Typography variant="caption" fontWeight={800} color="warning.main" display="block">
        {result.message}
      </Typography>
      {result.hint ? (
        <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.25 }}>
          {result.hint}
        </Typography>
      ) : null}
      <RestrictionChips labels={result.restrictions} tone="warning" />
      <Button
        type="button"
        size="small"
        color="inherit"
        onClick={onRemove}
        sx={{ mt: 0.5, minWidth: 0, px: 1, fontWeight: 700 }}
      >
        حذف کد
      </Button>
    </StatusShell>
  );
}
