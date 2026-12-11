'use client';

import { Button } from '@/components/ui/button';
import { resolveColorSwatch } from '@/components/product/card.shared';
import type { VariantAttributeDefinition } from '../data';

type ColorAttributeControlProps = {
  attribute: VariantAttributeDefinition;
  selectedValue: string | undefined;
  variantColorSwatchMap: Map<string, string[]>;
  isOptionDisabled: (attribute: VariantAttributeDefinition, optionValue: string) => boolean;
  onSelect: (attribute: VariantAttributeDefinition, value: string) => void;
};

function collectSwatches(
  option: VariantAttributeDefinition['options'][number],
  map: Map<string, string[]>,
) {
  const values = [
    ...(option.swatches ?? []),
    ...(option.swatch ? [option.swatch] : []),
    ...option.variantIds.flatMap((variantId) => map.get(variantId) ?? []),
  ];
  return Array.from(
    new Map(values.filter(Boolean).map((value) => [value.toUpperCase(), value])).values(),
  );
}

function readableTextColor(swatches: string[]) {
  const hexes = swatches
    .map((value) => resolveColorSwatch(value).match(/^#([0-9a-f]{3,8})$/i)?.[1])
    .filter(Boolean) as string[];
  if (!hexes.length) return '#111827';
  const luminances = hexes.map((hex) => {
    const expanded =
      hex.length <= 4
        ? hex
            .slice(0, 3)
            .split('')
            .map((character) => character + character)
            .join('')
        : hex.slice(0, 6);
    const channels = [0, 2, 4].map(
      (offset) => parseInt(expanded.slice(offset, offset + 2), 16) / 255,
    );
    const linear = channels.map((channel) =>
      channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
    );
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  });
  return luminances.reduce((sum, value) => sum + value, 0) / luminances.length > 0.48
    ? '#111827'
    : '#fff';
}

export default function ColorAttributeControl({
  attribute,
  selectedValue,
  variantColorSwatchMap,
  isOptionDisabled,
  onSelect,
}: ColorAttributeControlProps) {
  return (
    <fieldset className="min-w-0 border-0 p-0">
      <legend className="mb-2 w-full text-sm font-bold">
        انتخاب {attribute.label}
        {selectedValue ? (
          <span className="mr-3 font-normal text-muted-foreground">
            : {attribute.options.find((option) => option.value === selectedValue)?.label}
          </span>
        ) : null}
      </legend>

      <div className="grid w-full grid-cols-[repeat(auto-fill,minmax(68px,1fr))] gap-1.5">
        {attribute.options.map((option) => {
          const isActive = option.value === selectedValue;
          const isDisabled = isOptionDisabled(attribute, option.value);
          const swatches = collectSwatches(option, variantColorSwatchMap);
          const background =
            swatches.length > 1
              ? `linear-gradient(135deg, ${swatches.map((swatch) => resolveColorSwatch(swatch)).join(', ')})`
              : resolveColorSwatch(swatches[0]);
          const textColor = readableTextColor(swatches);

          return (
            <Button
              key={option.value}
              type="button"
              variant="outline"
              disabled={isDisabled}
              onClick={() => onSelect(attribute, option.value)}
              aria-pressed={isActive}
              style={{ background, color: textColor }}
              className={`relative min-h-12 w-full min-w-0 overflow-hidden rounded-xl border px-1 text-inherit transition-colors ${
                isActive ? 'border-primary ring-2 ring-primary/20' : 'border-input'
              } ${isDisabled ? 'opacity-45 line-through' : 'hover:border-foreground'}`}
            >
              <span
                className={`relative z-10 max-w-full whitespace-nowrap rounded-md px-1 py-0.5 text-xs sm:text-[13px] ${
                  isActive ? 'font-extrabold' : 'font-semibold'
                }`}
                style={{
                  backgroundColor:
                    textColor === '#fff' ? 'rgba(0,0,0,.28)' : 'rgba(255,255,255,.72)',
                }}
              >
                {option.label}
              </span>
            </Button>
          );
        })}
      </div>
    </fieldset>
  );
}
