'use client';

import React from 'react';
import { CHECKOUT_STEP_STORAGE_KEY } from './checkout-session';
import { hasCompleteAddress } from './cart-checkout.utils';
import { CheckoutStepper } from './CheckoutStepper';

export function useCartCheckoutSteps(input: {
  lineCount: number;
  address: unknown;
  transportId?: string | null;
}) {
  const { lineCount, address, transportId } = input;
  const steps = ['سبد', 'ارسال', 'پرداخت'];
  const [activeStep, setActiveStep] = React.useState(0);
  const [stepMessage, setStepMessage] = React.useState<string | null>(null);
  const restoredRef = React.useRef(false);
  const persistedRef = React.useRef(false);
  const mountedRef = React.useRef(false);
  const skipScrollRef = React.useRef(false);
  const hasAddressSnapshot = hasCompleteAddress(
    address as Parameters<typeof hasCompleteAddress>[0],
  );
  const hasTransportSelection = Boolean(transportId?.trim());

  React.useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    const storedStep = Number(window.sessionStorage.getItem(CHECKOUT_STEP_STORAGE_KEY));
    const restorableStep =
      storedStep === 2 && lineCount && hasAddressSnapshot && hasTransportSelection
        ? 2
        : storedStep >= 1 && lineCount
          ? 1
          : 0;
    if (restorableStep !== 0) skipScrollRef.current = true;
    setActiveStep(restorableStep);
  }, [hasAddressSnapshot, hasTransportSelection, lineCount]);

  React.useEffect(() => {
    if (!restoredRef.current) return;
    if (!persistedRef.current) {
      persistedRef.current = true;
      return;
    }
    if (!lineCount) {
      window.sessionStorage.removeItem(CHECKOUT_STEP_STORAGE_KEY);
      if (activeStep !== 0) setActiveStep(0);
      return;
    }
    window.sessionStorage.setItem(CHECKOUT_STEP_STORAGE_KEY, String(activeStep));
  }, [activeStep, lineCount]);

  const handleNext = React.useCallback(() => {
    if (!lineCount) {
      setStepMessage('برای ادامه، حداقل یک کالا در سبد لازم است.');
      return;
    }
    if (activeStep === 1 && !hasAddressSnapshot) {
      setStepMessage('اطلاعات آدرس را کامل کنید.');
      return;
    }
    if (activeStep === 1 && !hasTransportSelection) {
      setStepMessage('روش ارسال را انتخاب کنید.');
      return;
    }
    setStepMessage(null);
    setActiveStep((step) => Math.min(step + 1, steps.length - 1));
  }, [activeStep, hasAddressSnapshot, hasTransportSelection, lineCount]);

  const handleBack = React.useCallback(() => {
    setStepMessage(null);
    setActiveStep((step) => Math.max(step - 1, 0));
  }, []);

  React.useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    if (skipScrollRef.current) {
      skipScrollRef.current = false;
      return;
    }
    const frameId = window.requestAnimationFrame(() => {
      const heading = document.getElementById('checkout-step-title');
      if (!heading) return;
      heading.focus({ preventScroll: true });
      const bounds = heading.getBoundingClientRect();
      if (bounds.top < 0 || bounds.bottom > window.innerHeight) {
        heading.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [activeStep]);

  React.useEffect(() => {
    if (lineCount) {
      setStepMessage((value) =>
        value === 'برای ادامه، حداقل یک کالا در سبد لازم است.' ? null : value,
      );
    }
  }, [lineCount]);

  const renderStepper = (
    <CheckoutStepper
      activeStep={activeStep}
      stepCount={steps.length}
      onBack={handleBack}
      onNext={handleNext}
    />
  );

  return {
    steps,
    activeStep,
    setActiveStep,
    handleNext,
    handleBack,
    stepMessage,
    showCart: activeStep === 0,
    showAddress: activeStep === 1,
    showPayment: activeStep === 2,
    hasAddressSnapshot,
    hasTransportSelection,
    renderStepper,
  };
}
