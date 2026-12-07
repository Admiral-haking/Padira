'use client';
import {
  Alert,
  Box,
  Button,
  InputAdornment,
  Link,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import SmsOutlinedIcon from '@mui/icons-material/SmsOutlined';
import PhoneIphoneRoundedIcon from '@mui/icons-material/PhoneIphoneRounded';
import { OtpInput } from './auth-page-otp';
import { LOGIN_CODE_LENGTH, LOGIN_CODE_PATTERN } from '@/auth/login-code-constants';

import type { useAuthPageClientController } from './AuthPageClient.auth-page-client-controller';

type Model = ReturnType<typeof useAuthPageClientController>;

export function renderAuthPageClient(model: Model) {
  const {
    phone,
    code,
    step,
    error,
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
        <Paper
          elevation={0}
          sx={{
            width: '100%',
            minWidth: 0,
            boxSizing: 'border-box',
            borderRadius: { xs: 3, sm: 4 },
            p: { xs: 2.5, sm: 4 },
            border: '1px solid',
            borderColor: 'rgba(var(--mui-palette-secondary-mainChannel) / 0.22)',
            boxShadow: '0 24px 70px rgba(16, 16, 16, 0.12)',
            background:
              'linear-gradient(145deg, rgba(var(--mui-palette-background-paperChannel) / 0.98), rgba(var(--mui-palette-background-paperChannel) / 0.9))',
            backdropFilter: 'blur(14px)',
          }}
        >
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
              <Alert severity="error" sx={{ textAlign: 'right', borderRadius: 2 }}>
                {error}
              </Alert>
            ) : null}

            {/* Phone step */}
            {!isCodeStep ? (
              <Box component="form" onSubmit={handlePhoneSubmit} textAlign="right">
                <Stack spacing={2}>
                  <TextField
                    label="شماره موبایل"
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
                    fullWidth
                    autoFocus
                    inputRef={phoneInputRef}
                    disabled={isSubmitting && step === 'requesting'}
                    placeholder="مثال: 09031234567"
                    helperText="می‌توانید شماره را با 0 یا +98 وارد کنید."
                    FormHelperTextProps={{ sx: { textAlign: 'right' } }}
                    inputProps={{
                      inputMode: 'numeric',
                      dir: 'ltr',
                      // Inline style only — `sx` direction/textAlign get flipped
                      // by stylis-plugin-rtl, which reversed the number.
                      style: {
                        direction: 'ltr',
                        textAlign: 'left',
                        letterSpacing: 1,
                        unicodeBidi: 'plaintext',
                      },
                    }}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <PhoneIphoneRoundedIcon fontSize="small" color="action" />
                        </InputAdornment>
                      ),
                    }}
                    required
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        borderRadius: 2.25,
                        backgroundColor: 'rgba(var(--mui-palette-background-defaultChannel) / 0.5)',
                        '& fieldset': {
                          borderColor: 'rgba(var(--mui-palette-dividerChannel) / 0.9)',
                        },
                        '&:hover fieldset': { borderColor: 'var(--mui-palette-secondary-main)' },
                        '&.Mui-focused fieldset': { borderWidth: 2 },
                      },
                    }}
                  />
                  <Button
                    type="submit"
                    variant="contained"
                    color="secondary"
                    size="large"
                    disabled={isSubmitting || !phone.trim()}
                    sx={{ borderRadius: 2.25, py: 1.35, fontWeight: 800, minHeight: 50 }}
                  >
                    {step === 'requesting' ? 'در حال ارسال...' : 'ارسال کد تایید'}
                  </Button>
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

                  <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    disabled={isSubmitting || !LOGIN_CODE_PATTERN.test(code.trim())}
                    color="secondary"
                    fullWidth
                    sx={{ borderRadius: 2, py: 1.25, fontWeight: 700 }}
                  >
                    {step === 'verifying' ? 'در حال ورود...' : 'تایید و ورود'}
                  </Button>

                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Link
                      component="button"
                      type="button"
                      variant="caption"
                      onClick={editPhone}
                      underline="hover"
                      disabled={isSubmitting}
                    >
                      ویرایش شماره
                    </Link>
                    {resendIn > 0 ? (
                      <Typography variant="caption" color="text.secondary">
                        ارسال مجدد تا {resendIn.toLocaleString('fa-IR')} ثانیه دیگر
                      </Typography>
                    ) : (
                      <Link
                        component="button"
                        type="button"
                        variant="caption"
                        onClick={handleResend}
                        underline="hover"
                        disabled={isSubmitting}
                      >
                        ارسال مجدد کد
                      </Link>
                    )}
                  </Stack>
                </Stack>
              </Box>
            )}
          </Stack>
        </Paper>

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
