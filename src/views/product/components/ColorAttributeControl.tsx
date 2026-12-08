'use client';

import { Box, Stack, Typography } from '@mui/material';
import { Button as ShadcnButton } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import type { VariantAttributeDefinition } from '../data';
import { resolveColorSwatch } from '@/components/product/card.shared';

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
            .map((c) => c + c)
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
    <Stack component="fieldset" spacing={0.75} sx={{ p: 0, m: 0, border: 0, minWidth: 0 }}>
      <Typography
        component="legend"
        variant="subtitle2"
        fontWeight={700}
        sx={{ display: 'block', width: '100%', mb: 0.5 }}
      >
        انتخاب {attribute.label}
        {selectedValue ? (
          <Typography component="span" variant="body2" color="text.secondary" sx={{ mr: 0.75 }}>
            : {attribute.options.find((option) => option.value === selectedValue)?.label}
          </Typography>
        ) : null}
      </Typography>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(68px, 1fr))',
          gap: 0.75,
          width: '100%',
        }}
      >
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
            <ShadcnButton
              key={option.value}
              type="button"
              variant="outline"
              disabled={isDisabled}
              onClick={() => onSelect(attribute, option.value)}
              aria-pressed={isActive}
              style={{ background, color: textColor }}
              className={cn(
                'relative min-h-12 w-full min-w-0 overflow-hidden rounded-xl border px-1 text-inherit transition-colors',
                isActive ? 'border-primary ring-2 ring-primary/20' : 'border-input',
                isDisabled ? 'opacity-45 line-through' : 'hover:border-foreground',
              )}
            >
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="center"
                gap={1}
                sx={{ width: '100%' }}
              >
                <Typography
                  component="span"
                  sx={{
                    fontSize: { xs: 12, sm: 13 },
                    fontWeight: isActive ? 800 : 600,
                    color: 'inherit',
                    position: 'relative',
                    zIndex: 1,
                    px: 0.5,
                    py: 0.15,
                    borderRadius: 0.75,
                    backgroundColor:
                      textColor === '#fff'
                        ? 'rgba(var(--mui-palette-common-blackChannel) / 0.28)'
                        : 'rgba(var(--mui-palette-common-whiteChannel) / 0.72)',
                    textShadow: 'none',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {option.label}
                </Typography>
              </Stack>
            </ShadcnButton>
          );
        })}
      </Box>
    </Stack>
  );
}
