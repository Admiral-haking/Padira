export const COLOR_FAMILY_VALUES = [
  'red',
  'orange',
  'yellow',
  'green',
  'blue',
  'purple',
  'brown',
  'black',
  'white',
  'grey',
  'multi',
] as const;

export type ColorFamily = (typeof COLOR_FAMILY_VALUES)[number];

const ALIASES: Record<string, ColorFamily> = {
  charcoal: 'grey',
  'dark-grey': 'grey',
  'dark-gray': 'grey',
  gray: 'grey',
  khaki: 'brown',
  eshterah: 'brown',
  eshterai: 'brown',
  اشترایی: 'brown',
  اشتری: 'brown',
  خاکی: 'brown',
};

export function normalizeColorFamily(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const normalized = value.trim().toLocaleLowerCase('fa-IR');
  return ALIASES[normalized] ?? normalized;
}
