'use client';

import CreditCardRoundedIcon from '@mui/icons-material/CreditCardRounded';
import LocalPostOfficeRoundedIcon from '@mui/icons-material/LocalPostOfficeRounded';
import LocalShippingRoundedIcon from '@mui/icons-material/LocalShippingRounded';
import PaymentsRoundedIcon from '@mui/icons-material/PaymentsRounded';
import RadioButtonCheckedRoundedIcon from '@mui/icons-material/RadioButtonCheckedRounded';
import RadioButtonUncheckedRoundedIcon from '@mui/icons-material/RadioButtonUncheckedRounded';
import { Alert, Box, Chip, CircularProgress, FormControl, Stack, Typography } from '@mui/material';
import { useEffect } from 'react';

import { useCart } from '@/hooks/cart/useCart';
import { useTransportOptions, type TransportOption } from '@/hooks/cart/useTransportOptions';

type ShippingPaymentMethod = 'online' | 'on_delivery';

const shippingPaymentOptions = [
  {
    value: 'online',
    label: 'همراه مبلغ کالا',
    helper: 'هزینه ارسال هم در پرداخت نهایی محاسبه می‌شود.',
    icon: <CreditCardRoundedIcon fontSize="small" />,
  },
  {
    value: 'on_delivery',
    label: 'به مأمور ارسال',
    helper: 'فقط هزینه ارسال را هنگام تحویل می‌پردازید.',
    icon: <PaymentsRoundedIcon fontSize="small" />,
  },
] as const;

function CarrierOptionList({
  options,
  selectedCarrier,
  value,
  singleOption,
  onSelect,
}: {
  options: TransportOption[];
  selectedCarrier?: TransportOption;
  value: string;
  singleOption: boolean;
  onSelect: (id: string) => void;
}) {
  return (
    <Box role="radiogroup" aria-label="روش ارسال" sx={{ display: 'grid', gap: 0.7 }}>
      {options.map((carrier) => {
        const selected =
          selectedCarrier?.id === carrier.id || (singleOption && carrier.id === value);
        const isPost = /پست|post|postal/i.test(carrier.name);
        return (
          <Box
            key={carrier.id}
            component="button"
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onSelect(carrier.id)}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              width: '100%',
              minHeight: 52,
              px: 1,
              py: 0.75,
              borderRadius: 1.35,
              border: '1px solid',
              borderColor: selected
                ? 'success.main'
                : 'rgba(var(--mui-palette-text-primaryChannel) / 0.14)',
              bgcolor: selected
                ? 'rgba(var(--mui-palette-success-mainChannel) / 0.055)'
                : 'background.paper',
              color: 'text.primary',
              textAlign: 'right',
              cursor: 'pointer',
              font: 'inherit',
              transition: 'border-color 160ms ease, background-color 160ms ease',
              '&:hover': {
                borderColor: selected
                  ? 'success.main'
                  : 'rgba(var(--mui-palette-success-mainChannel) / 0.34)',
                bgcolor: selected
                  ? 'rgba(var(--mui-palette-success-mainChannel) / 0.075)'
                  : 'rgba(var(--mui-palette-action-hoverChannel) / 0.08)',
              },
            }}
          >
            <Box
              sx={{
                width: 34,
                height: 34,
                borderRadius: 1.1,
                display: 'grid',
                placeItems: 'center',
                color: selected ? 'success.main' : 'text.secondary',
                bgcolor: selected
                  ? 'rgba(var(--mui-palette-success-mainChannel) / 0.1)'
                  : 'background.default',
                flexShrink: 0,
              }}
            >
              {isPost ? (
                <LocalPostOfficeRoundedIcon fontSize="small" />
              ) : (
                <LocalShippingRoundedIcon fontSize="small" />
              )}
            </Box>
            <Stack minWidth={0} flex={1} spacing={0.2}>
              <Typography variant="body2" fontWeight={850} noWrap>
                {carrier.name}
              </Typography>
              {selected && !singleOption ? (
                <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.6 }}>
                  روش انتخاب‌شده برای ارسال
                </Typography>
              ) : null}
            </Stack>
            {singleOption ? (
              <Chip label="خودکار" size="small" color="success" variant="outlined" />
            ) : selected ? (
              <RadioButtonCheckedRoundedIcon sx={{ fontSize: 23, color: 'success.main' }} />
            ) : (
              <RadioButtonUncheckedRoundedIcon
                sx={{
                  fontSize: 23,
                  color: 'rgba(var(--mui-palette-text-primaryChannel) / 0.34)',
                }}
              />
            )}
          </Box>
        );
      })}
    </Box>
  );
}

function ShippingPaymentList({
  paymentMethod,
  onSelect,
}: {
  paymentMethod: ShippingPaymentMethod;
  onSelect: (value: ShippingPaymentMethod) => void;
}) {
  return (
    <FormControl component="fieldset" fullWidth>
      <Stack spacing={0.25} sx={{ mb: 0.75 }}>
        <Typography variant="body2" fontWeight={850}>
          زمان پرداخت هزینه ارسال
        </Typography>
        <Typography variant="caption" color="text.secondary">
          این انتخاب فقط مربوط به هزینه ارسال است؛ درگاه پرداخت مبلغ کالا در مرحله بعد انتخاب
          می‌شود.
        </Typography>
      </Stack>
      <Box
        role="radiogroup"
        aria-label="پرداخت هزینه ارسال"
        sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 0.85 }}
      >
        {shippingPaymentOptions.map((option) => {
          const selected = paymentMethod === option.value;
          return (
            <Box
              key={option.value}
              component="button"
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onSelect(option.value)}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                width: '100%',
                minHeight: 56,
                px: 1,
                py: 0.65,
                borderRadius: 1.5,
                border: '1px solid',
                borderColor: selected
                  ? 'secondary.main'
                  : 'rgba(var(--mui-palette-text-primaryChannel) / 0.14)',
                bgcolor: selected
                  ? 'rgba(var(--mui-palette-secondary-mainChannel) / 0.1)'
                  : 'background.paper',
                color: 'text.primary',
                textAlign: 'right',
                cursor: 'pointer',
                font: 'inherit',
                transition: 'border-color 160ms ease, background-color 160ms ease',
                '&:hover': {
                  borderColor: selected
                    ? 'secondary.main'
                    : 'rgba(var(--mui-palette-secondary-mainChannel) / 0.34)',
                  bgcolor: selected
                    ? 'rgba(var(--mui-palette-secondary-mainChannel) / 0.12)'
                    : 'rgba(var(--mui-palette-action-hoverChannel) / 0.08)',
                },
              }}
            >
              <Box
                sx={{
                  width: 36,
                  height: 36,
                  borderRadius: 1.15,
                  display: 'grid',
                  placeItems: 'center',
                  color: selected ? 'secondary.main' : 'text.secondary',
                  bgcolor: selected
                    ? 'rgba(var(--mui-palette-secondary-mainChannel) / 0.12)'
                    : 'background.default',
                  flexShrink: 0,
                }}
              >
                {option.icon}
              </Box>
              <Stack spacing={0.25} minWidth={0} flex={1}>
                <Typography variant="body2" fontWeight={850} sx={{ lineHeight: 1.45 }}>
                  {option.label}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.65 }}>
                  {option.helper}
                </Typography>
              </Stack>
              {selected ? (
                <RadioButtonCheckedRoundedIcon sx={{ fontSize: 23, color: 'success.main' }} />
              ) : (
                <RadioButtonUncheckedRoundedIcon
                  sx={{
                    fontSize: 23,
                    color: 'rgba(var(--mui-palette-text-primaryChannel) / 0.34)',
                  }}
                />
              )}
            </Box>
          );
        })}
      </Box>
    </FormControl>
  );
}

export default function CarrierSelect() {
  const { state, setTransportId, setShippingPaymentMethod } = useCart();
  const { options, isLoading, error } = useTransportOptions();

  const value = state.transportId ?? '';
  const paymentMethod = (state.shippingPaymentMethod ?? 'online') as ShippingPaymentMethod;
  const hasOptions = options.length > 0;
  const singleOption = options.length === 1;
  const selectedCarrier = options.find((carrier) => carrier.id === value);

  useEffect(() => {
    if (isLoading) return;
    if (!hasOptions) {
      if (value) setTransportId(null);
      return;
    }
    if (options.some((carrier) => carrier.id === value)) return;
    setTransportId(options[0].id);
  }, [isLoading, hasOptions, options, setTransportId, value]);

  if (isLoading) {
    return (
      <Stack
        role="status"
        aria-live="polite"
        direction="row"
        spacing={1}
        alignItems="center"
        color="text.secondary"
        sx={{
          p: 1.25,
          borderRadius: 1.5,
          border: '1px solid',
          borderColor: 'divider',
          bgcolor: 'background.default',
        }}
      >
        <CircularProgress size={18} />
        <Typography variant="caption">در حال دریافت روش‌های ارسال...</Typography>
      </Stack>
    );
  }

  return (
    <Stack spacing={0.75}>
      {error ? (
        <Alert severity="error" role="alert" sx={{ borderRadius: 1.5 }}>
          خطا در دریافت روش‌های ارسال؛ لطفاً صفحه را دوباره بارگیری کنید.
        </Alert>
      ) : !hasOptions ? (
        <Alert severity="info" sx={{ borderRadius: 1.5 }}>
          فعلاً روشی برای ارسال ثبت نشده است.
        </Alert>
      ) : (
        <CarrierOptionList
          options={options}
          selectedCarrier={selectedCarrier}
          value={value}
          singleOption={singleOption}
          onSelect={setTransportId}
        />
      )}
      {hasOptions ? (
        <ShippingPaymentList
          paymentMethod={paymentMethod}
          onSelect={(method) => setShippingPaymentMethod(method)}
        />
      ) : null}
    </Stack>
  );
}
