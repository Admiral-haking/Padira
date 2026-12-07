import { describe, expect, it } from 'vitest';
import { estimateDeliveryEta } from '@/services/orders/etaService';

// Fixed reference date: 2025-01-06 is a Monday (getDay() === 1) at 10:00, before cutoff.
const beforeCutoff = new Date('2025-01-06T10:00:00');
const afterCutoff = new Date('2025-01-06T18:00:00');

describe('estimateDeliveryEta', () => {
  it('adds no handling day for in-stock orders before the daily cutoff', () => {
    const near = estimateDeliveryEta({ province: 'تهران', inStock: true, now: beforeCutoff });
    // origin province: 1-2 transit + 0 handling
    expect(near.minDays).toBe(1);
    expect(near.maxDays).toBe(2);
  });

  it('adds a handling day when ordered after the cutoff', () => {
    const near = estimateDeliveryEta({ province: 'تهران', inStock: true, now: afterCutoff });
    expect(near.minDays).toBe(2);
    expect(near.maxDays).toBe(3);
  });

  it('gives remote provinces a longer transit window', () => {
    const remote = estimateDeliveryEta({
      province: 'سیستان و بلوچستان',
      inStock: true,
      now: beforeCutoff,
    });
    expect(remote.minDays).toBeGreaterThanOrEqual(4);
    expect(remote.maxDays).toBeGreaterThanOrEqual(remote.minDays);
  });

  it('honours admin-set per-carrier transit overrides', () => {
    const override = estimateDeliveryEta({
      province: 'تهران',
      inStock: true,
      etaDaysMin: 5,
      etaDaysMax: 7,
      now: beforeCutoff,
    });
    // 0 handling + explicit 5..7 transit
    expect(override.minDays).toBe(5);
    expect(override.maxDays).toBe(7);
  });

  it('produces a non-empty Persian range and date label', () => {
    const eta = estimateDeliveryEta({ province: 'اصفهان', inStock: true, now: beforeCutoff });
    expect(eta.rangeLabel).toContain('روز کاری');
    expect(eta.dateLabel.length).toBeGreaterThan(0);
  });

  it('adds a handling day for out-of-stock items even before cutoff', () => {
    const oos = estimateDeliveryEta({ province: 'تهران', inStock: false, now: beforeCutoff });
    expect(oos.minDays).toBe(2);
  });
});
