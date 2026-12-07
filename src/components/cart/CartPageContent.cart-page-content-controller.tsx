'use client';
import React from 'react';
import axios from 'axios';
import { useCart, type CartLine } from '@/hooks/cart/useCart';
import { loadSavedAddressAction } from '@/app/(public)/cart/actions';
import { usePaymentCleanup } from '@/hooks/cart/usePaymentCleanup';
import { useCartAvailability } from '@/hooks/cart/useCartAvailability';
import type { UpsellProduct, VariantConstraint } from './cart-page-types';
import { isPositiveNumber } from './cart-page-helpers';
import { summarizeAddress, summarizeShipping } from './cart-checkout.utils';
import { useCartCheckoutSteps } from './use-cart-checkout-steps';
import { loadCartSuggestions, logCartRecommendationEvents } from './cart-suggestions.api';
import { loadProductVariantConstraints } from './cart-constraints.api';

export function useCartPageContentController() {
  usePaymentCleanup();
  const {
    state,
    lines,
    savedLines,
    clear,
    addFixedLine,
    addPerUnitLine,
    syncLineConstraints,
    setAddress,
  } = useCart();
  const [upsellProducts, setUpsellProducts] = React.useState<UpsellProduct[]>([]);
  const [isUpsellLoading, setIsUpsellLoading] = React.useState(false);
  const carouselRef = React.useRef<HTMLDivElement | null>(null);
  const [carouselControls, setCarouselControls] = React.useState({
    canScrollPrev: false,
    canScrollNext: false,
  });
  const recentlyAddedTimer = React.useRef<number | null>(null);
  const [recentlyAddedId, setRecentlyAddedId] = React.useState<string | null>(null);
  const variantConstraintsCache = React.useRef<Map<string, VariantConstraint | null>>(new Map());
  const productConstraintsInFlight = React.useRef<Set<string>>(new Set());
  const loggedImpressionIds = React.useRef<Set<string>>(new Set());
  const currentAddressRef = React.useRef(state.address);

  const cartVariantIds = React.useMemo(
    () => lines.map((line: CartLine) => line.variantId),
    [lines],
  );
  const { availability } = useCartAvailability(cartVariantIds);

  React.useEffect(() => {
    currentAddressRef.current = state.address;
  }, [state.address]);

  // Returning logged-in customers get their last order's address prefilled so
  // the address step is a confirmation, not data entry. Never overwrites an
  // address that exists (persisted locally or typed while the action resolved).
  React.useEffect(() => {
    if (currentAddressRef.current) return;
    let active = true;
    loadSavedAddressAction()
      .then((saved) => {
        if (active && saved && !currentAddressRef.current) {
          setAddress(saved);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
    // Intentionally mount-only: a prefill retry on every address edit would fight the user.
  }, []);

  // Stable key of distinct product ids in the cart so suggestions only refetch
  // when the composition of the cart changes, not on every quantity tick.
  const cartProductIdsKey = React.useMemo(
    () =>
      Array.from(new Set(lines.map((line) => line.productId).filter(Boolean)))
        .sort()
        .join(','),
    [lines],
  );

  const logRecommendationEvents = React.useCallback(
    (
      events: Array<{
        event: 'impression' | 'click' | 'add';
        algo: 'copurchase' | 'category' | 'curated' | 'explicit_bundle';
        productId: string;
      }>,
    ) => {
      if (!events.length) return;
      void logCartRecommendationEvents(events, cartProductIdsKey).catch(() => undefined);
    },
    [cartProductIdsKey],
  );

  const updateCarouselControls = React.useCallback(() => {
    const container = carouselRef.current;
    if (!container) {
      setCarouselControls({ canScrollPrev: false, canScrollNext: false });
      return;
    }
    const { scrollLeft, scrollWidth, clientWidth } = container;
    const maxScrollLeft = Math.max(0, scrollWidth - clientWidth);
    const epsilon = 4;
    setCarouselControls({
      canScrollPrev: scrollLeft > epsilon,
      canScrollNext: scrollLeft < maxScrollLeft - epsilon,
    });
  }, []);

  React.useEffect(() => {
    let active = true;
    setIsUpsellLoading(true);
    loadCartSuggestions(cartProductIdsKey)
      .then((items) => {
        if (!active) return;
        setUpsellProducts(items);
        const freshImpressions = items.filter((item) => !loggedImpressionIds.current.has(item.id));
        freshImpressions.forEach((item) => loggedImpressionIds.current.add(item.id));
        logRecommendationEvents(
          freshImpressions.map((item) => ({
            event: 'impression' as const,
            algo: item.algo ?? 'curated',
            productId: item.id,
          })),
        );
        requestAnimationFrame(() => updateCarouselControls());
      })
      .catch((error) => {
        if (active) {
          console.error('Failed to load cart suggestions', error);
          setUpsellProducts([]);
        }
      })
      .finally(() => {
        if (active) {
          setIsUpsellLoading(false);
          updateCarouselControls();
        }
      });

    return () => {
      active = false;
    };
  }, [updateCarouselControls, cartProductIdsKey, logRecommendationEvents]);

  React.useEffect(() => {
    const container = carouselRef.current;
    if (!container) {
      return;
    }
    const handleScroll = () => updateCarouselControls();
    container.addEventListener('scroll', handleScroll, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => updateCarouselControls());
      resizeObserver.observe(container);
    }

    updateCarouselControls();

    return () => {
      container.removeEventListener('scroll', handleScroll);
      resizeObserver?.disconnect();
    };
  }, [updateCarouselControls, upsellProducts.length]);

  React.useEffect(
    () => () => {
      if (recentlyAddedTimer.current) {
        window.clearTimeout(recentlyAddedTimer.current);
      }
    },
    [],
  );

  React.useEffect(() => {
    if (!lines.length) {
      return;
    }

    const linesByProduct = new Map<string, CartLine[]>();

    lines.forEach((line) => {
      if (
        isPositiveNumber(line.minimumOrderQuantity) ||
        isPositiveNumber(line.maximumOrderQuantity)
      ) {
        return;
      }

      if (variantConstraintsCache.current.has(line.variantId)) {
        const cached = variantConstraintsCache.current.get(line.variantId);
        if (
          cached &&
          (isPositiveNumber(cached.minimumOrderQuantity) ||
            isPositiveNumber(cached.maximumOrderQuantity))
        ) {
          syncLineConstraints(line.variantId, {
            minimumOrderQuantity: cached.minimumOrderQuantity,
            maximumOrderQuantity: cached.maximumOrderQuantity,
          });
        }
        return;
      }

      if (!line.productId) {
        variantConstraintsCache.current.set(line.variantId, null);
        return;
      }

      if (!linesByProduct.has(line.productId)) {
        linesByProduct.set(line.productId, []);
      }
      linesByProduct.get(line.productId)!.push(line);
    });

    if (!linesByProduct.size) {
      return;
    }

    const productIds = Array.from(linesByProduct.keys()).filter(
      (productId) => !productConstraintsInFlight.current.has(productId),
    );
    if (!productIds.length) {
      return;
    }

    let cancelled = false;
    productIds.forEach((productId) => productConstraintsInFlight.current.add(productId));

    const fetchConstraints = async (productId: string) => {
      try {
        if (cancelled) {
          return;
        }
        const constraints = await loadProductVariantConstraints(productId);
        if (cancelled) return;
        constraints.forEach((constraint, key) =>
          variantConstraintsCache.current.set(key, constraint),
        );

        const linesForProduct = linesByProduct.get(productId) ?? [];
        linesForProduct.forEach((line) => {
          const constraint = variantConstraintsCache.current.get(line.variantId);
          if (!constraint) {
            variantConstraintsCache.current.set(line.variantId, null);
            return;
          }
          if (
            isPositiveNumber(constraint.minimumOrderQuantity) ||
            isPositiveNumber(constraint.maximumOrderQuantity)
          ) {
            syncLineConstraints(line.variantId, constraint);
          }
        });
      } catch (error) {
        console.error(`Failed to sync order limits for product ${productId}`, error);
      } finally {
        productConstraintsInFlight.current.delete(productId);
      }
    };

    productIds.forEach((productId) => {
      void fetchConstraints(productId);
    });

    return () => {
      cancelled = true;
    };
  }, [lines, syncLineConstraints]);

  const handleUpsellClick = React.useCallback(
    (product: UpsellProduct) => {
      if (!product.inStock) {
        return;
      }
      if (product.line.priceModel === 'per_unit') {
        addPerUnitLine(product.line, 1, product.line.unitOfMeasure);
      } else {
        addFixedLine(product.line, 1);
      }
      logRecommendationEvents([
        { event: 'add', algo: product.algo ?? 'curated', productId: product.id },
      ]);
      setRecentlyAddedId(product.line.variantId);
      if (recentlyAddedTimer.current) {
        window.clearTimeout(recentlyAddedTimer.current);
      }
      recentlyAddedTimer.current = window.setTimeout(() => setRecentlyAddedId(null), 1500);
    },
    [addFixedLine, addPerUnitLine, logRecommendationEvents],
  );

  const scrollCarousel = React.useCallback((direction: number) => {
    const container = carouselRef.current;
    if (!container) return;
    const distance = container.clientWidth ? container.clientWidth * 0.9 : 240;
    container.scrollBy({ left: distance * direction, behavior: 'smooth' });
  }, []);

  const checkoutSteps = useCartCheckoutSteps({
    lineCount: lines.length,
    address: state.address,
    transportId: state.transportId,
  });
  const {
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
    renderStepper,
  } = checkoutSteps;
  const addressSummary = summarizeAddress(state.address);
  const shippingSummary = summarizeShipping(hasTransportSelection, state.shippingPaymentMethod);

  return {
    lines,
    state,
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
  };
}
