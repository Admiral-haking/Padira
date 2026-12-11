'use client';
import { LockKeyhole, MessageSquareText, Smartphone } from 'lucide-react';
import { OtpInput } from './auth-page-otp';
import { LOGIN_CODE_LENGTH, LOGIN_CODE_PATTERN } from '@/auth/login-code-constants';
import { Alert } from '@/components/ui/alert';
import { Button as ShadcnButton } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import type { useAuthPageClientController } from './AuthPageClient.auth-page-client-controller';

type Model = ReturnType<typeof useAuthPageClientController>;

export function renderAuthPageClient(model: Model) {
  const {
    phone,
    code,
    step,
    error,
    notice,
    isSubmitting,
    setPhone,
    setCode,
    isCodeStep,
    resendIn,
    phoneInputRef,
    handlePhoneSubmit,
    handleCodeSubmit,
    handleResend,
    editPhone,
    isVerifying,
    hasCodeError,
  } = model;
  return (
    <main className="relative flex min-h-dvh w-full items-center justify-center overflow-x-hidden bg-background px-4 py-8 sm:px-6 sm:py-12">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-secondary" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-[12%] top-[12%] size-64 rounded-full bg-secondary/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[10%] right-[8%] size-72 rounded-full bg-primary/5 blur-3xl"
      />

      <div className="relative z-10 w-full max-w-[420px]">
        <Card className="w-full min-w-0 rounded-3xl border-border bg-card p-6 shadow-xl sm:p-8">
          <div className="space-y-6 sm:space-y-7">
            <header className="flex flex-col items-center gap-3 text-center">
              <div className="grid size-14 place-items-center rounded-2xl border border-secondary/20 bg-secondary/10 text-secondary">
                {isCodeStep ? (
                  <MessageSquareText aria-hidden="true" className="size-6" />
                ) : (
                  <LockKeyhole aria-hidden="true" className="size-6" />
                )}
              </div>
              <h1 className="text-2xl font-black tracking-tight sm:text-[1.7rem]">
                {isCodeStep ? 'تایید شماره موبایل' : 'ورود یا ثبت‌نام'}
              </h1>
              <p className="text-sm leading-7 text-muted-foreground">
                {isCodeStep ? (
                  <>
                    کد {LOGIN_CODE_LENGTH} رقمی ارسال‌شده به{' '}
                    <span dir="ltr" className="font-mono font-bold text-foreground">
                      {phone}
                    </span>{' '}
                    را وارد کنید.
                  </>
                ) : (
                  'برای ادامه، شماره موبایل خود را وارد کنید تا یک کد تایید برایتان ارسال شود.'
                )}
              </p>
            </header>

            {error ? (
              <Alert className="border-destructive/30 bg-destructive/10 text-right text-destructive">
                {error}
              </Alert>
            ) : null}
            {notice ? (
              <Alert className="border-primary/20 bg-primary/5 text-right text-foreground">
                {notice}
              </Alert>
            ) : null}

            {!isCodeStep ? (
              <form onSubmit={handlePhoneSubmit} className="space-y-5 text-right">
                <div className="space-y-2">
                  <Label htmlFor="auth-phone" className="flex items-center gap-1.5">
                    <Smartphone aria-hidden="true" className="size-4" />
                    شماره موبایل
                  </Label>
                  <Input
                    id="auth-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => {
                      // Persian/Arabic digits → Latin; keep an optional leading
                      // "+" then digits only. Clean and LTR so it never reverses.
                      const latin = e.target.value
                        .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
                        .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
                      const plus = latin.trimStart().startsWith('+') ? '+' : '';
                      setPhone(plus + latin.replace(/\D/g, ''));
                    }}
                    ref={phoneInputRef}
                    autoFocus
                    disabled={isSubmitting && step === 'requesting'}
                    placeholder="مثال: 09031234567"
                    inputMode="numeric"
                    dir="ltr"
                    autoComplete="tel"
                    required
                    className="h-12 rounded-xl bg-background text-left tracking-wider"
                    style={{ unicodeBidi: 'plaintext' }}
                  />
                  <p className="text-xs leading-6 text-muted-foreground">
                    می‌توانید شماره را با 0 یا +98 وارد کنید.
                  </p>
                </div>
                <ShadcnButton
                  type="submit"
                  size="lg"
                  disabled={isSubmitting || !phone.trim()}
                  className="h-12 w-full rounded-xl bg-accent font-extrabold text-accent-foreground hover:bg-accent/90"
                >
                  {step === 'requesting' ? 'در حال ارسال...' : 'ارسال کد تایید'}
                </ShadcnButton>
              </form>
            ) : (
              <form onSubmit={handleCodeSubmit} className="space-y-5">
                <OtpInput
                  value={code}
                  onChange={setCode}
                  disabled={isSubmitting}
                  hasError={hasCodeError}
                  isVerifying={isVerifying}
                />

                <ShadcnButton
                  type="submit"
                  size="lg"
                  disabled={isSubmitting || !LOGIN_CODE_PATTERN.test(code.trim())}
                  className="h-12 w-full rounded-xl bg-accent font-extrabold text-accent-foreground hover:bg-accent/90"
                >
                  {step === 'verifying' ? 'در حال ورود...' : 'تایید و ورود'}
                </ShadcnButton>

                <div className="flex items-center justify-between gap-3">
                  <ShadcnButton
                    type="button"
                    variant="link"
                    size="sm"
                    onClick={editPhone}
                    disabled={isSubmitting}
                    className="h-auto p-0 text-xs text-muted-foreground"
                  >
                    ویرایش شماره
                  </ShadcnButton>
                  {resendIn > 0 ? (
                    <p className="text-xs text-muted-foreground">
                      ارسال مجدد تا {resendIn.toLocaleString('fa-IR')} ثانیه دیگر
                    </p>
                  ) : (
                    <ShadcnButton
                      type="button"
                      variant="link"
                      size="sm"
                      onClick={handleResend}
                      disabled={isSubmitting}
                      className="h-auto p-0 text-xs"
                    >
                      ارسال مجدد کد
                    </ShadcnButton>
                  )}
                </div>
              </form>
            )}
          </div>
        </Card>

        <p className="mt-6 text-center text-xs leading-6 text-muted-foreground">
          با ورود، قوانین و حریم خصوصی را می‌پذیرید.
        </p>
      </div>
    </main>
  );
}
