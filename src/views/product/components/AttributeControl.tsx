'use client';

import { useState } from 'react';
import StraightenRoundedIcon from '@mui/icons-material/StraightenRounded';
import { Box, Stack, Typography } from '@mui/material';
import { Button as ShadcnButton } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import type { VariantAttributeDefinition } from '../data';
import ColorAttributeControl from './ColorAttributeControl';
import SizeGuideDialog from './SizeGuideDialog';

type AttributeControlProps = {
  attribute: VariantAttributeDefinition;
  selectedValue: string | undefined;
  variantColorSwatchMap: Map<string, string[]>;
  isOptionDisabled: (attribute: VariantAttributeDefinition, optionValue: string) => boolean;
  onSelect: (attribute: VariantAttributeDefinition, value: string) => void;
};

export default function AttributeControl({
  attribute,
  selectedValue,
  variantColorSwatchMap,
  isOptionDisabled,
  onSelect,
}: AttributeControlProps) {
  // راهنمای سایز فقط برای ویژگی «سایز» معنا دارد (همان کلیدی که data.ts تشخیص می‌دهد).
  const isSizeAttribute = attribute.key.toLowerCase() === 'size';
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);

  if (!attribute.options.length) return null;

  if (attribute.isColor) {
    return (
      <ColorAttributeControl
        attribute={attribute}
        selectedValue={selectedValue}
        variantColorSwatchMap={variantColorSwatchMap}
        isOptionDisabled={isOptionDisabled}
        onSelect={onSelect}
      />
    );
  }

  return (
    <Stack
      component="fieldset"
      spacing={0.75}
      sx={{ p: 0, m: 0, border: 0, minWidth: 0, position: 'relative' }}
    >
      {/*
        Legend and size guide share one flex row. The guide used to be absolutely
        positioned at the top-inline-end of the fieldset, which put it out of flow
        and directly underneath the size chips: those are MUI ButtonBase (hence
        `position: relative`), they come later in the DOM, and with both at
        `z-index: auto` the later positioned element wins the paint order. The
        button was not just visually covered — it was unclickable.

        Raising its z-index would have fixed the click and left it sitting on top
        of the chips instead. Keeping it in normal flow removes the overlap
        entirely. It lives INSIDE the legend so the <fieldset>/<legend> pairing
        survives (a button is phrasing content, so this stays valid HTML).
      */}
      <Typography
        component="legend"
        variant="subtitle2"
        fontWeight={700}
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          columnGap: 1,
          rowGap: 0.5,
          width: '100%',
          mb: 0.5,
          p: 0,
        }}
      >
        <Box component="span">
          انتخاب {attribute.label}
          {selectedValue ? (
            <Typography component="span" variant="body2" color="text.secondary" sx={{ mr: 0.75 }}>
              : {attribute.options.find((option) => option.value === selectedValue)?.label}
            </Typography>
          ) : null}
        </Box>

        {isSizeAttribute ? (
          <ShadcnButton
            type="button"
            size="sm"
            variant="link"
            onClick={() => setSizeGuideOpen(true)}
            className="m-0 min-h-11 whitespace-nowrap px-2 text-xs font-bold text-primary underline underline-offset-4 hover:no-underline sm:text-[13px]"
          >
            <StraightenRoundedIcon className="size-[18px]" />
            راهنمای {attribute.label}
          </ShadcnButton>
        ) : null}
      </Typography>

      {isSizeAttribute ? (
        <SizeGuideDialog
          open={sizeGuideOpen}
          onClose={() => setSizeGuideOpen(false)}
          sizeLabel={attribute.label}
        />
      ) : null}

      <Stack direction="row" gap={0.75} flexWrap="wrap" sx={{ minWidth: 0, maxWidth: '100%' }}>
        {attribute.options.map((option) => {
          const isActive = option.value === selectedValue;
          const isDisabled = isOptionDisabled(attribute, option.value);

          return (
            <ShadcnButton
              key={option.value}
              type="button"
              variant="outline"
              disabled={isDisabled}
              onClick={() => onSelect(attribute, option.value)}
              aria-pressed={isActive}
              className={cn(
                'min-h-10 min-w-[60px] max-w-full rounded-lg px-3 py-2 text-sm font-normal transition-colors',
                isActive
                  ? 'border-primary bg-primary/10 text-foreground'
                  : 'border-input bg-card text-foreground',
                isDisabled ? 'opacity-45 line-through' : 'hover:border-foreground',
              )}
            >
              <Stack direction="row" alignItems="center" gap={0.5}>
                <Typography
                  component="span"
                  sx={{
                    fontSize: 14,
                    fontWeight: 400,
                    lineHeight: 1.4,
                    maxWidth: '100%',
                    overflowWrap: 'anywhere',
                    textAlign: 'center',
                  }}
                >
                  {option.label}
                </Typography>
              </Stack>
            </ShadcnButton>
          );
        })}
      </Stack>
    </Stack>
  );
}
