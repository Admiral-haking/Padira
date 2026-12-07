// Code 39 encoder. Older/cheaper label printers and some warehouse scanners are
// configured for Code 39 only, so it stays available alongside Code128 even
// though it encodes a narrower alphabet (digits, A–Z and a few symbols).

// Nine elements per character — bar, space, bar, … — each narrow (`n`) or wide (`w`).
const PATTERNS: Record<string, string> = {
  '0': 'nnnwwnwnn',
  '1': 'wnnwnnnnw',
  '2': 'nnwwnnnnw',
  '3': 'wnwwnnnnn',
  '4': 'nnnwwnnnw',
  '5': 'wnnwwnnnn',
  '6': 'nnwwwnnnn',
  '7': 'nnnwnnwnw',
  '8': 'wnnwnnwnn',
  '9': 'nnwwnnwnn',
  A: 'wnnnnwnnw',
  B: 'nnwnnwnnw',
  C: 'wnwnnwnnn',
  D: 'nnnnwwnnw',
  E: 'wnnnwwnnn',
  F: 'nnwnwwnnn',
  G: 'nnnnnwwnw',
  H: 'wnnnnwwnn',
  I: 'nnwnnwwnn',
  J: 'nnnnwwwnn',
  K: 'wnnnnnnww',
  L: 'nnwnnnnww',
  M: 'wnwnnnnwn',
  N: 'nnnnwnnww',
  O: 'wnnnwnnwn',
  P: 'nnwnwnnwn',
  Q: 'nnnnnnwww',
  R: 'wnnnnnwwn',
  S: 'nnwnnnwwn',
  T: 'nnnnwnwwn',
  U: 'wwnnnnnnw',
  V: 'nwwnnnnnw',
  W: 'wwwnnnnnn',
  X: 'nwnnwnnnw',
  Y: 'wwnnwnnnn',
  Z: 'nwwnwnnnn',
  '-': 'nwnnnnwnw',
  '.': 'wwnnnnwnn',
  ' ': 'nwwnnnwnn',
  $: 'nwnwnwnnn',
  '/': 'nwnwnnnwn',
  '+': 'nwnnnwnwn',
  '%': 'nnnwnwnwn',
  '*': 'nwnnwnwnn',
};

const WIDE_RATIO = 3;

/** Uppercased value with unsupported characters dropped. */
export function normalizeCode39(value: string): string {
  return value
    .toUpperCase()
    .split('')
    .filter((ch) => ch !== '*' && PATTERNS[ch])
    .join('');
}

/**
 * Module string for `value`, wrapped in the `*` start/stop characters. Wide
 * elements expand to `WIDE_RATIO` modules so a single module width drives the
 * whole symbol, exactly like the other symbologies here.
 */
export function code39Modules(value: string): string {
  const clean = normalizeCode39(value);
  if (!clean) return '';

  const chars = `*${clean}*`.split('');
  let modules = '';

  chars.forEach((ch, charIndex) => {
    const pattern = PATTERNS[ch];
    for (let i = 0; i < pattern.length; i += 1) {
      const width = pattern[i] === 'w' ? WIDE_RATIO : 1;
      modules += (i % 2 === 0 ? '1' : '0').repeat(width);
    }
    // Inter-character gap; the trailing one is dropped so the symbol ends on a bar.
    if (charIndex < chars.length - 1) modules += '0';
  });

  return modules;
}
