import { describe, expect, it } from 'vitest';
import {
  describeOfferRejection,
  describeOfferRestrictions,
} from '@/services/orders/offer-messages';

// Intl formats these in Persian digits with the Arabic thousands separator
// (U+066C), so assertions normalize to ASCII before matching on the amount.
const toLatinDigits = (value: string) =>
  value.replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit))).replace(/٬/g, ',');

describe('describeOfferRejection', () => {
  it('names the threshold and the shortfall for a minimum-spend code', () => {
    const { message, hint } = describeOfferRejection('min_subtotal', {
      restrictions: { minOrderSubtotal: 2_000_000 },
      subtotal: 1_550_000,
    });

    expect(toLatinDigits(message)).toContain('2,000,000');
    expect(hint).toBeDefined();
    // 2,000,000 - 1,550,000 = 450,000 still to add.
    expect(toLatinDigits(hint!)).toContain('450,000');
  });

  it('falls back to a generic minimum message when the threshold is unknown', () => {
    const { message, hint } = describeOfferRejection('min_subtotal');

    expect(message).toContain('حداقل مبلغ');
    expect(hint).toBeUndefined();
  });

  it('drops the shortfall hint once the cart already clears the threshold', () => {
    const { hint } = describeOfferRejection('min_subtotal', {
      restrictions: { minOrderSubtotal: 2_000_000 },
      subtotal: 2_400_000,
    });

    expect(hint).toBeUndefined();
  });

  it('covers every reason the cart validator can return', () => {
    const reasons = [
      'code_required',
      'not_found',
      'inactive',
      'not_started',
      'expired',
      'usage_limit_reached',
      'user_required',
      'user_not_allowed',
      'first_order_only',
      'cart_recovery_only',
      'per_user_limit_reached',
      'no_eligible_lines',
      'min_subtotal',
      'invalid_percentage_amount',
      'invalid_absolute_amount',
      'unsupported_type',
    ];

    for (const reason of reasons) {
      const { message } = describeOfferRejection(reason);
      expect(message.length, `missing copy for ${reason}`).toBeGreaterThan(0);
      expect(message, `unhandled reason ${reason}`).not.toBe('این کد تخفیف قابل استفاده نیست.');
    }
  });

  it('states the per-user cap when the customer has used up their share', () => {
    const { message } = describeOfferRejection('per_user_limit_reached', {
      restrictions: { usageLimitPerUser: 2 },
    });

    expect(toLatinDigits(message)).toContain('2 بار');
  });
});

describe('describeOfferRestrictions', () => {
  it('lists the conditions attached to a code', () => {
    const labels = describeOfferRestrictions({
      type: 'percentage',
      amount: 15,
      minOrderSubtotal: 2_000_000,
      firstOrderOnly: true,
      usageLimitPerUser: 1,
      limitedToSelection: true,
    });

    expect(toLatinDigits(labels.join('|'))).toContain('15٪ تخفیف');
    expect(toLatinDigits(labels.join('|'))).toContain('حداقل خرید 2,000,000 تومان');
    expect(labels).toContain('فقط برای اولین خرید');
    expect(labels).toContain('فقط روی کالاهای مشمول این کد');
  });

  it('describes a free-shipping code by what it gives', () => {
    expect(describeOfferRestrictions({ type: 'transport' })).toContain('ارسال رایگان');
  });

  it('returns nothing when the code carries no conditions', () => {
    expect(describeOfferRestrictions(undefined)).toEqual([]);
    expect(describeOfferRestrictions({})).toEqual([]);
  });
});
