'use client';

import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Checkbox,
  FormControlLabel,
  FormGroup,
  Stack,
  Typography,
} from '@mui/material';

import type { StoreFilterAttribute } from '../data';
import type { ParsedAttributeFilters } from './use-store-filters';
import { resolveColorSwatch } from '@/components/product/card.shared';

type StoreFilterGroupProps = {
  attribute: StoreFilterAttribute;
  selected: ParsedAttributeFilters;
  onToggle: (key: string, value: string) => void;
};

/**
 * One collapsible attribute group — the unit both the desktop sidebar and the
 * mobile drawer are built from.
 *
 * Digikala keeps each facet in its own expandable block rather than one long
 * scroll of checkboxes; with a dozen colours and eight sizes the flat list the
 * old drawer used pushed everything else off screen.
 */
export default function StoreFilterGroup({ attribute, selected, onToggle }: StoreFilterGroupProps) {
  const chosen = new Set(selected[attribute.key] ?? []);

  return (
    <Accordion
      disableGutters
      elevation={0}
      defaultExpanded
      sx={{
        bgcolor: 'transparent',
        '&::before': { display: 'none' },
        borderBottom: '1px solid',
        borderColor: 'divider',
      }}
    >
      <AccordionSummary expandIcon={<ExpandMoreRoundedIcon />} sx={{ px: 0, minHeight: 48 }}>
        <Stack direction="row" alignItems="center" gap={0.75}>
          <Typography sx={{ fontSize: 13.5, fontWeight: 800 }}>{attribute.label}</Typography>
          {chosen.size > 0 ? (
            <Box
              sx={{
                minWidth: 18,
                height: 18,
                px: 0.5,
                borderRadius: 9,
                bgcolor: 'secondary.main',
                color: 'secondary.contrastText',
                fontSize: 12,
                fontWeight: 800,
                display: 'grid',
                placeItems: 'center',
              }}
            >
              {chosen.size.toLocaleString('fa-IR')}
            </Box>
          ) : null}
        </Stack>
      </AccordionSummary>

      <AccordionDetails sx={{ px: 0, pt: 0, pb: 1.25 }}>
        {/* Long facets scroll inside the group instead of stretching the rail. */}
        <FormGroup sx={{ gap: 0.15, maxHeight: 232, overflowY: 'auto' }}>
          {attribute.options.map((option) => (
            <FormControlLabel
              key={option.value}
              sx={{ m: 0, minHeight: 42, py: 0.25 }}
              control={
                <Checkbox
                  size="small"
                  checked={chosen.has(option.value)}
                  onChange={() => onToggle(attribute.key, option.value)}
                />
              }
              label={
                <Stack direction="row" alignItems="center" gap={0.75}>
                  {option.swatches && option.swatches.length > 0 ? (
                    <Box
                      aria-hidden
                      sx={{
                        width: 15,
                        height: 15,
                        borderRadius: '50%',
                        flexShrink: 0,
                        border: '1px solid var(--mui-palette-divider)',
                        background:
                          option.swatches.length > 1
                            ? `linear-gradient(90deg, ${option.swatches.map((swatch) => resolveColorSwatch(swatch)).join(', ')})`
                            : resolveColorSwatch(option.swatches[0]),
                      }}
                    />
                  ) : null}
                  <Typography sx={{ fontSize: 13.5 }}>{option.label}</Typography>
                </Stack>
              }
            />
          ))}
        </FormGroup>
      </AccordionDetails>
    </Accordion>
  );
}
