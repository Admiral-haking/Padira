'use client';
import { ReactNode, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { Box, Button, CircularProgress, Divider, Stack, Typography } from '@mui/material';
import {
  priceCartAction,
  checkoutAndPayAction,
  checkSnappPayEligibilityAction,
  checkTorobPayEligibilityAction,
  getAvailablePaymentGatewaysAction,
  preflightCheckoutInventoryAction,
  type CheckoutInventoryPreflightIssue,
  type PriceCartResult,
  type SnappPayEligibilityResult,
  type TorobPayEligibilityResult,
} from '@/app/(public)/cart/actions';
import { useTransportOptions } from '@/hooks/cart/useTransportOptions';
import { useCart } from '@/hooks/cart/useCart';
import { useAuth } from '@/auth';
import { useLoginDialog } from '@/auth';
import {
  type PaymentGateway,
  formatToman,
  computeLocalEstimate,
  cloneState,
} from '@/components/cart/cart-summary-helpers';
import { Line } from '@/components/cart/CartSummary';
import { CHECKOUT_GATEWAY_STORAGE_KEY } from '@/components/cart/checkout-session';
import { trackCommerceEvent } from '@/lib/commerce-analytics';
import { CAMPAIGN_ATTRIBUTION_KEY } from '@/components/cart/BuyLinkHandler';

function readCampaignAttribution() {
  if (typeof window === 'undefined') return undefined;
  try {
    const raw = window.sessionStorage.getItem(CAMPAIGN_ATTRIBUTION_KEY);
    if (!raw) return undefined;
    const value = JSON.parse(raw) as Record<string, unknown>;
    const clean = (item: unknown, max: number) =>
      typeof item === 'string' && item.trim() ? item.trim().slice(0, max) : undefined;
    const attribution = {
      campaign: clean(value.campaign, 160),
      source: clean(value.source, 120),
      medium: clean(value.medium, 120),
    };
    return attribution.campaign || attribution.source || attribution.medium
      ? attribution
      : undefined;
  } catch {
    return undefined;
  }
}

export function useCartSummaryController({ show, action }: { show: boolean; action: ReactNode }) {
  const { lines, state } = useCart();
  const { user, status: authStatus, refresh: refreshAuth } = useAuth();
  const { openLogin } = useLoginDialog();
  useTransportOptions();

  const isGuestMode = !user?._id && !user?.id;
  // `AuthProvider` only fetches /api/me a moment after mount, so an early click
  // would otherwise read "logged out" for someone who is signed in.
  const isAuthResolved = authStatus === 'authenticated' || authStatus === 'unauthenticated';

  const initialEstimate = useMemo(() => computeLocalEstimate(lines), [lines]);
  const [pricingResult, setPricingResult] = useState<PriceCartResult>({
    status: 'empty',
    estimate: initialEstimate,
  });
  const [pricingMessage, setPricingMessage] = useState<string | null>(null);
  const [isPricingPending, startPricingTransition] = useTransition();
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [stockIssues, setStockIssues] = useState<CheckoutInventoryPreflightIssue[]>([]);
  const [isCheckoutPending, startCheckoutTransition] = useTransition();
  const [isRedirectPending, setIsRedirectPending] = useState(false);
  const [selectedGateway, setSelectedGateway] = useState<PaymentGateway>('zarinpal');
  const hasRestoredGatewayRef = useRef(false);
  const hasMountedGatewayPersistenceRef = useRef(false);
  const [availableGateways, setAvailableGateways] = useState<PaymentGateway[]>(['zarinpal']);
  const [isAuthGatePending, setIsAuthGatePending] = useState(false);
  const pendingGatewayRef = useRef<PaymentGateway | null>(null);
  const redirectTimerRef = useRef<number | null>(null);
  const pricingRequestRef = useRef(0);
  const eligibilityRequestRef = useRef(0);
  const torobEligibilityRequestRef = useRef(0);
  const checkoutAttemptKeyRef = useRef<string | null>(null);

  const [snappPayEligibility, setSnappPayEligibility] = useState<SnappPayEligibilityResult | null>(
    null,
  );
  const [torobPayEligibility, setTorobPayEligibility] = useState<TorobPayEligibilityResult | null>(
    null,
  );

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    getAvailablePaymentGatewaysAction()
      .then((gateways) => {
        if (!cancelled) {
          setAvailableGateways(gateways);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (hasRestoredGatewayRef.current) return;
    hasRestoredGatewayRef.current = true;
    const storedGateway = window.sessionStorage.getItem(
      CHECKOUT_GATEWAY_STORAGE_KEY,
    ) as PaymentGateway | null;
    if (storedGateway) setSelectedGateway(storedGateway);
  }, []);

  useEffect(() => {
    if (!hasRestoredGatewayRef.current) return;
    if (!hasMountedGatewayPersistenceRef.current) {
      hasMountedGatewayPersistenceRef.current = true;
      return;
    }
    window.sessionStorage.setItem(CHECKOUT_GATEWAY_STORAGE_KEY, selectedGateway);
  }, [selectedGateway]);

  useEffect(() => {
    const nextEstimate = computeLocalEstimate(lines);
    const requestId = pricingRequestRef.current + 1;
    pricingRequestRef.current = requestId;

    setCheckoutError(null);
    setPricingResult((prev) => ({
      ...prev,
      estimate: nextEstimate,
      ...(prev.status === 'success' ? { status: 'incomplete' as const } : {}),
      ...(prev.status === 'success' ? { message: 'در حال به‌روزرسانی مبلغ نهایی سفارش...' } : {}),
    }));
    setPricingMessage(lines.length ? 'در حال به‌روزرسانی مبلغ نهایی سفارش...' : null);

    const snapshot = cloneState({
      ...state,
      lines,
      attribution: readCampaignAttribution(),
    });

    const timer = setTimeout(() => {
      startPricingTransition(() => {
        priceCartAction(snapshot)
          .then((result) => {
            if (pricingRequestRef.current !== requestId) {
              return;
            }
            setPricingResult(result);
            if (result.status === 'error' || result.status === 'incomplete') {
              setPricingMessage(result.message ?? null);
            } else {
              setPricingMessage(null);
            }
          })
          .catch((error) => {
            if (pricingRequestRef.current !== requestId) {
              return;
            }
            console.error('priceCartAction failed', error);
            setPricingResult({
              status: 'error',
              estimate: nextEstimate,
              message: 'خطا در محاسبه مبلغ سفارش',
            });
            setPricingMessage('خطا در محاسبه مبلغ سفارش');
          });
      });
    }, 400);

    return () => {
      clearTimeout(timer);
    };
  }, [lines, state]);

  const grandTotal = useMemo(() => {
    if (pricingResult.status === 'success') {
      return pricingResult.totals.grandTotal;
    }
    return null;
  }, [pricingResult]);

  useEffect(() => {
    if (grandTotal === null || grandTotal <= 0) {
      setSnappPayEligibility(null);
      return;
    }

    const requestId = eligibilityRequestRef.current + 1;
    eligibilityRequestRef.current = requestId;
    let cancelled = false;

    checkSnappPayEligibilityAction(grandTotal)
      .then((result) => {
        if (!cancelled && eligibilityRequestRef.current === requestId) {
          setSnappPayEligibility(result);
        }
      })
      .catch((error) => {
        console.error('SnappPay eligibility check failed', error);
        if (!cancelled && eligibilityRequestRef.current === requestId) {
          setSnappPayEligibility({ enabled: false, reason: 'eligibility_failed' });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [grandTotal]);

  useEffect(() => {
    if (grandTotal === null || grandTotal <= 0) {
      setTorobPayEligibility(null);
      return;
    }

    const requestId = torobEligibilityRequestRef.current + 1;
    torobEligibilityRequestRef.current = requestId;
    let cancelled = false;

    checkTorobPayEligibilityAction(grandTotal)
      .then((result) => {
        if (!cancelled && torobEligibilityRequestRef.current === requestId) {
          setTorobPayEligibility(result);
        }
      })
      .catch((error) => {
        console.error('TorobPay eligibility check failed', error);
        if (!cancelled && torobEligibilityRequestRef.current === requestId) {
          setTorobPayEligibility({ enabled: false, reason: 'eligibility_failed' });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [grandTotal]);

  const totals = useMemo(() => {
    const estimate = pricingResult.estimate ?? computeLocalEstimate(lines);
    if (pricingResult.status === 'success') {
      return {
        subtotal: pricingResult.totals.subtotal,
        discountTotal: pricingResult.totals.discountTotal,
        shippingTotal: pricingResult.totals.shippingTotal,
        grandTotal: pricingResult.totals.grandTotal,
      };
    }
    return {
      subtotal: estimate.subtotal,
      discountTotal: estimate.discount,
      shippingTotal: 0,
      grandTotal: estimate.subtotal,
    };
  }, [pricingResult, lines]);

  /** Places the order and hands the customer to the gateway. Only ever runs signed in. */
  const startCheckout = (gateway: PaymentGateway) => {
    trackCommerceEvent('begin_checkout', {
      value: lines.reduce(
        (total, line) =>
          total +
          (line.priceModel === 'per_unit'
            ? line.unitPriceBase * (line.requestedQty ?? 0)
            : line.unitPriceBase * (line.qty ?? 0)),
        0,
      ),
      items: lines.map((line) => ({
        productId: line.productId,
        variantId: line.variantId,
        sku: line.sku,
        quantity: line.priceModel === 'per_unit' ? line.requestedQty : line.qty,
        price: line.unitPriceBase,
      })),
    });
    setCheckoutError(null);
    setStockIssues([]);
    setIsRedirectPending(false);
    if (redirectTimerRef.current !== null) {
      window.clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = null;
    }
    const snapshot = cloneState({
      ...state,
      lines,
      attribution: readCampaignAttribution(),
    });
    checkoutAttemptKeyRef.current ??=
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const checkoutAttemptKey = checkoutAttemptKeyRef.current;

    startCheckoutTransition(() => {
      preflightCheckoutInventoryAction(snapshot)
        .then((preflight) => {
          if (!preflight.ok) {
            setCheckoutError(preflight.error);
            setStockIssues(preflight.issues ?? []);
            return null;
          }
          return checkoutAndPayAction(snapshot, gateway, checkoutAttemptKey);
        })
        .then((result) => {
          if (!result) {
            return;
          }
          if (result.ok) {
            if (result.redirectDelayMs && result.redirectDelayMs > 0) {
              setIsRedirectPending(true);
              redirectTimerRef.current = window.setTimeout(() => {
                window.location.href = result.redirectTo;
              }, result.redirectDelayMs);
              return;
            }

            window.location.href = result.redirectTo;
          } else if (result.authRequired) {
            // Server-side backstop: the session expired between the gate below and
            // this call. Sign in again, then resume without a round-trip to /auth.
            openLogin(() => startCheckout(gateway));
          } else {
            checkoutAttemptKeyRef.current = null;
            setCheckoutError(result.error);
          }
        })
        .catch((error) => {
          console.error('checkoutAndPayAction failed', error);
          setCheckoutError('خطا در اتصال به درگاه پرداخت');
        });
    });
  };

  /**
   * Verify who is buying *before* any invoice or gateway session exists. Asking
   * for the SMS code after the payment request would leave the gateway holding an
   * open transaction while the customer waits for the code, so a logged-out
   * customer gets the login modal here and the gateway is only called once the
   * login completes.
   */
  const handleCheckout = (gateway: PaymentGateway) => {
    setCheckoutError(null);
    setStockIssues([]);

    if (!isAuthResolved) {
      pendingGatewayRef.current = gateway;
      setIsAuthGatePending(true);
      if (authStatus === 'idle') {
        void refreshAuth();
      }
      return;
    }

    if (isGuestMode) {
      openLogin(() => startCheckout(gateway));
      return;
    }

    startCheckout(gateway);
  };

  const selectGateway = (gateway: PaymentGateway) => {
    setSelectedGateway(gateway);
    setCheckoutError(null);
    setStockIssues([]);
  };

  // Resumes a click that landed while the session was still being fetched.
  useEffect(() => {
    if (!isAuthGatePending || !isAuthResolved) {
      return;
    }
    const gateway = pendingGatewayRef.current;
    pendingGatewayRef.current = null;
    setIsAuthGatePending(false);
    if (!gateway) {
      return;
    }
    if (isGuestMode) {
      openLogin(() => startCheckout(gateway));
      return;
    }
    startCheckout(gateway);
  }, [isAuthGatePending, isAuthResolved, isGuestMode]);

  const hasLines = lines.length > 0;
  const pricingReady = pricingResult.status === 'success';
  const shippingInfo = pricingReady ? pricingResult.shipping : null;

  const basePaymentOptions: Array<{
    value: PaymentGateway;
    title: string;
    subtitle: string;
    icon: ReactNode;
    accent: string;
    accentCh: string;
    disabled?: boolean;
  }> = [
    {
      value: 'zarinpal',
      title: 'کارت بانکی',
      subtitle: 'پرداخت امن از درگاه زرین‌پال',
      icon: (
        <Box
          component="img"
          src="/payment-logos/zarinpal.jpeg"
          alt="Zarinpal"
          sx={{
            width: 44,
            height: 44,
            objectFit: 'contain',
            display: 'block',
          }}
        />
      ),
      accent: 'var(--mui-palette-warning-main)',
      accentCh: 'var(--mui-palette-warning-mainChannel)',
    },
    {
      value: 'bajetpay',
      title: 'باجت‌پی',
      subtitle: 'پرداخت امن با باجت‌پی',
      icon: (
        <Box
          aria-label="باجت‌پی"
          sx={{
            width: 44,
            height: 44,
            borderRadius: 2,
            display: 'grid',
            placeItems: 'center',
            color: '#6d28d9',
            bgcolor: '#ede9fe',
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: -0.4,
          }}
        >
          باج
        </Box>
      ),
      accent: '#7c3aed',
      accentCh: '124 58 237',
    },
    {
      value: 'torob',
      title: 'ترب‌پی',
      subtitle: 'پرداخت با اعتبار ترب',
      icon: (
        <Box
          component="img"
          src="/payment-logos/torob.jpeg"
          alt="Torob"
          sx={{
            width: 44,
            height: 44,
            objectFit: 'contain',
            display: 'block',
          }}
        />
      ),
      accent: 'var(--mui-palette-error-main)',
      accentCh: 'var(--mui-palette-error-mainChannel)',
    },
    {
      value: 'digipay',
      title: 'دیجی‌پی',
      subtitle: 'پرداخت آنلاین با دیجی‌پی',
      icon: (
        <Box
          component="img"
          src="/payment-logos/dg.png"
          alt="Digipay"
          sx={{
            width: 44,
            height: 44,
            objectFit: 'contain',
            display: 'block',
          }}
        />
      ),
      accent: 'var(--mui-palette-primary-main)',
      accentCh: 'var(--mui-palette-primary-mainChannel)',
    },
    {
      value: 'azkivam',
      title: 'ازکی‌وام',
      subtitle: 'خرید اعتباری یا قسطی',
      icon: (
        <Box
          component="img"
          src="/payment-logos/azkivam-logo.webp"
          alt="Azkivam"
          sx={{
            width: 44,
            height: 44,
            objectFit: 'contain',
            display: 'block',
          }}
        />
      ),
      accent: 'var(--mui-palette-secondary-main)',
      accentCh: 'var(--mui-palette-secondary-mainChannel)',
    },
  ];
  const torobPayEnabled =
    availableGateways.includes('torob') && torobPayEligibility?.enabled === true && pricingReady;
  const paymentOptions = basePaymentOptions.filter(
    (option) =>
      availableGateways.includes(option.value) && (option.value !== 'torob' || torobPayEnabled),
  );

  // SnappPay installments apply to the online product amount (grandTotal), which is
  // paid online regardless of whether shipping is settled on delivery — so eligibility
  // depends only on the amount, not the shipping-payment choice.
  const snappPayEnabled =
    availableGateways.includes('snapppay') && snappPayEligibility?.enabled === true && pricingReady;
  if (snappPayEnabled) {
    // Per SnappPay's documented model the purchase is split into 4 interest-free
    // installments, so the per-installment amount is grandTotal / 4. The eligibility
    // response only carries a generic title/description (e.g. "۴ قسط بدون کارمزد یا
    // اعتبار بانکی") with no amount, so we always render the computed price-per-
    // installment line to show the customer the actual cost of each installment.
    const eligible = snappPayEligibility as { enabled: true; title?: string };
    const installmentAmount = formatToman(Math.round((grandTotal ?? 0) / 4));
    const snappTitle = eligible.title?.trim() || 'پرداخت قسطی و اعتباری با اسنپ‌پی';
    const snappSubtitle = `۴ قسط بدون کارمزد، ماهانه ${installmentAmount}`;
    paymentOptions.splice(1, 0, {
      value: 'snapppay',
      title: snappTitle,
      subtitle: snappSubtitle,
      icon: (
        <Box
          component="img"
          src="/payment-logos/snapppay.svg"
          alt="SnappPay"
          sx={{
            width: 44,
            height: 44,
            objectFit: 'contain',
            display: 'block',
          }}
        />
      ),
      accent: 'var(--mui-palette-success-main)',
      accentCh: 'var(--mui-palette-success-mainChannel)',
    });
  }

  useEffect(() => {
    if (!paymentOptions.some((option) => option.value === selectedGateway)) {
      setSelectedGateway(paymentOptions[0]?.value ?? 'zarinpal');
    }
  }, [paymentOptions, selectedGateway]);

  // Even when shipping is settled on delivery, the product amount is still paid
  // online, so a payment gateway is always required to place the order.
  const hasOnlineGateway = paymentOptions.length > 0;
  const checkoutDisabled =
    !hasLines ||
    !pricingReady ||
    !hasOnlineGateway ||
    isCheckoutPending ||
    isRedirectPending ||
    isAuthGatePending;
  const checkoutDisabledReason = !hasLines
    ? 'سبد خرید خالی است.'
    : !pricingReady
      ? pricingMessage || 'آدرس و ارسال را کامل کنید تا مبلغ نهایی نمایش داده شود.'
      : !hasOnlineGateway
        ? 'در حال حاضر هیچ درگاه پرداخت فعالی برای این سفارش در دسترس نیست.'
        : isRedirectPending
          ? 'در حال انتقال به درگاه پرداخت...'
          : isAuthGatePending
            ? 'در حال بررسی ورود شما...'
            : isCheckoutPending
              ? 'در حال آماده‌سازی پرداخت...'
              : null;

  const shippingDisplay = pricingReady
    ? shippingInfo
      ? shippingInfo.paymentMethod === 'on_delivery'
        ? 'پرداخت هنگام تحویل'
        : formatToman(shippingInfo.chargedPrice)
      : formatToman(totals.shippingTotal)
    : 'پس از انتخاب روش';

  const etaLabel =
    pricingReady && shippingInfo?.eta
      ? `تحویل تخمینی: ${shippingInfo.eta.rangeLabel} (${shippingInfo.eta.dateLabel})`
      : null;

  return {
    show,
    action,
    lines,
    state,
    openLogin,
    initialEstimate,
    pricingResult,
    setPricingResult,
    pricingMessage,
    setPricingMessage,
    isPricingPending,
    startPricingTransition,
    checkoutError,
    setCheckoutError,
    stockIssues,
    isCheckoutPending,
    startCheckoutTransition,
    isRedirectPending,
    setIsRedirectPending,
    isAuthGatePending,
    selectedGateway,
    selectGateway,
    redirectTimerRef,
    snappPayEligibility,
    setSnappPayEligibility,
    torobPayEligibility,
    setTorobPayEligibility,
    grandTotal,
    totals,
    handleCheckout,
    hasLines,
    pricingReady,
    checkoutDisabled,
    checkoutDisabledReason,
    shippingInfo,
    paymentOptions,
    snappPayEnabled,
    shippingDisplay,
    etaLabel,
    isGuestMode,
  };
}
