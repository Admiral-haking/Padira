import { describe, expect, it } from 'vitest';

import {
  normalizeAlertEvent,
  normalizeAuditEvent,
  normalizeMovementEvent,
  sortTimelineDesc,
} from '@/services/inventory/inventory-event-timeline';

const VARIANT_ID = '6a5ad22a71b05a83fe9dc2a4';
const OTHER_VARIANT_ID = '6a5ad22a71b05a83fe9dc2a5';

describe('inventory event timeline normalizer', () => {
  it('reads the quantity change from this variant only, not a sibling line', () => {
    const event = normalizeMovementEvent(
      {
        _id: 'm1',
        createdAt: new Date('2026-07-27T10:00:00Z'),
        channel: 'digikala',
        operation: 'deduct',
        externalOrderId: 'DKC-1',
        adjustments: [
          {
            variantId: OTHER_VARIANT_ID,
            appliedDelta: -9,
            baseQuantityBefore: 50,
            baseQuantityAfter: 41,
            shortfall: 0,
          },
          {
            variantId: VARIANT_ID,
            requestedDelta: -3,
            appliedDelta: -2,
            baseQuantityBefore: 4,
            baseQuantityAfter: 2,
            shortfall: 1,
          },
        ],
      },
      VARIANT_ID,
    );

    expect(event.quantity).toEqual({ before: 4, after: 2, delta: -2, shortfall: 1 });
    expect(event.severity).toBe('critical');
    expect(event.channel).toBe('دیجی‌کالا');
    expect(event.facts.map((fact) => fact.label)).toContain('کسری');
  });

  it('does not invent a quantity change when the ledger row has no line for the variant', () => {
    const event = normalizeMovementEvent(
      {
        _id: 'm2',
        channel: 'snapp',
        operation: 'restore',
        adjustments: [{ variantId: OTHER_VARIANT_ID, appliedDelta: 2 }],
      },
      VARIANT_ID,
    );

    expect(event.quantity).toBeUndefined();
    expect(event.severity).toBe('medium');
  });

  it('surfaces actor and reason from an admin stock edit', () => {
    const event = normalizeAuditEvent({
      _id: 'a1',
      createdAt: new Date('2026-07-27T09:00:00Z'),
      severity: 'high',
      summary: 'ویرایش موجودی',
      action: 'update',
      actorName: 'مدیر',
      actorPhone: '+989120000000',
      changes: [
        { field: 'inventory.baseQuantity', before: 10, after: 4 },
        { field: 'sku', before: 'A', after: 'B' },
      ],
      metadata: { reason: 'شمارش انبار' },
    });

    expect(event.quantity).toEqual({ before: 10, after: 4, delta: -6 });
    expect(event.actor).toBe('مدیر · +989120000000');
    expect(event.reason).toBe('شمارش انبار');
    // The quantity change is rendered as its own badge, so it must not be
    // duplicated in the fact chips.
    expect(event.facts.some((fact) => fact.label === 'inventory.baseQuantity')).toBe(false);
    expect(event.facts.some((fact) => fact.label === 'sku')).toBe(true);
  });

  it('maps alert metadata keys to a quantity change', () => {
    const event = normalizeAlertEvent({
      _id: 'e1',
      level: 'warning',
      message: 'external_stock_change',
      metadata: { previousQuantity: 7, nextQuantity: 3, channel: 'basalaam', shortfall: 0 },
    });

    expect(event.quantity).toMatchObject({ before: 7, after: 3, delta: -4 });
    expect(event.channel).toBe('باسلام');
    expect(event.facts.some((fact) => fact.label === 'کسری')).toBe(false);
  });

  it('merges the three sources newest first', () => {
    const sorted = sortTimelineDesc([
      normalizeAlertEvent({ _id: 'e', createdAt: new Date('2026-07-01T00:00:00Z') }),
      normalizeAuditEvent({ _id: 'a', createdAt: new Date('2026-07-03T00:00:00Z') }),
      normalizeMovementEvent({ _id: 'm', createdAt: new Date('2026-07-02T00:00:00Z') }, VARIANT_ID),
    ]);

    expect(sorted.map((event) => event.id)).toEqual(['a', 'm', 'e']);
  });
});
