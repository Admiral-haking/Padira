'use client';
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth, useLogin } from '@/auth';
import { RESEND_SECONDS } from './auth-page-otp';
import { LOGIN_CODE_LENGTH, LOGIN_CODE_PATTERN } from '@/auth/login-code-constants';
import { useSmsOtpAutofill } from '@/auth/use-sms-otp-autofill';

export function useAuthPageClientController() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectParam = searchParams?.get('redirect');
  const redirectTarget = useMemo(() => {
    if (!redirectParam) return '/';
    const trimmed = redirectParam.trim();
    if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return '/';
    return trimmed;
  }, [redirectParam]);

  const { user, status } = useAuth();
  const {
    phone,
    code,
    step,
    error,
    notice,
    isSubmitting,
    setPhone,
    setCode,
    requestCode,
    verifyCode,
    reset,
  } = useLogin();

  const isCodeStep = step === 'code-sent' || step === 'verifying';
  const [resendIn, setResendIn] = useState(0);
  // Remember the last auto-submitted code so a wrong code isn't resubmitted in a
  // loop (which previously froze the page after a failed verification).
  const lastTriedRef = useRef<string>('');
  const phoneInputRef = useRef<HTMLInputElement | null>(null);

  useSmsOtpAutofill({
    enabled: step === 'code-sent' && !isSubmitting,
    onCode: setCode,
  });

  useEffect(() => {
    if (isCodeStep || status === 'authenticated') return;
    const timer = window.setTimeout(() => {
      phoneInputRef.current?.focus({ preventScroll: true });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [isCodeStep, status]);

  useEffect(() => {
    if (status === 'authenticated' && user) {
      reset();
      router.replace(redirectTarget);
    }
  }, [status, user, router, reset, redirectTarget]);

  // Start/refresh the resend cooldown whenever a code is freshly sent.
  useEffect(() => {
    if (step === 'code-sent') setResendIn((s) => (s > 0 ? s : RESEND_SECONDS));
  }, [step]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setInterval(() => setResendIn((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [resendIn]);

  // Auto-submit once when the full code is entered. Reset the guard whenever the
  // code drops below the required length so a corrected code submits again.
  useEffect(() => {
    if (code.length < LOGIN_CODE_LENGTH) {
      lastTriedRef.current = '';
      return;
    }
    if (
      LOGIN_CODE_PATTERN.test(code) &&
      step === 'code-sent' &&
      !isSubmitting &&
      code !== lastTriedRef.current
    ) {
      lastTriedRef.current = code;
      void verifyCode(code);
    }
  }, [code, step, isSubmitting, verifyCode]);

  const handlePhoneSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void requestCode(phone);
  };

  const handleCodeSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void verifyCode(code);
  };

  const handleResend = useCallback(() => {
    if (resendIn > 0 || isSubmitting) return;
    setResendIn(RESEND_SECONDS);
    void requestCode(phone);
  }, [resendIn, isSubmitting, requestCode, phone]);

  const editPhone = useCallback(() => {
    setCode('');
    reset();
  }, [setCode, reset]);

  const isVerifying = step === 'verifying' && isSubmitting;
  const hasCodeError = !!error && isCodeStep;

  return {
    router,
    searchParams,
    redirectParam,
    redirectTarget,
    user,
    status,
    phone,
    code,
    step,
    error,
    notice,
    isSubmitting,
    setPhone,
    setCode,
    requestCode,
    verifyCode,
    reset,
    isCodeStep,
    resendIn,
    setResendIn,
    lastTriedRef,
    phoneInputRef,
    handlePhoneSubmit,
    handleCodeSubmit,
    handleResend,
    editPhone,
    isVerifying,
    hasCodeError,
  };
}
