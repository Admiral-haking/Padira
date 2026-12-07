import { describe, expect, it } from 'vitest';
import { operationStatus } from '@/services/digikala/transfer-operation';

describe('Digikala transfer operation aggregate status', () => {
  it('does not hide a failed chunk behind a running chunk', () => {
    expect(operationStatus([{ status: 'running' }, { status: 'failed' }])).toBe('partial');
  });

  it('keeps a pending read-back visible beside a running chunk', () => {
    expect(operationStatus([{ status: 'running' }, { status: 'pending_reconciliation' }])).toBe(
      'partial',
    );
  });

  it('does not hide a partial child behind a running child', () => {
    expect(operationStatus([{ status: 'running' }, { status: 'partial' }])).toBe('partial');
  });

  it('reports only-pending chunks as pending reconciliation', () => {
    expect(operationStatus([{ status: 'pending_reconciliation' }])).toBe('pending_reconciliation');
  });
});
