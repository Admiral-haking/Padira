'use client';

import { Box, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';

import { adminCardSx, adminReadoutSx, faPercent } from './admin-tokens';
import type { StatusTone } from './status-badge';

/**
 * A figure tile for the metric strips at the top of the list pages.
 *
 * The orders page previously coloured the whole tile — background, border,
 * heading, figure, caption and progress bar all derived from a per-status hex
 * triple, with the caption at `${color}99` (60% alpha over a tinted background).
 * Five of those side by side is a swatch board, and the 60%-alpha caption failed
 * contrast outright. Here the card is always the flat neutral card and the tone
 * shows up in exactly two places: a 3px inline-start rule and the share bar.
 */

export interface StatTileProps {
  label: string;
  /** Headline figure. Pre-formatted so the caller controls units and digits. */
  value: ReactNode;
  hint?: ReactNode;
  /** 0–100. Draws the share bar and its caption. */
  share?: number;
  shareLabel?: string;
  tone?: StatusTone;
  icon?: ReactNode;
}

const TONE_COLOR: Record<StatusTone, string> = {
  success: 'success.main',
  warning: 'warning.main',
  critical: 'error.main',
  info: 'info.main',
  neutral: 'text.secondary',
};

const TONE_CHANNEL: Record<StatusTone, string> = {
  success: 'success-mainChannel',
  warning: 'warning-mainChannel',
  critical: 'error-mainChannel',
  info: 'info-mainChannel',
  neutral: 'text-secondaryChannel',
};

export default function StatTile({
  label,
  value,
  hint,
  share,
  shareLabel,
  tone = 'neutral',
  icon,
}: StatTileProps) {
  const accent = TONE_COLOR[tone];
  const channel = TONE_CHANNEL[tone];
  const hasShare = typeof share === 'number' && Number.isFinite(share);
  const clamped = hasShare ? Math.min(100, Math.max(0, share)) : 0;

  return (
    <Stack
      sx={{
        ...adminCardSx,
        height: '100%',
        minWidth: 0,
        gap: 0.75,
        p: { xs: 1.5, md: 1.75 },
        borderInlineStartWidth: 3,
        borderInlineStartColor: accent,
      }}
    >
      <Stack direction="row" alignItems="center" sx={{ gap: 0.75, minWidth: 0 }}>
        {icon ? (
          <Box aria-hidden sx={{ display: 'flex', color: accent, fontSize: 18, flexShrink: 0 }}>
            {icon}
          </Box>
        ) : null}
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ fontWeight: 700, lineHeight: 1.6, minWidth: 0 }}
        >
          {label}
        </Typography>
      </Stack>

      <Typography sx={{ ...adminReadoutSx, fontSize: { xs: '1.15rem', md: '1.3rem' } }}>
        {value}
      </Typography>

      {hint ? (
        <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.7 }}>
          {hint}
        </Typography>
      ) : null}

      {hasShare ? (
        <Stack sx={{ gap: 0.5, mt: 'auto', pt: 0.5 }}>
          <Box
            role="progressbar"
            aria-valuenow={Math.round(clamped)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={shareLabel ?? label}
            sx={{
              height: 6,
              borderRadius: 999,
              overflow: 'hidden',
              bgcolor: `rgba(var(--mui-palette-${channel}) / 0.16)`,
            }}
          >
            <Box sx={{ width: `${clamped}%`, height: '100%', bgcolor: accent }} />
          </Box>
          <Typography variant="caption" color="text.secondary">
            {shareLabel ?? `سهم ${faPercent(clamped)} از کل`}
          </Typography>
        </Stack>
      ) : null}
    </Stack>
  );
}
