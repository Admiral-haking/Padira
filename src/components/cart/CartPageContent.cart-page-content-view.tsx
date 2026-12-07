'use client';
import React from 'react';
import {
  Alert,
  Box,
  Typography,
  Stack,
  Paper,
  Divider,
  Tooltip,
  Chip,
  IconButton,
  Button,
  Grid,
  Container,
  Skeleton,
  ButtonBase,
  Accordion,
  AccordionDetails,
  AccordionSummary,
} from '@mui/material';
import ShoppingBagRoundedIcon from '@mui/icons-material/ShoppingBagRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import LocalShippingRoundedIcon from '@mui/icons-material/LocalShippingRounded';
import LocationOnRoundedIcon from '@mui/icons-material/LocationOnRounded';
import DiscountRoundedIcon from '@mui/icons-material/DiscountRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import CartLineItem from './CartLineItem';
import OfferInput from './OfferInput';
import CarrierSelect from './CarrierSelect';
import AddressForm from './AddressForm';
import CartSummary from './CartSummary';
import { UPSELL_FALLBACK_IMAGE, formatPrice } from './cart-page-helpers';
import { CheckoutProgressNav } from './CheckoutProgressNav';
import { CheckoutStatusChip } from './CheckoutStatusChip';
import { CartPaymentContext } from './CartPaymentContext';
import { CheckoutPageHeader } from './CheckoutPageHeader';
import { SavedCartLines } from './SavedCartLines';
import { CartEmptyState } from './CartEmptyState';

import type { useCartPageContentController } from './CartPageContent.cart-page-content-controller';

type Model = ReturnType<typeof useCartPageContentController>;

export function renderCartPageContent(model: Model) {
  const {
    lines,
    availability,
    savedLines,
    clear,
    addFixedLine,
    addPerUnitLine,
    syncLineConstraints,
    upsellProducts,
    setUpsellProducts,
    isUpsellLoading,
    setIsUpsellLoading,
    carouselRef,
    carouselControls,
    setCarouselControls,
    recentlyAddedTimer,
    recentlyAddedId,
    setRecentlyAddedId,
    variantConstraintsCache,
    productConstraintsInFlight,
    updateCarouselControls,
    handleUpsellClick,
    scrollCarousel,
    steps,
    activeStep,
    setActiveStep,
    handleNext,
    handleBack,
    stepMessage,
    showCart,
    showAddress,
    showPayment,
    hasAddressSnapshot,
    hasTransportSelection,
    addressSummary,
    shippingSummary,
    renderStepper,
  } = model;
  const pageTitle = ['سبد خرید', 'آدرس و ارسال', 'پرداخت'][activeStep] ?? 'سبد خرید';
  const pageHint = [
    'اقلام و تعداد را بررسی کنید.',
    'آدرس و روش ارسال را مشخص کنید.',
    'روش پرداخت را انتخاب و سفارش را نهایی کنید.',
  ][activeStep];
  return (
    <>
      <Container maxWidth="lg" sx={{ px: { xs: 1.25, sm: 2 } }}>
        <Box sx={{ position: 'relative', py: { xs: 1.25, md: 2 } }}>
          <CheckoutPageHeader title={pageTitle} hint={pageHint} />

          <CheckoutProgressNav steps={steps} activeStep={activeStep} onSelect={setActiveStep} />

          {/* Main Content */}
          <Grid container spacing={{ xs: 1, md: 1.25 }} alignItems="flex-start">
            {showCart && (
              <Grid size={{ xs: 12, md: 8 }}>
                <Stack spacing={1.25}>
                  <Paper
                    elevation={0}
                    sx={{
                      p: { xs: 0.75, md: 1.25 },
                      borderRadius: 1.6,
                      border: 1,
                      borderColor: 'divider',
                      boxShadow: 'none',
                    }}
                  >
                    <Stack spacing={{ xs: 0.75, md: 1 }}>
                      <Stack
                        direction="row"
                        alignItems="center"
                        justifyContent="space-between"
                        gap={1}
                      >
                        <Stack direction="row" gap={0.75} alignItems="center" minWidth={0}>
                          <Box
                            sx={{
                              width: 28,
                              height: 28,
                              borderRadius: 1.25,
                              display: 'grid',
                              placeItems: 'center',
                              color: 'secondary.main',
                              bgcolor: 'rgba(var(--mui-palette-secondary-mainChannel) / 0.12)',
                              flexShrink: 0,
                            }}
                          >
                            <ShoppingBagRoundedIcon fontSize="small" />
                          </Box>
                          <Typography variant="subtitle1" fontWeight={850}>
                            اقلام سبد
                          </Typography>
                          {!!lines.length && (
                            <Chip
                              label={`${lines.length} مورد`}
                              size="small"
                              sx={{ borderRadius: 1.5 }}
                            />
                          )}
                        </Stack>
                        {!!lines.length && (
                          <Tooltip title="خالی کردن سبد">
                            <span>
                              <IconButton
                                size="small"
                                color="error"
                                onClick={() => {
                                  if (window.confirm('همه کالاهای سبد خرید حذف شوند؟')) clear();
                                }}
                                aria-label="خالی کردن سبد خرید"
                              >
                                <DeleteOutlineRoundedIcon />
                              </IconButton>
                            </span>
                          </Tooltip>
                        )}
                      </Stack>

                      <Divider
                        variant="fullWidth"
                        sx={{ display: { xs: 'none', sm: 'block' }, opacity: 0.65 }}
                      />
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ display: { xs: 'none', sm: 'block' } }}
                      >
                        فقط تعداد و گزینه‌های ضروری را نهایی کنید.
                      </Typography>

                      {lines.length === 0 ? (
                        <CartEmptyState />
                      ) : (
                        <Stack spacing={1.1}>
                          {lines.map((line) => (
                            <CartLineItem
                              key={line.variantId}
                              line={line}
                              availability={availability.get(line.variantId)}
                            />
                          ))}
                        </Stack>
                      )}
                    </Stack>
                  </Paper>
                  <SavedCartLines lines={savedLines} />
                  {(isUpsellLoading || upsellProducts.length > 0) && (
                    <Accordion
                      disableGutters
                      elevation={0}
                      sx={{
                        borderRadius: 1.5,
                        border: '1px solid',
                        borderColor: 'divider',
                        bgcolor: 'rgba(var(--mui-palette-background-defaultChannel) / 0.42)',
                        '&:before': { display: 'none' },
                      }}
                    >
                      <AccordionSummary
                        expandIcon={<ExpandMoreRoundedIcon />}
                        sx={{ px: { xs: 1, md: 1.35 }, minHeight: 56 }}
                      >
                        <Stack
                          direction="row"
                          alignItems="center"
                          justifyContent="space-between"
                          sx={{ width: '100%' }}
                        >
                          <Box>
                            <Typography variant="subtitle2" fontWeight={800}>
                              خریدهای مکمل
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              اختیاری است؛ فقط در صورت نیاز اضافه کنید.
                            </Typography>
                          </Box>
                          <Stack direction="row" spacing={0.5} sx={{ mr: 1 }}>
                            <IconButton
                              size="small"
                              onClick={() => scrollCarousel(-1)}
                              aria-label="اسکرول به عقب"
                              sx={{
                                bgcolor: 'background.paper',
                                border: '1px solid',
                                borderColor: 'divider',
                              }}
                            >
                              <ChevronRightRoundedIcon fontSize="small" />
                            </IconButton>
                            <IconButton
                              size="small"
                              onClick={() => scrollCarousel(1)}
                              aria-label="اسکرول به جلو"
                              sx={{
                                bgcolor: 'background.paper',
                                border: '1px solid',
                                borderColor: 'divider',
                              }}
                            >
                              <ChevronLeftRoundedIcon fontSize="small" />
                            </IconButton>
                          </Stack>
                        </Stack>
                      </AccordionSummary>
                      <AccordionDetails sx={{ px: { xs: 1, md: 1.35 }, pb: { xs: 1, md: 1.35 } }}>
                        <Box sx={{ position: 'relative' }}>
                          <Box
                            ref={carouselRef}
                            sx={{
                              display: 'flex',
                              gap: 0.85,
                              overflowX: 'auto',
                              scrollSnapType: 'x proximity',
                              scrollBehavior: 'smooth',
                              direction: 'ltr',
                              px: 0.25,
                              py: 0.25,
                              '&::-webkit-scrollbar': { display: 'none' },
                              scrollbarWidth: 'none',
                            }}
                          >
                            {isUpsellLoading && upsellProducts.length === 0 ? (
                              <>
                                {[...Array(4)].map((_, index) => (
                                  <Skeleton
                                    key={`upsell-skeleton-${index}`}
                                    variant="rounded"
                                    width={160}
                                    height={198}
                                    sx={{ flex: '0 0 auto', borderRadius: 1.6 }}
                                  />
                                ))}
                              </>
                            ) : (
                              upsellProducts.map((product) => {
                                const isRecentlyAdded = recentlyAddedId === product.line.variantId;
                                return (
                                  <ButtonBase
                                    key={product.line.variantId}
                                    focusRipple
                                    disabled={!product.inStock}
                                    onClick={() => handleUpsellClick(product)}
                                    sx={{
                                      flex: '0 0 auto',
                                      width: { xs: 132, sm: 156 },
                                      borderRadius: 1.4,
                                      overflow: 'hidden',
                                      display: 'flex',
                                      flexDirection: 'column',
                                      alignItems: 'stretch',
                                      border: '1px solid',
                                      borderColor: isRecentlyAdded ? 'primary.main' : 'divider',
                                      bgcolor: 'background.paper',
                                      p: 0,
                                      textAlign: 'right',
                                      direction: 'rtl',
                                      position: 'relative',
                                      transition: 'transform 0.2s ease, box-shadow 0.2s ease',
                                      '&:hover': product.inStock
                                        ? {
                                            transform: 'translateY(-2px)',
                                            boxShadow: 2,
                                          }
                                        : undefined,
                                      '&.Mui-disabled': {
                                        opacity: 1,
                                        bgcolor: 'action.disabledBackground',
                                      },
                                      scrollSnapAlign: 'start',
                                    }}
                                  >
                                    {isRecentlyAdded && (
                                      <Chip
                                        label="افزوده شد"
                                        color="primary"
                                        size="small"
                                        sx={{ position: 'absolute', top: 8, left: 8, zIndex: 1 }}
                                      />
                                    )}
                                    <Box
                                      sx={{
                                        position: 'relative',
                                        width: '100%',
                                        aspectRatio: '1 / 1',
                                        overflow: 'hidden',
                                      }}
                                    >
                                      <Box
                                        component="img"
                                        alt={product.title}
                                        src={product.imageUrl ?? UPSELL_FALLBACK_IMAGE}
                                        style={{
                                          objectFit: 'contain',
                                          filter: product.inStock ? 'none' : 'grayscale(100%)',
                                          transition: 'transform 0.3s ease',
                                          position: 'absolute',
                                          left: 0,
                                          top: 0,
                                          right: 0,
                                          bottom: 0,
                                          width: '100%',
                                          height: '100%',
                                        }}
                                      />
                                      {!product.inStock && (
                                        <Box
                                          sx={{
                                            position: 'absolute',
                                            inset: 0,
                                            bgcolor:
                                              'rgba(var(--mui-palette-common-onBackgroundChannel) / 0.35)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                          }}
                                        >
                                          <Typography variant="caption" color="common.white">
                                            ناموجود
                                          </Typography>
                                        </Box>
                                      )}
                                    </Box>
                                    <Stack spacing={0.4} sx={{ p: 0.9, width: '100%' }}>
                                      <Typography
                                        variant="caption"
                                        color="text.primary"
                                        noWrap
                                        sx={{ fontWeight: 700 }}
                                      >
                                        {product.title}
                                      </Typography>
                                      <Stack direction="row" spacing={0.75} alignItems="baseline">
                                        {typeof product.originalPrice === 'number' &&
                                          product.originalPrice > product.finalPrice && (
                                            <Typography
                                              variant="caption"
                                              color="text.secondary"
                                              sx={{ textDecoration: 'line-through' }}
                                            >
                                              {formatPrice(product.originalPrice)}
                                            </Typography>
                                          )}
                                        <Typography
                                          variant="body2"
                                          color="text.primary"
                                          fontWeight={800}
                                        >
                                          {formatPrice(product.finalPrice)}
                                        </Typography>
                                      </Stack>
                                      {typeof product.discountPercent === 'number' &&
                                      product.discountPercent > 0 ? (
                                        <Typography variant="caption" color="success.main">
                                          {product.discountPercent}% تخفیف
                                        </Typography>
                                      ) : null}
                                      {product.inStock ? (
                                        <Typography
                                          variant="caption"
                                          color="primary.main"
                                          sx={{ fontWeight: 700 }}
                                        >
                                          افزودن سریع
                                        </Typography>
                                      ) : (
                                        <Typography variant="caption" color="text.secondary">
                                          محصول ناموجود است
                                        </Typography>
                                      )}
                                    </Stack>
                                  </ButtonBase>
                                );
                              })
                            )}
                          </Box>
                        </Box>
                      </AccordionDetails>
                    </Accordion>
                  )}
                </Stack>
              </Grid>
            )}

            {/* Middle: Progressive Details (Address + Shipping) */}
            {showAddress && (
              <Grid size={{ xs: 12, md: 8 }}>
                <Paper
                  elevation={0}
                  sx={{
                    p: { xs: 0.75, md: 1.1 },
                    borderRadius: 1.6,
                    border: 1,
                    borderColor: 'divider',
                    boxShadow: 'none',
                  }}
                >
                  <Stack spacing={0.75}>
                    <Box
                      sx={{
                        p: 0.85,
                        borderRadius: 1.5,
                        border: '1px solid',
                        borderColor: 'divider',
                        bgcolor: 'background.paper',
                      }}
                    >
                      <Stack direction="row" alignItems="center" gap={0.75} sx={{ mb: 0.75 }}>
                        <Box
                          sx={{
                            width: 30,
                            height: 30,
                            borderRadius: 1.25,
                            display: 'grid',
                            placeItems: 'center',
                            color: 'secondary.main',
                            bgcolor: 'rgba(var(--mui-palette-secondary-mainChannel) / 0.12)',
                            flexShrink: 0,
                          }}
                        >
                          <LocationOnRoundedIcon fontSize="small" />
                        </Box>
                        <Box minWidth={0} flex={1}>
                          <Typography variant="subtitle1" fontWeight={850}>
                            اطلاعات تحویل
                          </Typography>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{ display: { xs: 'none', sm: 'block' } }}
                          >
                            گیرنده، شهر و نشانی دقیق سفارش
                          </Typography>
                        </Box>
                        <CheckoutStatusChip complete={hasAddressSnapshot} />
                      </Stack>
                      <AddressForm />
                    </Box>

                    <Box
                      sx={{
                        p: 0.85,
                        borderRadius: 1.5,
                        border: '1px solid',
                        borderColor: hasTransportSelection ? 'success.main' : 'divider',
                        bgcolor: hasTransportSelection
                          ? 'rgba(var(--mui-palette-success-mainChannel) / 0.035)'
                          : 'background.paper',
                      }}
                    >
                      <Stack direction="row" alignItems="center" gap={0.75} sx={{ mb: 0.75 }}>
                        <Box
                          sx={{
                            width: 30,
                            height: 30,
                            borderRadius: 1.25,
                            display: 'grid',
                            placeItems: 'center',
                            color: 'success.main',
                            bgcolor: 'rgba(var(--mui-palette-success-mainChannel) / 0.1)',
                            flexShrink: 0,
                          }}
                        >
                          <LocalShippingRoundedIcon fontSize="small" />
                        </Box>
                        <Box minWidth={0} flex={1}>
                          <Typography variant="subtitle1" fontWeight={850}>
                            روش و هزینه ارسال
                          </Typography>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{ display: { xs: 'none', sm: 'block' } }}
                          >
                            روش حمل و زمان پرداخت هزینه ارسال را مشخص کنید
                          </Typography>
                        </Box>
                        <CheckoutStatusChip
                          complete={hasTransportSelection}
                          completeLabel="انتخاب شده"
                          pendingLabel="انتخاب نشده"
                        />
                      </Stack>
                      <CarrierSelect />
                    </Box>
                  </Stack>
                </Paper>
              </Grid>
            )}
            {showPayment && (
              <CartPaymentContext
                addressSummary={addressSummary}
                shippingSummary={shippingSummary}
                onEditShipping={() => setActiveStep(1)}
              />
            )}
            {/* Right: Summary (unchanged behavior; sticky) */}
            <Grid size={{ xs: 12, md: activeStep === 2 ? 8 : 4 }}>
              <Box sx={{ position: { md: 'sticky' }, top: { md: 24 }, zIndex: 1 }}>
                <Paper
                  elevation={0}
                  sx={{
                    p: { xs: 1, md: 1.2 },
                    borderRadius: 1.9,
                    border: 1,
                    borderColor: 'divider',
                    boxShadow: 'none',
                  }}
                >
                  {activeStep === 2 && (
                    <Accordion
                      disableGutters
                      elevation={0}
                      sx={{
                        mb: 1,
                        border: '1px solid',
                        borderColor: 'divider',
                        borderRadius: '8px !important',
                        bgcolor: 'background.default',
                        '&:before': { display: 'none' },
                      }}
                    >
                      <AccordionSummary
                        expandIcon={<ExpandMoreRoundedIcon />}
                        sx={{
                          minHeight: 48,
                          px: 1.25,
                          '& .MuiAccordionSummary-content': { my: 1 },
                        }}
                      >
                        <Stack direction="row" alignItems="center" gap={1} minWidth={0}>
                          <DiscountRoundedIcon color="primary" fontSize="small" />
                          <Typography variant="subtitle2" fontWeight={800}>
                            کد تخفیف
                          </Typography>
                        </Stack>
                      </AccordionSummary>
                      <AccordionDetails sx={{ px: 1.25, pt: 0, pb: 1.25 }}>
                        <OfferInput />
                      </AccordionDetails>
                    </Accordion>
                  )}
                  {stepMessage ? <Alert severity="warning">{stepMessage}</Alert> : null}
                  <CartSummary show={activeStep === 2} action={renderStepper} />
                </Paper>
              </Box>
            </Grid>
          </Grid>
          {/* Navigation */}
        </Box>
      </Container>
    </>
  );
}
