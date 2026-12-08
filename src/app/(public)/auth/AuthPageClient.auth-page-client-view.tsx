'use client';
import { Box, Stack, Typography } from '@mui/material';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import SmsOutlinedIcon from '@mui/icons-material/SmsOutlined';
import PhoneIphoneRoundedIcon from '@mui/icons-material/PhoneIphoneRounded';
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
    <Box
      sx={{
        position: 'relative',
        minHeight: '100dvh',
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        px: { xs: 1.5, sm: 2 },
        py: { xs: 2.5, sm: 4, md: 6 },
        overflowX: 'hidden',
        scrollbarGutter: 'stable both-edges',
        background:
          'radial-gradient(circle at 12% 12%, rgba(var(--mui-palette-secondary-mainChannel) / 0.12), transparent 28%), radial-gradient(circle at 88% 86%, rgba(var(--mui-palette-primary-mainChannel) / 0.06), transparent 32%), var(--mui-palette-background-default)',
        fontFamily: 'var(--font-default), Tahoma, sans-serif',
        '&::before': {
          content: '""',
          position: 'absolute',
          insetInline: 0,
          top: 0,
          height: 4,
          background: 'var(--mui-palette-secondary-main)',
        },
      }}
    >
      <Box sx={{ width: 'min(100%, 420px)' }}>
        <Card className="w-full min-w-0 rounded-3xl border-border bg-card p-6 shadow-xl sm:p-8">
          <Stack spacing={{ xs: 2.5, sm: 3 }}>
            {/* Header */}
            <Stack spacing={1.5} alignItems="center" textAlign="center">
              <Box
                sx={{
                  width: 56,
                  height: 56,
                  borderRadius: 2.5,
                  display: 'grid',
                  placeItems: 'center',
                  color: 'secondary.main',
                  bgcolor: 'rgba(var(--mui-palette-secondary-mainChannel) / 0.12)',
                  border: '1px solid rgba(var(--mui-palette-secondary-mainChannel) / 0.22)',
                }}
              >
                {isCodeStep ? <SmsOutlinedIcon /> : <LockOutlinedIcon />}
              </Box>
              <Typography
                variant="h5"
                component="h1"
                fontWeight={900}
                sx={{ fontSize: { xs: '1.45rem', sm: '1.7rem' }, letterSpacing: '-0.02em' }}
              >
                {isCodeStep ? 'تایید شماره موبایل' : 'ورود یا ثبت‌نام'}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {isCodeStep ? (
                  <>
                    کد {LOGIN_CODE_LENGTH} رقمی ارسال‌شده به{' '}
                    <Box
                      component="span"
                      dir="ltr"
                      sx={{ fontWeight: 700, fontFamily: 'monospace' }}
                    >
                      {phone}
                    </Box>{' '}
                    را وارد کنید.
                  </>
                ) : (
                  'برای ادامه، شماره موبایل خود را وارد کنید تا یک کد تایید برایتان ارسال شود.'
                )}
              </Typography>
            </Stack>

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

            {/* Phone step */}
            {!isCodeStep ? (
              <Box component="form" onSubmit={handlePhoneSubmit} textAlign="right">
                <Stack spacing={2}>
                  <div className="space-y-2 text-right">
                    <Label htmlFor="auth-phone" className="flex items-center gap-1.5">
                      <PhoneIphoneRoundedIcon fontSize="small" aria-hidden />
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
                </Stack>
              </Box>
            ) : (
              /* Code step */
              <Box component="form" onSubmit={handleCodeSubmit}>
                <Stack spacing={2.5}>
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

                  <Stack direction="row" justifyContent="space-between" alignItems="center">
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
                      <Typography variant="caption" color="text.secondary">
                        ارسال مجدد تا {resendIn.toLocaleString('fa-IR')} ثانیه دیگر
                      </Typography>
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
                  </Stack>
                </Stack>
              </Box>
            )}
          </Stack>
        </Card>

        <Typography
          variant="caption"
          color="text.secondary"
          display="block"
          textAlign="center"
          mt={3}
        >
          با ورود، قوانین و حریم خصوصی را می‌پذیرید.
        </Typography>
      </Box>
    </Box>
  );
}
