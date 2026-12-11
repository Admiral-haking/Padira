'use client';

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
    <span className="flex size-8 items-center justify-center text-center text-sm font-semibold leading-none tabular-nums text-white">
      {value}
    </span>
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
    return <div className="h-12 w-[120px] lg:w-56" aria-hidden="true" />;
  }

  const totalSeconds = Math.floor(remaining / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return (
    <div
      className="flex min-h-12 shrink-0 items-center gap-2 rounded-lg bg-white/10 px-2 py-2 text-white md:px-4"
      // One readable string for assistive tech instead of six separate digits.
      role="timer"
      aria-label={`تا پایان شگفت‌انگیزهای امروز ${hours} ساعت و ${minutes} دقیقه مانده`}
    >
      <span className="hidden items-center self-stretch whitespace-nowrap border-e border-white/25 pe-4 text-sm font-semibold text-white lg:inline-flex">
        تا پایان
      </span>
      {/* Fixed H:M:S order regardless of direction — a clock is not mirrored in RTL. */}
      <div dir="ltr" className="flex items-center gap-1" aria-hidden="true">
        <Cell value={pad(hours)} />
        <span className="text-sm text-white">:</span>
        <Cell value={pad(minutes)} />
        <span className="text-sm text-white">:</span>
        <Cell value={pad(seconds)} />
      </div>
    </div>
  );
}
