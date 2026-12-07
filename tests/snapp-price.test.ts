import { describe, expect, it } from 'vitest';
import {
  snappLineFinal,
  snappOrderAmount,
  snappOrderMoneyToRial,
  snappProductMoneyToToman,
} from '@/snapp/utils/price';

describe('Snapp order price helpers', () => {
  it('normalizes raw Snapp order money to rial', () => {
    expect(snappOrderMoneyToRial(125_000)).toBe(1_250_000);
  });

  it('keeps Snapp product prices in toman for local display', () => {
    expect(snappProductMoneyToToman(125_000)).toBe(125_000);
  });

  it('normalizes final line and fallback derived prices', () => {
    expect(snappLineFinal({ final_price: 125_000 })).toBe(1_250_000);
    expect(
      snappLineFinal({
        final_price: 0,
        original_price: 150_000,
        discount_amount: 25_000,
      }),
    ).toBe(1_250_000);
  });

  it('sums normalized order lines', () => {
    expect(snappOrderAmount([{ final_price: 125_000 }, { final_price: 75_000 }])).toBe(2_000_000);
  });
});
