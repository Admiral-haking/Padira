'use client';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import CreditCardRoundedIcon from '@mui/icons-material/CreditCardRounded';
import RadioButtonCheckedRoundedIcon from '@mui/icons-material/RadioButtonCheckedRounded';
import RadioButtonUncheckedRoundedIcon from '@mui/icons-material/RadioButtonUncheckedRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
  Stack,
  Typography,
} from '@mui/material';
import { formatToman } from './cart-summary-helpers';
import { getPaymentGatewayBrand } from './payment-gateway-brand';
import { Line } from './CartSummary';

import type { useCartSummaryController } from './CartSummary.cart-summary-controller';

type Model = ReturnType<typeof useCartSummaryController>;

export function renderCartSummary(model: Model) {
  const {
    show,
    action,
    lines,
    state,
    checkoutError,
    stockIssues,
    isCheckoutPending,
    isRedirectPending,
    isAuthGatePending,
    selectedGateway,
    selectGateway,
    totals,
    handleCheckout,
    checkoutDisabled,
    checkoutDisabledReason,
    paymentOptions,
    shippingDisplay,
    etaLabel,
    isGuestMode,
  } = model;
  const selectedPayment = paymentOptions.find((option) => option.value === selectedGateway);
  const checkoutLabel = isRedirectPending
    ? 'در حال اتصال به درگاه'
    : isGuestMode
      ? 'ورود و ادامه پرداخت'
      : selectedPayment
        ? `پرداخت با ${selectedPayment.title}`
        : 'ادامه پرداخت';
  const busy = isCheckoutPending || isRedirectPending || isAuthGatePending;
  const checkoutSpinner = busy ? <CircularProgress color="inherit" size={18} /> : null;
  const gatewayBrand = getPaymentGatewayBrand(selectedGateway);
  return (
    <Box sx={{ p: { xs: 0.75, md: 1.25 }, pb: { xs: show ? 17 : 0.75, md: 1.25 } }}>
      {isCheckoutPending || isRedirectPending ? (
        <Box
          role="status"
          aria-live="polite"
          sx={{
            position: 'fixed',
            inset: 0,
            zIndex: (muiTheme) => muiTheme.zIndex.modal + 2,
            display: 'grid',
            placeItems: 'center',
            p: 2,
            bgcolor: 'rgba(16, 16, 16, 0.42)',
            backdropFilter: 'blur(5px)',
          }}
        >
          <Box
            sx={{
              width: 'min(100%, 430px)',
              borderRadius: 1,
              bgcolor: 'background.paper',
              border: '1px solid',
              borderColor: 'divider',
              boxShadow: '0 24px 70px rgba(0,0,0,.28)',
              p: { xs: 2, sm: 2.5 },
              textAlign: 'center',
            }}
          >
            <Stack direction="row" justifyContent="center" alignItems="center" gap={1.25}>
              <Box
                aria-hidden
                sx={{
                  width: 48,
                  height: 48,
                  borderRadius: 1.75,
                  display: 'grid',
                  placeItems: 'center',
                  bgcolor: gatewayBrand.tint,
                  color: gatewayBrand.color,
                  fontWeight: 950,
                  fontSize: 17,
                }}
              >
                {gatewayBrand.mark}
              </Box>
              <Stack alignItems="flex-start" spacing={0.2}>
                <Typography variant="h6" fontWeight={900}>
                  ورود به {gatewayBrand.label}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  پرداخت امن و رمزگذاری‌شده
                </Typography>
              </Stack>
            </Stack>

            <Stack spacing={1.25} sx={{ mt: 2 }}>
              <Box
                sx={{
                  height: 6,
                  borderRadius: 99,
                  overflow: 'hidden',
                  bgcolor: gatewayBrand.tint,
                }}
              >
                <Box
                  sx={{
                    height: '100%',
                    width: isRedirectPending ? '86%' : '42%',
                    borderRadius: 99,
                    bgcolor: gatewayBrand.color,
                    transition: 'width 400ms ease',
                  }}
                />
              </Box>
              <Stack direction="row" justifyContent="center" alignItems="center" gap={1}>
                <CircularProgress size={18} thickness={5} sx={{ color: gatewayBrand.color }} />
                <Typography fontWeight={750}>
                  {isRedirectPending
                    ? 'در حال انتقال به درگاه پرداخت...'
                    : 'در حال آماده‌سازی امن پرداخت...'}
                </Typography>
              </Stack>
              <Typography variant="caption" color="text.secondary">
                این صفحه را نبندید و دکمه پرداخت را دوباره نزنید.
              </Typography>
            </Stack>
          </Box>
        </Box>
      ) : null}

      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        gap={1}
        sx={{ mb: 1 }}
      >
        <Stack direction="row" alignItems="center" gap={1} minWidth={0}>
          <Box
            sx={{
              width: 30,
              height: 30,
              borderRadius: 1.35,
              display: 'grid',
              placeItems: 'center',
              color: 'secondary.main',
              bgcolor: 'rgba(var(--mui-palette-secondary-mainChannel) / 0.12)',
              flexShrink: 0,
            }}
          >
            <CreditCardRoundedIcon fontSize="small" />
          </Box>
          <Typography variant="h6" fontWeight={900} noWrap>
            {show ? 'پرداخت سفارش' : 'جمع سفارش'}
          </Typography>
        </Stack>
        <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
          {lines.length} کالا
        </Typography>
      </Stack>

      <Accordion
        disableGutters
        elevation={0}
        sx={{
          display: { xs: 'block', sm: 'none' },
          mb: 1,
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: '10px !important',
          bgcolor: 'background.paper',
          '&:before': { display: 'none' },
        }}
      >
        <AccordionSummary
          expandIcon={<ExpandMoreRoundedIcon />}
          sx={{
            minHeight: 44,
            px: 1,
            '& .MuiAccordionSummary-content': { my: 0.75 },
          }}
        >
          <Stack direction="row" alignItems="center" justifyContent="space-between" width="100%">
            <Typography variant="body2" fontWeight={850}>
              مشاهده جزئیات سفارش
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {lines.length} کالا
            </Typography>
          </Stack>
        </AccordionSummary>
        <AccordionDetails sx={{ px: 1, pt: 0, pb: 1 }}>
          <Stack spacing={0.85}>
            <Line label="جمع کالاها" value={formatToman(totals.subtotal + totals.discountTotal)} />
            <Line
              label="تخفیف"
              value={
                totals.discountTotal > 0 ? `-${formatToman(totals.discountTotal)}` : formatToman(0)
              }
            />
            <Line label="هزینه ارسال" value={shippingDisplay} />
          </Stack>
        </AccordionDetails>
      </Accordion>

      <Stack
        spacing={1.25}
        sx={{
          display: { xs: 'none', sm: 'flex' },
          p: { xs: 1.05, md: 1.25 },
          borderRadius: 1.8,
          bgcolor: 'rgba(var(--mui-palette-common-backgroundChannel) / 0.035)',
          border: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Line label="جمع کالاها" value={formatToman(totals.subtotal + totals.discountTotal)} />
        <Line
          label="تخفیف"
          value={
            totals.discountTotal > 0 ? `-${formatToman(totals.discountTotal)}` : formatToman(0)
          }
        />
        <Line label="هزینه ارسال" value={shippingDisplay} />
      </Stack>
      {etaLabel ? (
        <Typography variant="caption" color="success.main" sx={{ mt: 0.5, fontWeight: 600 }}>
          {etaLabel}
        </Typography>
      ) : null}

      <Divider sx={{ my: { xs: 1, sm: 1.5 }, opacity: 0.65 }} />

      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        gap={0.4}
        sx={{
          p: { xs: 0.75, md: 1 },
          borderRadius: { xs: 1.35, md: 1.9 },
          bgcolor: {
            xs: 'background.default',
            sm: 'rgba(var(--mui-palette-secondary-mainChannel) / 0.12)',
          },
          border: {
            xs: '1px solid rgba(var(--mui-palette-text-primaryChannel) / 0.1)',
            sm: '1px solid rgba(var(--mui-palette-secondary-mainChannel) / 0.24)',
          },
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.04)',
        }}
      >
        <Typography
          variant="subtitle1"
          fontWeight={850}
          sx={{ fontSize: { xs: '0.92rem', sm: '1rem' } }}
        >
          قابل پرداخت
        </Typography>
        <Typography
          variant="h5"
          fontWeight={950}
          color="secondary.main"
          sx={{ lineHeight: 1.15, fontSize: { xs: '1.12rem', sm: '1.5rem' } }}
        >
          {formatToman(totals.grandTotal)}
        </Typography>
      </Stack>

      {!show ? (
        <Stack direction="row" alignItems="center" sx={{ my: { xs: 0.85, sm: 1.25 } }} gap={1}>
          {action}
        </Stack>
      ) : null}

      {!show ? (
        <Alert severity="info" sx={{ py: 0.5, borderRadius: 1.5 }}>
          <Typography variant="caption" display="block" sx={{ lineHeight: 1.7 }}>
            پرداخت بعد از تکمیل آدرس و روش ارسال فعال می‌شود.
          </Typography>
          {paymentOptions.length > 0 ? (
            <Typography variant="caption" display="block" sx={{ mt: 0.35, fontWeight: 800 }}>
              درگاه‌های فعال: {paymentOptions.map((option) => option.title).join('، ')}
            </Typography>
          ) : null}
        </Alert>
      ) : null}

      {show ? (
        <Stack gap={{ xs: 1, md: 1.25 }} sx={{ my: 1 }}>
          <>
            <Box>
              <Typography variant="subtitle1" fontWeight={900}>
                {paymentOptions.length > 1 ? 'درگاه پرداخت را انتخاب کنید' : 'درگاه پرداخت'}
              </Typography>
              {paymentOptions.length > 1 ? (
                <Typography variant="body2" color="text.secondary">
                  روش دلخواه را انتخاب کنید؛ سپس دکمه پرداخت را بزنید.
                </Typography>
              ) : null}
            </Box>

            {paymentOptions.length === 0 ? (
              <Alert severity="warning">
                در حال حاضر هیچ درگاه پرداخت آنلاینی برای این سفارش فعال نیست.
              </Alert>
            ) : paymentOptions.length === 1 && selectedPayment ? (
              <Stack
                direction="row"
                alignItems="center"
                gap={1}
                sx={{
                  minHeight: 56,
                  p: 1,
                  borderRadius: 1.5,
                  border: '1px solid',
                  borderColor: 'success.main',
                  bgcolor: 'rgba(var(--mui-palette-success-mainChannel) / 0.055)',
                }}
              >
                <Box
                  sx={{
                    width: 40,
                    height: 40,
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                    overflow: 'hidden',
                    borderRadius: 1,
                    bgcolor: 'background.paper',
                    border: '1px solid',
                    borderColor: 'divider',
                    '& img': { width: 36, height: 36 },
                  }}
                >
                  {selectedPayment.icon}
                </Box>
                <Box minWidth={0} flex={1}>
                  <Typography variant="body2" fontWeight={850}>
                    {selectedPayment.title}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    روش پرداخت فعال سفارش
                  </Typography>
                </Box>
                <RadioButtonCheckedRoundedIcon sx={{ color: 'success.main', fontSize: 22 }} />
              </Stack>
            ) : (
              <Box
                role="radiogroup"
                aria-label="روش پرداخت"
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
                  gap: 0.75,
                }}
              >
                {paymentOptions.map((option) => {
                  const selected = selectedGateway === option.value;
                  return (
                    <Box
                      key={option.value}
                      component="button"
                      type="button"
                      disabled={isCheckoutPending || isRedirectPending || option.disabled}
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        if (!isCheckoutPending && !isRedirectPending && !option.disabled) {
                          selectGateway(option.value);
                        }
                      }}
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: { xs: 0.9, md: 1 },
                        width: '100%',
                        minHeight: 60,
                        px: 1,
                        py: 0.75,
                        borderRadius: 1.5,
                        border: '1px solid',
                        borderColor: selected ? 'secondary.main' : 'divider',
                        backgroundColor: selected
                          ? 'rgba(var(--mui-palette-secondary-mainChannel) / 0.08)'
                          : 'background.paper',
                        backgroundImage: 'none',
                        boxShadow: 'none',
                        textAlign: 'right',
                        cursor:
                          isCheckoutPending || isRedirectPending || option.disabled
                            ? 'default'
                            : 'pointer',
                        opacity: option.disabled ? 0.72 : 1,
                        transition: 'background-color 160ms ease, border-color 160ms ease',
                        outline: 'none',
                        position: 'relative',
                        overflow: 'hidden',
                        font: 'inherit',
                        '&:hover':
                          isCheckoutPending || isRedirectPending || option.disabled
                            ? undefined
                            : {
                                borderColor: 'secondary.main',
                                backgroundColor:
                                  'rgba(var(--mui-palette-secondary-mainChannel) / 0.04)',
                              },
                      }}
                    >
                      <Box
                        sx={{
                          width: 42,
                          height: 42,
                          borderRadius: 1,
                          display: 'grid',
                          placeItems: 'center',
                          flexShrink: 0,
                          color: option.accent,
                          overflow: 'hidden',
                          position: 'relative',
                          zIndex: 1,
                          backgroundColor: 'background.paper',
                          border: '1px solid',
                          borderColor: 'divider',
                          '& img': {
                            width: 38,
                            height: 38,
                          },
                        }}
                      >
                        {option.icon}
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0, position: 'relative', zIndex: 1 }} dir="rtl">
                        <Typography
                          variant="body2"
                          fontWeight={selected ? 900 : 750}
                          sx={{
                            color: 'text.primary',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            lineHeight: 1.35,
                            minWidth: 0,
                            width: '100%',
                          }}
                        >
                          {option.title}
                        </Typography>
                        {option.subtitle ? (
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{
                              mt: { xs: 0.15, md: 0.2 },
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              lineHeight: 1.5,
                              fontWeight: 500,
                              display: 'block',
                            }}
                          >
                            {option.subtitle}
                          </Typography>
                        ) : null}
                      </Box>
                      <Box
                        sx={{
                          flexShrink: 0,
                          position: 'relative',
                          zIndex: 1,
                          display: 'grid',
                          placeItems: 'center',
                          color: selected
                            ? 'success.main'
                            : 'rgba(var(--mui-palette-text-primaryChannel) / 0.34)',
                        }}
                      >
                        {selected ? (
                          <RadioButtonCheckedRoundedIcon sx={{ fontSize: 22 }} />
                        ) : (
                          <RadioButtonUncheckedRoundedIcon sx={{ fontSize: 22 }} />
                        )}
                      </Box>
                    </Box>
                  );
                })}
              </Box>
            )}
          </>

          {checkoutError ? (
            <Alert severity="error" sx={{ py: 0.5, borderRadius: 1.5 }}>
              <Typography variant="body2" fontWeight={700}>
                {checkoutError}
              </Typography>
              {/* One line per offending item so the customer knows exactly which
                  product to adjust and how many are actually buyable. */}
              {stockIssues.length > 1 ? (
                <Stack component="ul" gap={0.35} sx={{ m: 0, mt: 0.75, pr: 2 }}>
                  {stockIssues.map((issue) => (
                    <Typography
                      key={issue.variantId}
                      component="li"
                      variant="caption"
                      sx={{ lineHeight: 1.7 }}
                    >
                      {issue.message}
                    </Typography>
                  ))}
                </Stack>
              ) : null}
            </Alert>
          ) : null}

          <Button
            variant="contained"
            size="large"
            onClick={() => handleCheckout(selectedGateway)}
            disabled={checkoutDisabled}
            sx={{
              display: { xs: 'none', sm: 'inline-flex' },
              mt: 0.5,
              py: 1.25,
              borderRadius: 1.75,
              fontWeight: 800,
              fontSize: '1rem',
              position: { xs: show ? 'sticky' : 'static', md: 'static' },
              bottom: { xs: 12, md: 'auto' },
              zIndex: { xs: 3, md: 'auto' },
              backdropFilter: { xs: show ? 'blur(10px)' : 'none', md: 'none' },
              boxShadow: '0 6px 18px rgba(var(--mui-palette-primary-mainChannel) / 0.16)',
              transition: 'box-shadow 0.2s ease',
              '&:hover': {
                boxShadow: '0 8px 22px rgba(var(--mui-palette-primary-mainChannel) / 0.2)',
              },
              '&.Mui-disabled': { boxShadow: 'none', opacity: 0.6 },
            }}
            endIcon={checkoutSpinner}
          >
            {checkoutLabel}
          </Button>
          {checkoutDisabled && checkoutDisabledReason ? (
            <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>
              {checkoutDisabledReason}
            </Typography>
          ) : null}

          {/* کاهش‌دهنده اضطراب پرداخت: یادآوری امنیت درست در لحظه تصمیم. */}
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="center"
            gap={0.75}
            sx={{ px: 1, textAlign: 'center' }}
          >
            <LockOutlinedIcon sx={{ fontSize: 14 }} color="success" />
            <Typography variant="caption" color="text.secondary">
              پرداخت امن از طریق درگاه رسمی
            </Typography>
          </Stack>

          <Stack direction="row" alignItems="center" justifyContent="center">
            {action}
          </Stack>
        </Stack>
      ) : null}

      {show ? (
        <Box
          sx={{
            display: { xs: 'block', sm: 'none' },
            position: 'fixed',
            insetInline: 0,
            bottom: 'calc(56px + env(safe-area-inset-bottom))',
            zIndex: (muiTheme) => muiTheme.zIndex.appBar,
            px: 1.25,
            pt: 0.75,
            pb: 0.75,
            borderTop: '1px solid',
            borderColor: 'divider',
            bgcolor: 'rgba(var(--mui-palette-background-paperChannel) / 0.96)',
            backdropFilter: 'blur(14px)',
            boxShadow: '0 -2px 10px rgba(var(--mui-palette-common-onBackgroundChannel) / 0.07)',
          }}
        >
          <Stack direction="row" alignItems="center" gap={1}>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                قابل پرداخت
              </Typography>
              <Typography
                variant="subtitle1"
                fontWeight={950}
                color="secondary.main"
                noWrap
                sx={{ lineHeight: 1.35 }}
              >
                {formatToman(totals.grandTotal)}
              </Typography>
            </Box>
            <Button
              variant="contained"
              size="large"
              onClick={() => handleCheckout(selectedGateway)}
              disabled={checkoutDisabled}
              endIcon={checkoutSpinner}
              sx={{
                minWidth: 164,
                minHeight: 48,
                borderRadius: 1.5,
                fontWeight: 900,
                px: 2,
                whiteSpace: 'nowrap',
                '& .MuiButton-endIcon': { m: 0, marginInlineStart: 0.75 },
              }}
            >
              {checkoutLabel}
            </Button>
          </Stack>
          {checkoutDisabled && checkoutDisabledReason ? (
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ display: 'block', textAlign: 'center', mt: 0.65, lineHeight: 1.65 }}
            >
              {checkoutDisabledReason}
            </Typography>
          ) : null}
        </Box>
      ) : null}

      {state.offerCode ? (
        <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
          کد تخفیف واردشده: {state.offerCode}
        </Typography>
      ) : null}
    </Box>
  );
}
