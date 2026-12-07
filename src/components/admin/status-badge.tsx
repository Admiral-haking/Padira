'use client';

import { Box, Stack, Typography } from '@mui/material';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import ErrorRoundedIcon from '@mui/icons-material/ErrorRounded';
import WarningRoundedIcon from '@mui/icons-material/WarningRounded';
import InfoRoundedIcon from '@mui/icons-material/InfoRounded';
import RadioButtonUncheckedRoundedIcon from '@mui/icons-material/RadioButtonUncheckedRounded';
import type { SvgIconComponent } from '@mui/icons-material';
import type { ReactNode } from 'react';

/**
 * A status indicator that never relies on colour alone.
 *
 * The dashboard redesign ran this project's palette through the dataviz
 * validator and turned up two defects that apply just as much here:
 *
 *   [FAIL] chroma floor        #0E7490 (info) at 0.094 — reads gray
 *   [FAIL] normal-vision floor #DC2626 ↔ #D97706  ΔE 14.4, under the 15 floor
 *
 * So `error` and `warning` are genuinely hard to tell apart on this palette even
 * with full colour vision, and `info` barely reads as a hue at all. Every badge
 * therefore ships an icon and a text label alongside the tint — the colour is
 * reinforcement, never the carrier.
 *
 * This replaces the pages' loose `<Chip color="...">` usage, where a filled
 * error chip and a filled warning chip were two words in near-identical red.
 */

export type StatusTone = 'success' | 'warning' | 'critical' | 'info' | 'neutral';

const TONE_ICON: Record<StatusTone, SvgIconComponent> = {
  success: CheckCircleRoundedIcon,
  warning: WarningRoundedIcon,
  critical: ErrorRoundedIcon,
  info: InfoRoundedIcon,
  neutral: RadioButtonUncheckedRoundedIcon,
};

const TONE_PALETTE: Record<StatusTone, string> = {
  success: 'success',
  warning: 'warning',
  critical: 'error',
  info: 'info',
  neutral: 'text',
};

/** Channel-based tint so one definition covers both colour schemes. */
function toneSx(tone: StatusTone) {
  if (tone === 'neutral') {
    return {
      color: 'text.secondary',
      bgcolor: 'rgba(var(--mui-palette-text-secondaryChannel) / 0.08)',
      borderColor: 'rgba(var(--mui-palette-text-secondaryChannel) / 0.24)',
    };
  }
  const key = TONE_PALETTE[tone];
  return {
    color: `${key}.main`,
    bgcolor: `rgba(var(--mui-palette-${key}-mainChannel) / 0.1)`,
    borderColor: `rgba(var(--mui-palette-${key}-mainChannel) / 0.3)`,
  };
}

export interface StatusBadgeProps {
  tone?: StatusTone;
  label: ReactNode;
  /** Overrides the tone's default icon; `null` drops it (already-iconed rows). */
  icon?: ReactNode | null;
  size?: 'small' | 'medium';
  /** Fills the available inline width — used inside stacked mobile cards. */
  fullWidth?: boolean;
  title?: string;
}

export default function StatusBadge({
  tone = 'neutral',
  label,
  icon,
  size = 'small',
  fullWidth = false,
  title,
}: StatusBadgeProps) {
  const ToneIcon = TONE_ICON[tone];
  const glyph = icon === null ? null : (icon ?? <ToneIcon sx={{ fontSize: 'inherit' }} />);
  const small = size === 'small';

  return (
    <Stack
      direction="row"
      alignItems="center"
      gap={0.5}
      title={title}
      sx={{
        ...toneSx(tone),
        display: fullWidth ? 'flex' : 'inline-flex',
        maxWidth: '100%',
        minWidth: 0,
        border: '1px solid',
        borderRadius: 1,
        px: small ? 0.75 : 1,
        py: small ? 0.25 : 0.5,
        // Icon and label share one font-size so the glyph tracks the text.
        fontSize: small ? 12 : 13,
        lineHeight: 1.6,
      }}
    >
      {glyph ? (
        <Box component="span" sx={{ display: 'flex', flexShrink: 0, fontSize: small ? 14 : 16 }}>
          {glyph}
        </Box>
      ) : null}
      <Typography
        component="span"
        sx={{
          fontSize: 'inherit',
          fontWeight: 700,
          color: 'inherit',
          minWidth: 0,
          overflowWrap: 'anywhere',
          whiteSpace: 'normal',
        }}
      >
        {label}
      </Typography>
    </Stack>
  );
}
