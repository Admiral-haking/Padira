import { describe, expect, it } from 'vitest';
import {
  normalizeAdminAlert,
  redactAlertDetails,
  dedupeAlerts,
  transferAlert,
} from '@/components/admin/admin-alerts';

const base = {
  id: 'a1',
  category: 'transfer' as const,
  title: 'x',
  message: 'x',
  persistent: false,
  createdAt: '2026-01-01T00:00:00.000Z',
};

describe('admin alert contract', () => {
  it('does not report transfer success without read-back evidence', () => {
    expect(normalizeAdminAlert({ ...base, severity: 'success' }).severity).toBe('warning');
    expect(
      normalizeAdminAlert({
        ...base,
        severity: 'success',
        details: { readback: { verified: true } },
      }).severity,
    ).toBe('success');
  });
  it('maps mismatch and timeout to non-success states', () => {
    expect(transferAlert({ id: 'm', status: 'readback_mismatch', message: 'm' }).severity).toBe(
      'warning',
    );
    expect(transferAlert({ id: 't', status: 'timeout_unknown', message: 't' }).severity).toBe(
      'pending',
    );
  });
  it('redacts credentials recursively', () => {
    expect(redactAlertDetails({ apiKey: 'secret', nested: { password: 'secret' } })).toEqual({
      apiKey: '[REDACTED]',
      nested: { password: '[REDACTED]' },
    });
  });

  it('deduplicates identical warnings even when each event has a new id', () => {
    const first = { ...base, id: 'a1', severity: 'warning' as const };
    const second = { ...base, id: 'a2', severity: 'warning' as const };
    expect(dedupeAlerts([first, second])).toHaveLength(1);
  });
});
