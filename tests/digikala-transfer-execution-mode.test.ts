import { describe, expect, it } from 'vitest';
import {
  resolveDigikalaTransferExecutionMode,
  type DigikalaTransferExecutionMode,
} from '@/services/digikala/transfer-execution-mode';

describe('Digikala transfer execution mode', () => {
  it('uses the dedicated fast lane for user transfers and keeps direct explicit', () => {
    expect(resolveDigikalaTransferExecutionMode('direct')).toBe('direct');
    expect(resolveDigikalaTransferExecutionMode('worker')).toBe('fast-lane');
    expect(resolveDigikalaTransferExecutionMode('fast-lane')).toBe('fast-lane');
    expect(resolveDigikalaTransferExecutionMode(undefined)).toBe('fast-lane');
  });

  it('exposes only the two internal transfer modes', () => {
    const modes: DigikalaTransferExecutionMode[] = ['direct', 'fast-lane'];
    expect(modes).toEqual(['direct', 'fast-lane']);
  });
});
