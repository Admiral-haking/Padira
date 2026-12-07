// EAN-13 encoder. Retail labels printed for Iranian marketplaces mostly carry a
// 13-digit GTIN, and unlike Code128 the symbology is fixed-length with a
// mandatory check digit — so encoding is split from rendering to let the caller
// surface a precise error when the value is not a valid GTIN.

const L_CODES = [
  '0001101',
  '0011001',
  '0010011',
  '0111101',
  '0100011',
  '0110001',
  '0101111',
  '0111011',
  '0110111',
  '0001011',
];
const G_CODES = [
  '0100111',
  '0110011',
  '0011011',
  '0100001',
  '0011101',
  '0111001',
  '0000101',
  '0010001',
  '0001001',
  '0010111',
];
const R_CODES = [
  '1110010',
  '1100110',
  '1101100',
  '1000010',
  '1011100',
  '1001110',
  '1010000',
  '1000100',
  '1001000',
  '1110100',
];
/** Which of the first six digits use the G table, selected by the leading digit. */
const PARITY = [
  'LLLLLL',
  'LLGLGG',
  'LLGGLG',
  'LLGGGL',
  'LGLLGG',
  'LGGLLG',
  'LGGGLL',
  'LGLGLG',
  'LGLGGL',
  'LGGLGL',
];

/** GS1 modulo-10 check digit for the first 12 digits of an EAN-13. */
export function ean13CheckDigit(first12: string): number {
  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    sum += Number(first12[i]) * (i % 2 === 0 ? 1 : 3);
  }
  return (10 - (sum % 10)) % 10;
}

/**
 * Normalise `value` to 13 digits: a 12-digit input gets its check digit
 * appended, a 13-digit input is validated. Returns null when neither holds.
 */
export function normalizeEan13(value: string): string | null {
  const digits = value.replace(/\D/g, '');
  if (digits.length === 12) return digits + String(ean13CheckDigit(digits));
  if (digits.length === 13) {
    return ean13CheckDigit(digits.slice(0, 12)) === Number(digits[12]) ? digits : null;
  }
  return null;
}

/**
 * Module string plus the indexes of the guard bars, which are drawn taller so
 * the human-readable digits can sit in the notch the way retail scanners and
 * shoppers expect.
 */
export function ean13Modules(value: string): { modules: string; guards: number[] } | null {
  const code = normalizeEan13(value);
  if (!code) return null;

  const parity = PARITY[Number(code[0])];
  let modules = '101';
  const guards = [0, 1, 2];

  for (let i = 0; i < 6; i += 1) {
    const digit = Number(code[i + 1]);
    modules += parity[i] === 'L' ? L_CODES[digit] : G_CODES[digit];
  }

  guards.push(
    modules.length,
    modules.length + 1,
    modules.length + 2,
    modules.length + 3,
    modules.length + 4,
  );
  modules += '01010';

  for (let i = 7; i < 13; i += 1) modules += R_CODES[Number(code[i])];

  guards.push(modules.length, modules.length + 1, modules.length + 2);
  modules += '101';

  return { modules, guards };
}
