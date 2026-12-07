import { describe, expect, it } from 'vitest';
import { barcodeLookupCandidates, normalizeBarcodeInput } from '@/utils/barcode-input';

describe('barcode scanner input', () => {
  it('removes GS1 separators and accepts Persian and Arabic digits', () => {
    expect(normalizeBarcodeInput(' ۱۲۳\u001d۴۵ ')).toBe('12345');
    expect(normalizeBarcodeInput('٠١٢٣')).toBe('0123');
  });

  it('removes invisible copy/paste marks and searches legacy digit spellings', () => {
    expect(normalizeBarcodeInput('\u200f ۱۲۳\ufeff')).toBe('123');
    expect(barcodeLookupCandidates('۱۲۳')).toEqual(['123', '۱۲۳', '١٢٣']);
  });
});
