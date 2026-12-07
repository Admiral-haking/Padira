import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { prepareWmsIdempotentRequest } from '@/app/admin/wms/wms-idempotency';

describe('WMS bin movement UI idempotency guard', () => {
  it('reuses the exact key and body after a failed/ambiguous same-payload attempt', () => {
    const createKey = () => 'uuid-attempt-1';
    const first = prepareWmsIdempotentRequest(
      { op: 'adjust', barcode: 'ABC', quantityDelta: -1, binCode: 'A-01' },
      null,
      createKey,
    );
    const retry = prepareWmsIdempotentRequest(
      { op: 'adjust', barcode: 'ABC', quantityDelta: -1, binCode: 'A-01' },
      first.attempt,
      () => 'must-not-be-used',
    );

    expect(retry.attempt).toBe(first.attempt);
    expect(retry.body.idempotencyKey).toBe('uuid-attempt-1');
    expect(retry.serializedBody).toBe(first.serializedBody);
  });

  it('creates a new logical attempt when the payload changes or success cleared the ref', () => {
    const first = prepareWmsIdempotentRequest({ op: 'transfer', quantity: 1 }, null, () => 'one');
    const changed = prepareWmsIdempotentRequest(
      { op: 'transfer', quantity: 2 },
      first.attempt,
      () => 'two',
    );
    const afterSuccess = prepareWmsIdempotentRequest(
      { op: 'transfer', quantity: 1 },
      null,
      () => 'three',
    );

    expect(changed.body.idempotencyKey).toBe('two');
    expect(afterSuccess.body.idempotencyKey).toBe('three');
  });

  it.each(['wms-bin-actions.tsx', 'wms-receive-form.tsx'])(
    'keeps an unresolved request attempt in a ref and clears it only on success in %s',
    (fileName) => {
      const source = readFileSync(`src/app/admin/wms/${fileName}`, 'utf8');

      expect(source).toContain('useRef<PendingWmsAttempt | null>(null)');
      expect(source).toContain('prepareWmsIdempotentRequest(');
      expect(source).toContain('pendingAttemptRef.current = request.attempt;');
      expect(source).toContain('body: request.serializedBody');
      const errorGuard = source.indexOf('if (!res');
      const clearAttempt = source.indexOf('pendingAttemptRef.current = null;');
      expect(errorGuard).toBeGreaterThan(-1);
      expect(clearAttempt).toBeGreaterThan(errorGuard);
    },
  );
});
