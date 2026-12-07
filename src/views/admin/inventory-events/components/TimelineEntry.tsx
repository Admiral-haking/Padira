'use client';

import { useState } from 'react';
import { Box, Button, Chip, Paper, Stack, Typography } from '@mui/material';
import {
  ExpandMoreRounded,
  Inventory2Rounded,
  ManageAccountsRounded,
  WarningAmberRounded,
} from '@mui/icons-material';

import {
  EVENT_TYPE_LABELS,
  formatEventTime,
  numberFormatter,
  severityColor,
  type InventoryTimelineEvent,
} from '../inventory-events-types';

const TYPE_ICONS = {
  movement: Inventory2Rounded,
  audit: ManageAccountsRounded,
  alert: WarningAmberRounded,
} as const;

const FACT_TONE_COLORS = {
  default: 'text.secondary',
  positive: 'success.main',
  negative: 'error.main',
  warning: 'warning.main',
} as const;

function QuantityChange({
  quantity,
}: {
  quantity: NonNullable<InventoryTimelineEvent['quantity']>;
}) {
  const rising = quantity.delta > 0;
  return (
    <Stack
      direction="row"
      spacing={0.75}
      alignItems="center"
      sx={{
        px: 1,
        py: 0.5,
        borderRadius: 1.25,
        border: 1,
        borderColor: rising ? 'success.light' : 'error.light',
        bgcolor: rising
          ? 'rgba(var(--mui-palette-success-mainChannel) / 0.08)'
          : 'rgba(var(--mui-palette-error-mainChannel) / 0.08)',
        alignSelf: 'flex-start',
      }}
    >
      <Typography variant="caption" color="text.secondary">
        موجودی اصلی
      </Typography>
      <Typography variant="body2" fontWeight={800} dir="ltr">
        {numberFormatter.format(quantity.before)} → {numberFormatter.format(quantity.after)}
      </Typography>
      <Chip
        size="small"
        color={rising ? 'success' : 'error'}
        label={`${rising ? '+' : '−'}${numberFormatter.format(Math.abs(quantity.delta))}`}
      />
      {quantity.shortfall ? (
        <Chip
          size="small"
          color="error"
          variant="outlined"
          label={`کسری ${numberFormatter.format(quantity.shortfall)}`}
        />
      ) : null}
    </Stack>
  );
}

export default function TimelineEntry({ event }: { event: InventoryTimelineEvent }) {
  const [showRaw, setShowRaw] = useState(false);
  const Icon = TYPE_ICONS[event.type];
  const tone = severityColor(event.severity);

  return (
    <Stack direction="row" spacing={1.5} sx={{ position: 'relative' }}>
      {/* Rail marker: the dot sits on the vertical line drawn by the parent. */}
      <Box
        sx={{
          mt: 1.5,
          width: 30,
          height: 30,
          flexShrink: 0,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          border: 2,
          borderColor: tone === 'default' ? 'divider' : `${tone}.main`,
          bgcolor: 'background.paper',
          color: tone === 'default' ? 'text.secondary' : `${tone}.main`,
          zIndex: 1,
        }}
      >
        <Icon sx={{ fontSize: 17 }} />
      </Box>

      <Paper
        elevation={0}
        sx={{
          flex: 1,
          minWidth: 0,
          p: 1.5,
          borderRadius: 2,
          border: 1,
          borderColor:
            tone === 'error' ? 'error.light' : tone === 'warning' ? 'warning.light' : 'divider',
        }}
      >
        <Stack spacing={0.9}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={0.75}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', sm: 'center' }}
          >
            <Typography variant="subtitle2" fontWeight={900} sx={{ overflowWrap: 'anywhere' }}>
              {event.title}
            </Typography>
            <Stack direction="row" spacing={0.5} alignItems="center" flexShrink={0}>
              <Chip size="small" variant="outlined" label={EVENT_TYPE_LABELS[event.type]} />
              <Typography variant="caption" color="text.secondary" dir="ltr">
                {formatEventTime(event.at)}
              </Typography>
            </Stack>
          </Stack>

          {event.quantity ? <QuantityChange quantity={event.quantity} /> : null}

          {event.facts.length ? (
            <Stack direction="row" gap={0.75} flexWrap="wrap" useFlexGap>
              {event.facts.map((fact, index) => (
                <Typography
                  key={`${fact.label}-${index}`}
                  variant="caption"
                  sx={{
                    px: 0.85,
                    py: 0.3,
                    borderRadius: 1,
                    bgcolor: 'action.hover',
                    color: FACT_TONE_COLORS[fact.tone ?? 'default'],
                  }}
                >
                  <Box component="span" sx={{ color: 'text.disabled', ml: 0.5 }}>
                    {fact.label}:
                  </Box>
                  {fact.value}
                </Typography>
              ))}
            </Stack>
          ) : null}

          {event.summary ? (
            <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
              {event.summary}
            </Typography>
          ) : null}

          <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
            {event.source ? (
              <Typography variant="caption" color="text.disabled" dir="ltr" noWrap>
                {event.source}
              </Typography>
            ) : (
              <span />
            )}
            {event.raw ? (
              <Button
                size="small"
                onClick={() => setShowRaw((current) => !current)}
                endIcon={
                  <ExpandMoreRounded
                    sx={{ transform: showRaw ? 'rotate(180deg)' : 'none', transition: '0.2s' }}
                  />
                }
              >
                جزئیات فنی
              </Button>
            ) : null}
          </Stack>

          {showRaw && event.raw ? (
            <Box
              component="pre"
              dir="ltr"
              sx={{
                m: 0,
                p: 1,
                borderRadius: 1.25,
                bgcolor: 'action.hover',
                fontSize: '0.7rem',
                overflowX: 'auto',
              }}
            >
              {JSON.stringify(event.raw, null, 2)}
            </Box>
          ) : null}
        </Stack>
      </Paper>
    </Stack>
  );
}
