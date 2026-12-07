'use client';

import { Stack, Typography } from '@mui/material';
import { useEffect, useState } from 'react';

/** Two digits, Persian numerals, so the row does not jitter as values change. */
function pad(value: number): string {
  return new Intl.NumberFormat('fa-IR', {
    minimumIntegerDigits: 2,
    useGrouping: false,
  }).format(Math.max(0, value));
}

function msUntilMidnight(now: Date): number {
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  return midnight.getTime() - now.getTime();
}

function Cell({ value }: { value: string }) {
  return (
    <Typography
      component="span"
      sx={{
        display: 'flex',
        width: 32,
        height: 32,
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        fontSize: 14,
        fontWeight: 600,
        lineHeight: 1,
        color: 'common.white',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {value}
    </Typography>
  );
}

/**
 * Countdown for the deals row, running to local midnight and resetting daily.
 *
 * There is no campaign end-time in the data model, so a stored deadline would
 * mean an operator has to remember to extend it — and a countdown stuck at zero
 * is worse than no countdown. A rolling daily window is always truthful: the
 * discount set really is what is on offer for the rest of today.
 */
export default function DealCountdown() {
  // Starts null and fills in after mount. Rendering a real time on the server
  // would hydrate against a different client clock, and the timestamp would be
  // frozen at build/render time anyway.
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setRemaining(msUntilMidnight(new Date()));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Reserve the row's height either way so the heading does not jump on hydration.
  if (remaining === null) {
    return <Stack direction="row" sx={{ width: { xs: 120, lg: 224 }, height: 48 }} aria-hidden />;
  }

  const totalSeconds = Math.floor(remaining / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return (
    <Stack
      direction="row"
      alignItems="center"
      gap={1}
      sx={{
        flexShrink: 0,
        minHeight: 48,
        px: { xs: 1, md: 2 },
        py: 1,
        borderRadius: 1,
        color: 'common.white',
        bgcolor: 'rgba(255,255,255,.1)',
      }}
      // One readable string for assistive tech instead of six separate digits.
      role="timer"
      aria-label={`تا پایان شگفت‌انگیزهای امروز ${hours} ساعت و ${minutes} دقیقه مانده`}
    >
      <Typography
        component="span"
        sx={{
          display: { xs: 'none', lg: 'inline-flex' },
          alignItems: 'center',
          alignSelf: 'stretch',
          pe: 2,
          borderInlineEnd: '1px solid rgba(255,255,255,.25)',
          fontSize: 14,
          fontWeight: 600,
          color: 'common.white',
          whiteSpace: 'nowrap',
        }}
      >
        تا پایان
      </Typography>
      {/* Fixed H:M:S order regardless of direction — a clock is not mirrored in RTL. */}
      <Stack direction="row" alignItems="center" gap={0.5} sx={{ direction: 'ltr' }} aria-hidden>
        <Cell value={pad(hours)} />
        <Typography component="span" sx={{ fontSize: 14, color: 'common.white' }}>
          :
        </Typography>
        <Cell value={pad(minutes)} />
        <Typography component="span" sx={{ fontSize: 14, color: 'common.white' }}>
          :
        </Typography>
        <Cell value={pad(seconds)} />
      </Stack>
    </Stack>
  );
}
