import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';

type Schema = {
  required?: string[];
  properties?: Record<string, { type?: string; multipleOf?: number; minLength?: number }>;
};

describe('WMS OpenAPI idempotency contract', () => {
  const contract = parse(readFileSync('docs/wms/openapi.yaml', 'utf8')) as {
    paths: Record<string, unknown>;
    components: { schemas: Record<string, Schema> };
  };

  it('documents decimal receipts with a bin and nonblank idempotency key', () => {
    const receipt = contract.components.schemas.ReceiveStockRequest;

    expect(receipt.required).toEqual(
      expect.arrayContaining(['barcode', 'quantity', 'binCode', 'idempotencyKey']),
    );
    expect(receipt.properties?.quantity).toMatchObject({ type: 'number', multipleOf: 0.001 });
    expect(receipt.properties?.binCode?.minLength).toBe(1);
    expect(receipt.properties?.idempotencyKey?.minLength).toBe(1);
  });

  it('documents movement POST keys for every client-delta operation', () => {
    expect(contract.paths['/movements']).toBeDefined();
    for (const schemaName of ['WmsShipmentRequest', 'WmsAdjustmentRequest', 'WmsTransferRequest']) {
      const schema = contract.components.schemas[schemaName];
      expect(schema.required).toContain('idempotencyKey');
      expect(schema.properties?.idempotencyKey?.minLength).toBe(1);
    }

    expect(contract.components.schemas.WmsRollbackRequest.required).not.toContain('idempotencyKey');
  });
});
