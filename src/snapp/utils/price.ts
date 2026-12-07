type SnappPricedLine = {
  quantity?: number;
  canceled_quantity?: number;
  original_price?: number;
  discount_amount?: number;
  final_price?: number;
};

function num(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function snappOrderMoneyToRial(value: unknown): number {
  return num(value) * 10;
}

/**
 * Snapp's product API works in تومان — the same unit we store locally — so product
 * money passes through unchanged. (Order money is the exception: it arrives one
 * digit lower than the rial unit used internally, hence snappOrderMoneyToRial.)
 */
export function snappProductMoneyToToman(value: unknown): number {
  return num(value);
}

/**
 * Resolve a Snapp order line's final price (in ریال) defensively. Snapp order
 * prices arrive one digit lower than the rial unit used internally, so raw
 * order money is normalized with ×10. Snapp sometimes returns final_price as
 * 0 / missing while original_price + discount_amount are present, which made
 * orders show «۰ تومان». Fall back to original_price − discount_amount in that case.
 */
export function snappLineFinal(line: SnappPricedLine): number {
  const final = num(line.final_price);
  if (final > 0) return snappOrderMoneyToRial(final);
  const derived = num(line.original_price) - num(line.discount_amount);
  return derived > 0 ? snappOrderMoneyToRial(derived) : snappOrderMoneyToRial(final);
}

/** Sum of every line's final price for an order (ریال). */
export function snappOrderAmount(lines: SnappPricedLine[]): number {
  return lines.reduce((total, line) => total + snappLineFinal(line), 0);
}
