'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ChevronDown, Package, TriangleAlert, UserRoundCog } from 'lucide-react';
import { cn } from '@/lib/utils';

import {
  EVENT_TYPE_LABELS,
  formatEventTime,
  numberFormatter,
  severityColor,
  type InventoryTimelineEvent,
} from '../inventory-events-types';

const TYPE_ICONS = {
  movement: Package,
  audit: UserRoundCog,
  alert: TriangleAlert,
} as const;

const FACT_TONE_CLASSES = {
  default: 'text-muted-foreground',
  positive: 'text-emerald-700 dark:text-emerald-300',
  negative: 'text-destructive',
  warning: 'text-amber-700 dark:text-amber-300',
} as const;

const MARKER_TONE_CLASSES = {
  default: 'border-border text-muted-foreground',
  info: 'border-sky-500 text-sky-700 dark:text-sky-300',
  warning: 'border-amber-500 text-amber-700 dark:text-amber-300',
  error: 'border-destructive text-destructive',
  success: 'border-emerald-500 text-emerald-700 dark:text-emerald-300',
} as const;

const CARD_TONE_CLASSES = {
  default: 'border-border',
  info: 'border-sky-500/30',
  warning: 'border-amber-500/40',
  error: 'border-destructive/40',
  success: 'border-emerald-500/30',
} as const;

function QuantityChange({
  quantity,
}: {
  quantity: NonNullable<InventoryTimelineEvent['quantity']>;
}) {
  const rising = quantity.delta > 0;
  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-x-2 gap-y-1 self-start rounded-md border px-3 py-1.5',
        rising
          ? 'border-emerald-500/30 bg-emerald-500/5'
          : 'border-destructive/30 bg-destructive/5',
      )}
    >
      <span className="text-xs text-muted-foreground">موجودی اصلی</span>
      <span className="text-sm font-bold" dir="ltr">
        {numberFormatter.format(quantity.before)} → {numberFormatter.format(quantity.after)}
      </span>
      <Badge
        variant="outline"
        className={
          rising
            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
            : 'border-destructive/40 bg-destructive/10 text-destructive'
        }
      >
        {(rising ? '+' : '−') + numberFormatter.format(Math.abs(quantity.delta))}
      </Badge>
      {quantity.shortfall ? (
        <Badge variant="outline" className="border-destructive/40 text-destructive">
          کسری {numberFormatter.format(quantity.shortfall)}
        </Badge>
      ) : null}
    </div>
  );
}

export default function TimelineEntry({ event }: { event: InventoryTimelineEvent }) {
  const [showRaw, setShowRaw] = useState(false);
  const Icon = TYPE_ICONS[event.type];
  const tone = severityColor(event.severity);

  return (
    <article className="relative flex min-w-0 gap-3">
      {/* Rail marker: the dot sits on the vertical line drawn by the parent. */}
      <div
        className={cn(
          'z-10 mt-3 grid size-[30px] shrink-0 place-items-center rounded-full border-2 bg-background',
          MARKER_TONE_CLASSES[tone],
        )}
      >
        <Icon aria-hidden="true" className="size-4" />
      </div>

      <div
        className={cn('min-w-0 flex-1 space-y-2 rounded-lg border p-3', CARD_TONE_CLASSES[tone])}
      >
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <h3 className="break-words text-sm font-black">{event.title}</h3>
          <div className="flex shrink-0 items-center gap-2">
            <Badge variant="outline">{EVENT_TYPE_LABELS[event.type]}</Badge>
            <span className="text-xs text-muted-foreground" dir="ltr">
              {formatEventTime(event.at)}
            </span>
          </div>
        </div>

        {event.quantity ? <QuantityChange quantity={event.quantity} /> : null}

        {event.facts.length ? (
          <div className="flex flex-wrap gap-2">
            {event.facts.map((fact, index) => (
              <span
                key={fact.label + '-' + index}
                className={cn(
                  'rounded-md bg-muted px-2 py-1 text-xs',
                  FACT_TONE_CLASSES[fact.tone ?? 'default'],
                )}
              >
                <span className="me-1 text-muted-foreground">{fact.label}:</span>
                {fact.value}
              </span>
            ))}
          </div>
        ) : null}

        {event.summary ? (
          <p className="break-words text-xs text-muted-foreground">{event.summary}</p>
        ) : null}

        <div className="flex items-center justify-between gap-2">
          {event.source ? (
            <span className="truncate text-xs text-muted-foreground" dir="ltr">
              {event.source}
            </span>
          ) : (
            <span />
          )}
          {event.raw ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setShowRaw((current) => !current)}
              aria-expanded={showRaw}
            >
              جزئیات فنی
              <ChevronDown
                aria-hidden="true"
                className={cn('size-4 transition-transform', showRaw && 'rotate-180')}
              />
            </Button>
          ) : null}
        </div>

        {showRaw && event.raw ? (
          <pre dir="ltr" className="m-0 overflow-x-auto rounded-md bg-muted p-3 text-xs">
            {JSON.stringify(event.raw, null, 2)}
          </pre>
        ) : null}
      </div>
    </article>
  );
}
