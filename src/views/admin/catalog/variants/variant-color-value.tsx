'use client';

import { colorHexForName, displayColorName } from '@/services/catalog/product-color';
import { Badge } from '@/components/ui/badge';

import type { VariantResponse } from './type';

function readableColor(swatches: string[]): string {
  const luminances = swatches
    .map((value) => value.trim().match(/^#([0-9a-f]{3,8})$/i)?.[1])
    .filter((value): value is string => Boolean(value))
    .map((hex) => {
      const expanded =
        hex.length === 3 || hex.length === 4
          ? hex
              .slice(0, 3)
              .split('')
              .map((part) => part + part)
              .join('')
          : hex.slice(0, 6);
      const [r, g, b] = [0, 2, 4].map((offset) => parseInt(expanded.slice(offset, offset + 2), 16));
      return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    });
  if (!luminances.length) return 'var(--foreground)';
  const luminance = luminances.reduce((total, value) => total + value, 0) / luminances.length;
  return luminance < 0.58 ? '#fff' : '#111';
}

export function VariantColorValue({ item }: { item: VariantResponse }) {
  const attributeColor = item.attributeValues?.find(
    (attribute) => attribute?.key === 'color' || attribute?.key === 'رنگ',
  )?.value;
  const colorInputs = [item.colorName, attributeColor, item.colorKey].filter(Boolean);
  const swatches = Array.from(
    new Set(
      [...colorInputs, ...(item.colorSwatches ?? [])]
        .map((value) => colorHexForName(value))
        .filter((value): value is string => Boolean(value)),
    ),
  );
  const label = displayColorName(...colorInputs) || 'رنگ ثبت‌شده';
  const background = swatches.length
    ? `linear-gradient(115deg, ${swatches.map((color, index) => `${color} ${Math.round((index / swatches.length) * 100)}%`).join(', ')})`
    : 'var(--muted)';
  return (
    <Badge
      variant="outline"
      title={swatches.length > 1 ? `رنگ‌های ثبت‌شده: ${swatches.join('، ')}` : label}
      className="h-6 max-w-full min-w-0 self-start border-border px-2 font-bold"
      style={{
        background,
        color: readableColor(swatches),
        textShadow: '0 1px 2px rgba(0, 0, 0, 0.18)',
      }}
    >
      <span className="max-w-full min-w-0 truncate">{label}</span>
    </Badge>
  );
}
