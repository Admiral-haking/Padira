'use client';

import { useEffect, useState } from 'react';
import { Box, Divider, Stack, Typography } from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import TuneRoundedIcon from '@mui/icons-material/TuneRounded';
import { Badge } from '@/components/ui/badge';
import { Button as ShadcnButton } from '@/components/ui/button';
import { Drawer, DrawerClose, DrawerContent, DrawerOverlay } from '@/components/ui/drawer';

import type { StoreViewSearchParams } from '..';
import type { StoreFilterAttribute } from '../data';
import StoreFilterGroup from './StoreFilterGroup';
import StorePriceFilter from './StorePriceFilter';
import {
  countAppliedAttributes,
  normalizeAttributes,
  toggleAttributeValue,
  useStoreFilters,
  type ParsedAttributeFilters,
} from './use-store-filters';
import { ON_SALE_PARAM, PRICE_MAX_PARAM, PRICE_MIN_PARAM } from './search-params';

type Props = {
  attributes: StoreFilterAttribute[];
  searchParams: StoreViewSearchParams;
};

/**
 * Mobile filter drawer.
 *
 * On desktop `StoreFilterSidebar` takes over and this button is hidden — the
 * drawer only makes sense where the grid can't sit beside the controls.
 *
 * Selections stay staged behind "اعمال فیلتر" here (unlike the sidebar, which
 * applies on toggle) because the drawer covers the results: applying per tap
 * would fire a navigation the shopper cannot see the outcome of.
 */
export default function StoreFilters({ attributes, searchParams }: Props) {
  const { applied, totalAppliedCount, priceRange, onSale, applyAll, clearAll } = useStoreFilters({
    attributes,
    searchParams,
  });
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ParsedAttributeFilters>(() =>
    normalizeAttributes(applied, attributes),
  );
  const [draftPrice, setDraftPrice] = useState({
    min: priceRange.min,
    max: priceRange.max,
    onSale,
  });

  // Re-seed the draft whenever the applied set changes (including while the
  // drawer is shut), so opening it never shows a stale selection.
  useEffect(() => {
    setDraft(normalizeAttributes(applied, attributes));
    setDraftPrice({ min: priceRange.min, max: priceRange.max, onSale });
  }, [applied, attributes, onSale, priceRange.max, priceRange.min]);

  const draftCount =
    countAppliedAttributes(draft) +
    (draftPrice.min !== undefined ? 1 : 0) +
    (draftPrice.max !== undefined ? 1 : 0) +
    (draftPrice.onSale ? 1 : 0);

  const handleApply = () => {
    applyAll(draft, {
      [PRICE_MIN_PARAM]: draftPrice.min === undefined ? undefined : String(draftPrice.min),
      [PRICE_MAX_PARAM]: draftPrice.max === undefined ? undefined : String(draftPrice.max),
      [ON_SALE_PARAM]: draftPrice.onSale ? '1' : undefined,
    });
    setOpen(false);
  };

  const handleClear = () => {
    setDraft({});
    clearAll();
    setOpen(false);
  };

  return (
    <>
      <ShadcnButton
        variant="outline"
        className="min-h-11 rounded-lg border-input px-3 font-semibold text-foreground hover:bg-muted"
        onClick={() => setOpen(true)}
      >
        <TuneRoundedIcon className="size-4" />
        فیلترها
        {totalAppliedCount > 0 ? (
          <Badge variant="secondary" className="min-h-5 rounded-full px-1.5 font-bold">
            {totalAppliedCount.toLocaleString('fa-IR')}
          </Badge>
        ) : null}
      </ShadcnButton>

      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerOverlay className="bg-foreground/30" />
        <DrawerContent className="fixed inset-x-3 bottom-[calc(12px+env(safe-area-inset-bottom))] top-auto z-50 mx-auto h-[min(76dvh,600px)] max-h-[calc(100dvh-24px)] w-[min(calc(100vw-24px),520px)] max-w-[calc(100vw-24px)] translate-y-0 overflow-hidden rounded-xl border bg-card p-0 text-card-foreground shadow-lg outline-none">
          <Stack sx={{ height: '100%' }}>
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="space-between"
              sx={{ minHeight: 48, px: { xs: 1.5, sm: 2 }, py: 0.5 }}
            >
              <Typography component="h2" sx={{ fontSize: 14, fontWeight: 700 }}>
                فیلترها
              </Typography>
              <DrawerClose asChild>
                <ShadcnButton
                  variant="outline"
                  size="icon"
                  aria-label="بستن فیلترها"
                  className="h-11 w-11 rounded-lg border-input bg-background text-foreground hover:bg-muted"
                >
                  <CloseRoundedIcon />
                </ShadcnButton>
              </DrawerClose>
            </Stack>

            <Divider />

            <Box sx={{ flex: '1 1 auto', overflowY: 'auto', px: { xs: 1.5, sm: 2 } }}>
              <StorePriceFilter
                min={draftPrice.min}
                max={draftPrice.max}
                onSale={draftPrice.onSale}
                onApply={(updates) =>
                  setDraftPrice((current) => ({
                    min:
                      PRICE_MIN_PARAM in updates
                        ? updates[PRICE_MIN_PARAM]
                          ? Number(updates[PRICE_MIN_PARAM])
                          : undefined
                        : current.min,
                    max:
                      PRICE_MAX_PARAM in updates
                        ? updates[PRICE_MAX_PARAM]
                          ? Number(updates[PRICE_MAX_PARAM])
                          : undefined
                        : current.max,
                    onSale:
                      ON_SALE_PARAM in updates ? updates[ON_SALE_PARAM] === '1' : current.onSale,
                  }))
                }
              />
              {attributes.length === 0 ? (
                <Typography sx={{ fontSize: 13.5, color: 'text.secondary', py: 3 }}>
                  فیلتری برای این دسته‌بندی در دسترس نیست.
                </Typography>
              ) : (
                attributes.map((attribute) => (
                  <StoreFilterGroup
                    key={attribute.key}
                    attribute={attribute}
                    selected={draft}
                    onToggle={(key, value) =>
                      setDraft((current) => toggleAttributeValue(current, key, value))
                    }
                  />
                ))
              )}
            </Box>

            <Divider />

            <Stack
              direction="row"
              gap={0.75}
              sx={{ p: { xs: 1.25, sm: 1.5 }, bgcolor: 'background.paper' }}
            >
              <ShadcnButton
                variant="default"
                onClick={handleApply}
                className="min-h-12 flex-1 rounded-lg font-semibold shadow-none"
              >
                {draftCount > 0
                  ? `نمایش نتایج با ${draftCount.toLocaleString('fa-IR')} فیلتر`
                  : 'نمایش همه نتایج'}
              </ShadcnButton>
              <ShadcnButton
                variant="outline"
                onClick={handleClear}
                disabled={totalAppliedCount === 0 && draftCount === 0}
                className="min-h-12 shrink-0 rounded-lg border-input px-4 font-bold"
              >
                پاک کردن
              </ShadcnButton>
            </Stack>
          </Stack>
        </DrawerContent>
      </Drawer>
    </>
  );
}
