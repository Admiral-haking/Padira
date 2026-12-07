import { describe, expect, it } from 'vitest';
import { decodeCursor, encodeCursor } from '@/integrations/ai/resources';

describe('AI integration resource contracts', () => {
  it('round-trips a bounded incremental cursor', () => {
    const cursor = encodeCursor({
      updatedAt: new Date('2026-01-02T03:04:05.000Z'),
      id: '507f1f77bcf86cd799439011',
    });
    expect(decodeCursor(cursor)).toEqual({
      updatedAt: new Date('2026-01-02T03:04:05.000Z'),
      id: '507f1f77bcf86cd799439011',
    });
  });
  it('rejects malformed cursors', () => {
    expect(decodeCursor('not-a-cursor')).toBeNull();
  });
});
