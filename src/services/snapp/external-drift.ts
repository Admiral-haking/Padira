export type SnappExternalDriftInput = {
  vendorId: string;
  storeId: string;
  sku: string;
  expectedStock?: number;
  observedStock?: number;
  expectedPrice?: number;
  observedPrice?: number;
};

export type SnappExternalDriftObservation = {
  vendorId: string;
  storeId: string;
  sku: string;
  fields: Array<'stock' | 'price'>;
  labels: Array<'stock_mismatch' | 'price_mismatch'>;
  expected: { stock?: number; price?: number };
  observed: { stock?: number; price?: number };
  mutationMode: 'observe';
};

function finiteNumber(value: unknown): number | undefined {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function equalNumber(left: number | undefined, right: number | undefined): boolean {
  return left !== undefined && right !== undefined && left === right;
}

/**
 * Compare the provider snapshot with the site-owned expectation without
 * authorizing a provider mutation. Explicit send/resend actions use their own
 * command path and are intentionally not represented by this observation.
 */
export function buildSnappExternalDriftObservation(
  input: SnappExternalDriftInput,
): SnappExternalDriftObservation | null {
  const expectedStock = finiteNumber(input.expectedStock);
  const observedStock = finiteNumber(input.observedStock);
  const expectedPrice = finiteNumber(input.expectedPrice);
  const observedPrice = finiteNumber(input.observedPrice);
  const stockMismatch =
    expectedStock !== undefined &&
    observedStock !== undefined &&
    !equalNumber(expectedStock, observedStock);
  const priceMismatch =
    expectedPrice !== undefined &&
    observedPrice !== undefined &&
    !equalNumber(expectedPrice, observedPrice);

  if (!stockMismatch && !priceMismatch) return null;

  const fields: Array<'stock' | 'price'> = [];
  const labels: Array<'stock_mismatch' | 'price_mismatch'> = [];
  const expected: { stock?: number; price?: number } = {};
  const observed: { stock?: number; price?: number } = {};

  if (stockMismatch) {
    fields.push('stock');
    labels.push('stock_mismatch');
    expected.stock = expectedStock;
    observed.stock = observedStock;
  }
  if (priceMismatch) {
    fields.push('price');
    labels.push('price_mismatch');
    expected.price = expectedPrice;
    observed.price = observedPrice;
  }

  return {
    vendorId: input.vendorId,
    storeId: input.storeId,
    sku: input.sku,
    fields,
    labels,
    expected,
    observed,
    mutationMode: 'observe',
  };
}
