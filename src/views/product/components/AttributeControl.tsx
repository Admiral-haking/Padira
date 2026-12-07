'use client';

import { useState } from 'react';
import StraightenRoundedIcon from '@mui/icons-material/StraightenRounded';
import { Box, Button, ButtonBase, Stack, Typography } from '@mui/material';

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
          <Button
            size="small"
            color="secondary"
            onClick={() => setSizeGuideOpen(true)}
            startIcon={<StraightenRoundedIcon sx={{ fontSize: 18 }} />}
            sx={{
              m: 0,
              minHeight: 44,
              px: 0.75,
              fontWeight: 700,
              fontSize: { xs: 12.5, sm: 13 },
              textDecoration: 'underline',
              textUnderlineOffset: 4,
              whiteSpace: 'nowrap',
              '&:hover': { textDecoration: 'underline', bgcolor: 'transparent' },
            }}
          >
            راهنمای {attribute.label}
          </Button>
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
            <ButtonBase
              key={option.value}
              disabled={isDisabled}
              onClick={() => onSelect(attribute, option.value)}
              aria-pressed={isActive}
              sx={{
                minWidth: 60,
                minHeight: 40,
                maxWidth: '100%',
                px: 1,
                borderRadius: 1,
                border: '1px solid',
                borderColor: isActive ? 'secondary.main' : 'divider',
                bgcolor: 'background.paper',
                color: 'text.primary',
                opacity: isDisabled ? 0.45 : 1,
                textDecoration: isDisabled ? 'line-through' : 'none',
                transition: 'border-color 150ms ease, background-color 150ms ease',
                '&:hover': { borderColor: 'text.primary' },
                '&.Mui-focusVisible': { outline: '3px solid', outlineColor: 'info.main' },
              }}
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
            </ButtonBase>
          );
        })}
      </Stack>
    </Stack>
  );
}
