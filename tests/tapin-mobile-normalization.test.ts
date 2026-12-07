import { describe, expect, it } from 'vitest';
import { normalizeIranMobile } from '@/utils/iran-mobile';
import { invoiceToTapin } from '@/services/tapin/invoice';
import { tapinRegisterSchema } from '@/services/tapin/validation';

const shipmentOptions = {
  provinceCode: 1,
  cityCode: 1,
  boxId: 3,
  packetType: 2 as const,
  packageWeight: 100,
  orderType: 1 as const,
  registerType: 0 as const,
  contentType: 1 as const,
  hasInsurance: true,
};

describe('Tapin mobile normalization', () => {
  it('normalizes Persian digits, Arabic digits, Unicode direction marks, and common separators', () => {
    expect(normalizeIranMobile('\u200f+۹۸ (۹۱۲) ۱۲۳/۴۵۶۷\u200e')).toBe('09121234567');
    expect(normalizeIranMobile('٠٩١٢-١٢٣-٤٥٦٧')).toBe('09121234567');
  });

  it('accepts Iranian country-prefix input with or without the local zero', () => {
    expect(normalizeIranMobile('+98 912 123 4567')).toBe('09121234567');
    expect(normalizeIranMobile('+98 0912 123 4567')).toBe('09121234567');
    expect(normalizeIranMobile('0098 912 123 4567')).toBe('09121234567');
    expect(normalizeIranMobile('98 912 123 4567')).toBe('09121234567');
  });

  it('rejects landlines, malformed prefixes, alphabetic input, and wrong lengths', () => {
    expect(normalizeIranMobile('021 12345678')).toBeNull();
    expect(normalizeIranMobile('0912abc4567')).toBeNull();
    expect(normalizeIranMobile('9121234567')).toBeNull();
    expect(normalizeIranMobile('0912123456')).toBeNull();
    expect(normalizeIranMobile('091212345678')).toBeNull();
  });

  it('canonicalizes mobile values at the Tapin shipment validation boundary', () => {
    const parsed = tapinRegisterSchema.parse({
      address: 'تهران',
      city_code: 1,
      province_code: 1,
      first_name: 'علی',
      last_name: 'رضایی',
      mobile: '‏+۹۸ ۹۱۲ ۱۲۳ ۴۵۶۷',
      postal_code: '1234567890',
      pay_type: 1,
      order_type: 1,
      box_id: 3,
      packet_type: 2,
      package_weight: 100,
      products: [{ count: 1, price: 1000, title: 'کالا', weight: 100 }],
      register_type: 0,
      manual_id: 'INV-1',
    });

    expect(parsed.mobile).toBe('09121234567');
    expect(parsed.postal_code).toBe('1234567890');
  });

  it('fails before a Tapin request when the recipient has no valid mobile', () => {
    expect(() =>
      invoiceToTapin(
        {
          _id: 'invoice-id',
          number: 'INV-2',
          addressSnapshot: {
            fname: 'علی',
            lname: 'رضایی',
            phone: '021 12345678',
            postalCode: '1234567890',
            address: 'تهران',
          },
          lines: [{ title: 'کالا', qty: 1, unitPriceEffective: 10_000, weightGrams: 100 }],
        },
        shipmentOptions,
      ),
    ).toThrow('شماره موبایل گیرنده معتبر نیست');
  });
});
