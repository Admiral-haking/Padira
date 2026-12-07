const TOMAN_FORMATTER = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 });

export function formatToman(value: number): string {
  return `${TOMAN_FORMATTER.format(Math.max(0, Math.floor(value)))} تومان`;
}
