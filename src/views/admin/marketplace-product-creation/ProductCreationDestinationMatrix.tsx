'use client';

import { Add, DeleteOutline } from '@mui/icons-material';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  Stack,
  Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { ProductCreationAdditionalDestinationPicker } from './ProductCreationAdditionalDestinationPicker';
import type { ProductCreationDestination } from '@/services/marketplace/product-creation/orchestration-contract';
import type {
  ProductCreationCategory,
  ProductCreationVendor,
} from './use-product-creation-dependencies';
import { buildDestinationKey } from './use-product-creation-operation';

type DestinationContextState = {
  available?: boolean;
  stale?: boolean;
  label?: string;
};

export function ProductCreationDestinationMatrix({
  destinations,
  availableVendors,
  availableCategories = [],
  contextByDestination = {},
  currentDestination,
  onAddCurrent,
  onChange,
}: {
  destinations: ProductCreationDestination[];
  availableVendors: ProductCreationVendor[];
  availableCategories?: ProductCreationCategory[];
  contextByDestination?: Record<string, DestinationContextState>;
  currentDestination?: ProductCreationDestination;
  onAddCurrent?: () => void;
  onChange: (destinations: ProductCreationDestination[]) => void;
}) {
  const vendorLabels = new Map(availableVendors.map((vendor) => [vendor.value, vendor.labelFa]));
  const currentKey = currentDestination ? buildDestinationKey(currentDestination) : '';
  const currentState = currentKey ? contextByDestination[currentKey] : undefined;
  const currentSelected = Boolean(
    currentKey &&
    destinations.some((destination) => buildDestinationKey(destination) === currentKey),
  );
  const platformLabel = (platform: string) =>
    platform === 'digikala' ? 'دیجی‌کالا' : platform === 'basalaam' ? 'باسلام' : 'اسنپ‌شاپ';

  return (
    <Stack spacing={1.5}>
      <Box>
        <Typography variant="subtitle1" fontWeight={800}>
          مقصد اصلی و مقصدهای اضافی
        </Typography>
        <Typography variant="body2" color="text.secondary">
          مقصد انتخاب‌شده در فرم مقصد اصلی است؛ افزودن مقصدهای دیگر برای اجرای چندپنلی اختیاری است.
        </Typography>
      </Box>
      {currentDestination?.vendorId && currentDestination.categoryId ? (
        <Box sx={{ p: 1.5, border: 1, borderColor: 'primary.main', borderRadius: 2 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}>
            <Chip size="small" color="primary" label="مقصد اصلی" />
            <Typography fontWeight={700} sx={{ flex: 1, overflowWrap: 'anywhere' }}>
              {platformLabel(currentDestination.platform)} ·{' '}
              {vendorLabels.get(currentDestination.vendorId) || currentDestination.vendorId}
            </Typography>
            <Typography variant="caption" dir="ltr">
              دسته {currentDestination.categoryId}
            </Typography>
            <Chip
              size="small"
              color={
                currentState?.available === false || currentState?.stale ? 'warning' : 'success'
              }
              label={
                currentState?.available === false
                  ? 'قوانین مقصد در دسترس نیست'
                  : currentState?.stale
                    ? 'قوانین قدیمی'
                    : 'آمادهٔ بررسی'
              }
            />
            {onAddCurrent ? (
              <Button
                variant={currentSelected ? 'outlined' : 'contained'}
                startIcon={<Add />}
                onClick={onAddCurrent}
                disabled={currentSelected}
                sx={{ minHeight: 44, whiteSpace: 'nowrap' }}
                aria-label="افزودن مقصد اصلی به فهرست مقصدهای اضافی"
              >
                {currentSelected ? 'در فهرست مقصدهاست' : 'افزودن مقصد دیگر'}
              </Button>
            ) : null}
          </Stack>
        </Box>
      ) : (
        <Alert severity="info">
          برای ساخت محصول، ابتدا پنل، غرفه و دستهٔ واقعی مقصد را انتخاب کنید.
        </Alert>
      )}
      <Accordion
        variant="outlined"
        defaultExpanded={destinations.length > 0}
        disableGutters
        sx={{ borderRadius: 2, '&:before': { display: 'none' } }}
      >
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Stack spacing={0.25} sx={{ minWidth: 0 }}>
            <Typography variant="subtitle2" fontWeight={800}>
              اجرای هم‌زمان در مقصدهای دیگر (اختیاری)
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {destinations.length
                ? `${destinations.length.toLocaleString('fa-IR')} مقصد اضافی انتخاب شده است.`
                : 'برای ثبت فقط در مقصد اصلی، این بخش را باز نکنید.'}
            </Typography>
          </Stack>
        </AccordionSummary>
        <AccordionDetails>
          <Stack spacing={1}>
            <Typography variant="caption" color="text.secondary">
              هر مقصد با غرفه و دستهٔ واقعی خودش اجرا می‌شود و نتیجهٔ هر واریانت جداگانه read-back
              می‌شود.
            </Typography>
            <ProductCreationAdditionalDestinationPicker
              destinations={destinations}
              availableVendors={availableVendors}
              availableCategories={availableCategories}
              currentDestination={currentDestination}
              onChange={onChange}
            />
            {!destinations.length ? (
              <Alert severity="info">
                مقصد اضافی انتخاب نشده است؛ هنگام ثبت، مقصد اصلی استفاده می‌شود.
              </Alert>
            ) : (
              <Box sx={{ overflowX: 'auto', border: 1, borderColor: 'divider', borderRadius: 1 }}>
                <Stack component="ul" spacing={0} sx={{ listStyle: 'none', p: 0, m: 0 }}>
                  {destinations.map((destination) => {
                    const key = buildDestinationKey(destination);
                    const state = contextByDestination[key];
                    const available = Boolean(state) && state?.available !== false;
                    return (
                      <Stack
                        component="li"
                        key={key}
                        direction={{ xs: 'column', sm: 'row' }}
                        alignItems={{ xs: 'stretch', sm: 'center' }}
                        spacing={1}
                        sx={{
                          p: 1.25,
                          borderBottom: 1,
                          borderColor: 'divider',
                          '&:last-child': { borderBottom: 0 },
                        }}
                      >
                        <Chip
                          size="small"
                          label={
                            destination.platform === 'digikala'
                              ? 'دیجی‌کالا'
                              : destination.platform === 'basalaam'
                                ? 'باسلام'
                                : 'اسنپ‌شاپ'
                          }
                          color={destination.platform === 'digikala' ? 'primary' : 'secondary'}
                        />
                        <Typography sx={{ flex: 1, overflowWrap: 'anywhere' }}>
                          {vendorLabels.get(destination.vendorId) || destination.vendorId}
                        </Typography>
                        <Typography dir="ltr" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                          {destination.vendorId}
                        </Typography>
                        <Typography dir="ltr" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                          دسته {destination.categoryId}
                        </Typography>
                        <Chip
                          size="small"
                          color={!available || state?.stale ? 'warning' : 'success'}
                          label={
                            !state
                              ? 'context بررسی نشده'
                              : !available
                                ? 'context در دسترس نیست'
                                : state?.stale
                                  ? 'context قدیمی'
                                  : state?.label || 'آمادهٔ بررسی'
                          }
                        />
                        <Box sx={{ flex: 1 }} />
                        <IconButton
                          aria-label={`حذف مقصد ${destination.vendorId}`}
                          onClick={() =>
                            onChange(
                              destinations.filter((item) => buildDestinationKey(item) !== key),
                            )
                          }
                          sx={{ minWidth: 44, minHeight: 44 }}
                        >
                          <DeleteOutline />
                        </IconButton>
                      </Stack>
                    );
                  })}
                </Stack>
              </Box>
            )}
          </Stack>
        </AccordionDetails>
      </Accordion>
    </Stack>
  );
}
