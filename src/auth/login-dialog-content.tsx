'use client';

import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogContent,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
  type RefObject,
} from 'react';

import { useAuth, useLogin } from '@/auth';
import { LOGIN_CODE_LENGTH, LOGIN_CODE_PATTERN } from './login-code-constants';
import { useSmsOtpAutofill } from './use-sms-otp-autofill';

type LoginDialogContentProps = {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
};

type LoginController = ReturnType<typeof useLogin>;

function toLatin(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
}

function OtpBoxes({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: LOGIN_CODE_LENGTH }, (_, index) => value[index] ?? '');
  const clean = (raw: string) => toLatin(raw).replace(/\D/g, '');
  const focus = (index: number) =>
    refs.current[Math.max(0, Math.min(LOGIN_CODE_LENGTH - 1, index))]?.focus();

  useEffect(() => {
    const id = window.setTimeout(
      () => focus(Math.min(value.replace(/\D/g, '').length, LOGIN_CODE_LENGTH - 1)),
      60,
    );
    return () => window.clearTimeout(id);
  }, []);

  const change = (index: number, raw: string) => {
    const nextDigits = clean(raw);
    if (!nextDigits) return;
    if (nextDigits.length > 1) {
      const next = (value.slice(0, index) + nextDigits).slice(0, LOGIN_CODE_LENGTH);
      onChange(next);
      focus(next.length);
      return;
    }
    const next = (value.slice(0, index) + nextDigits + value.slice(index + 1)).slice(
      0,
      LOGIN_CODE_LENGTH,
    );
    onChange(next);
    if (index < LOGIN_CODE_LENGTH - 1) focus(index + 1);
  };

  const key = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace') {
      event.preventDefault();
      if (value[index]) onChange(value.slice(0, index) + value.slice(index + 1));
      else if (index > 0) {
        onChange(value.slice(0, index - 1) + value.slice(index));
        focus(index - 1);
      }
    } else if (event.key === 'ArrowLeft') focus(index - 1);
    else if (event.key === 'ArrowRight') focus(index + 1);
  };

  const paste = (event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    const pasted = clean(event.clipboardData.getData('text')).slice(0, LOGIN_CODE_LENGTH);
    onChange(pasted);
    focus(pasted.length);
  };

  return (
    <Box
      dir="ltr"
      sx={{
        display: 'flex',
        gap: 0.75,
        justifyContent: 'center',
        width: '100%',
      }}
    >
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(element) => {
            refs.current[index] = element;
          }}
          value={digit}
          onChange={(event) => change(index, event.target.value)}
          onKeyDown={(event) => key(index, event)}
          onPaste={paste}
          disabled={disabled}
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          name={index === 0 ? 'one-time-code' : undefined}
          maxLength={1}
          aria-label={`رقم ${index + 1}`}
          onFocus={(event) => {
            event.currentTarget.style.borderColor = 'var(--mui-palette-secondary-main)';
            event.currentTarget.style.boxShadow =
              '0 0 0 3px rgba(var(--mui-palette-secondary-mainChannel) / .18)';
          }}
          onBlur={(event) => {
            event.currentTarget.style.borderColor = 'var(--mui-palette-divider)';
            event.currentTarget.style.boxShadow = 'none';
          }}
          style={{
            width: 'clamp(42px, 12vw, 52px)',
            height: 'clamp(48px, 12vw, 56px)',
            textAlign: 'center',
            fontSize: 'clamp(1.25rem, 5vw, 1.65rem)',
            fontWeight: 850,
            fontFamily: 'monospace',
            border: '1px solid #d9dde3',
            borderRadius: 8,
            direction: 'ltr',
            boxSizing: 'border-box',
            background: 'var(--mui-palette-background-default)',
            outline: 'none',
            boxShadow: 'none',
            transition: 'border-color .16s ease, box-shadow .16s ease, background-color .16s ease',
          }}
        />
      ))}
    </Box>
  );
}

function LoginDialogHeader({ isCodeStep, phone }: { isCodeStep: boolean; phone: string }) {
  return (
    <Stack spacing={0.5} alignItems="center" textAlign="center">
      <Typography sx={{ fontSize: { xs: 19, sm: 21 }, fontWeight: 800, letterSpacing: 0 }}>
        {isCodeStep ? 'کد تأیید' : 'ورود / ثبت‌نام'}
      </Typography>
      <Typography sx={{ maxWidth: 330, fontSize: 12.5, color: '#53565a', lineHeight: 1.7 }}>
        {isCodeStep ? (
          <>
            کد {LOGIN_CODE_LENGTH} رقمی ارسال‌شده به{' '}
            <Box component="span" dir="ltr" sx={{ fontWeight: 700, unicodeBidi: 'isolate' }}>
              {phone}
            </Box>{' '}
            را وارد کنید.
          </>
        ) : (
          'برای ادامه، شماره موبایل خود را وارد کنید.'
        )}
      </Typography>
    </Stack>
  );
}

function PhoneStep({
  login,
  phoneInputRef,
}: {
  login: LoginController;
  phoneInputRef: RefObject<HTMLInputElement | null>;
}) {
  return (
    <Box
      component="form"
      onSubmit={(event) => {
        event.preventDefault();
        void login.requestCode(login.phone);
      }}
    >
      <Stack spacing={1.25}>
        <TextField
          label="شماره موبایل"
          type="tel"
          value={login.phone}
          onChange={(event) => {
            const latin = toLatin(event.target.value);
            const plus = latin.trimStart().startsWith('+') ? '+' : '';
            login.setPhone(plus + latin.replace(/\D/g, ''));
          }}
          fullWidth
          inputRef={phoneInputRef}
          required
          placeholder="مثال: 09031234567"
          disabled={login.isSubmitting}
          autoComplete="tel"
          inputProps={{ inputMode: 'numeric', dir: 'ltr' }}
          sx={{
            '& .MuiOutlinedInput-root': {
              height: 48,
              borderRadius: 2,
              bgcolor: 'rgba(var(--mui-palette-background-defaultChannel) / 0.5)',
              '& fieldset': { borderColor: 'var(--mui-palette-divider)' },
              '&:hover fieldset': { borderColor: 'var(--mui-palette-secondary-main)' },
              '&.Mui-focused fieldset': { borderColor: 'secondary.main', borderWidth: 2 },
            },
          }}
        />
        <Button
          type="submit"
          variant="contained"
          size="large"
          disabled={login.isSubmitting || !login.phone.trim()}
          sx={primaryButtonSx}
        >
          {login.isSubmitting ? <CircularProgress size={22} color="inherit" /> : 'ارسال کد تأیید'}
        </Button>
      </Stack>
    </Box>
  );
}

function CodeStep({
  login,
  resendCountdown,
  onEditPhone,
  onResendCode,
}: {
  login: LoginController;
  resendCountdown: number;
  onEditPhone: () => void;
  onResendCode: () => void;
}) {
  return (
    <Stack spacing={1.25}>
      <OtpBoxes value={login.code} onChange={login.setCode} disabled={login.isSubmitting} />
      <Button
        variant="contained"
        size="large"
        onClick={() => login.verifyCode(login.code)}
        disabled={login.isSubmitting || !LOGIN_CODE_PATTERN.test(login.code)}
        sx={primaryButtonSx}
      >
        {login.isSubmitting ? <CircularProgress size={22} color="inherit" /> : 'تأیید و ورود'}
      </Button>
      <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
        <Button size="small" color="inherit" onClick={onEditPhone} disabled={login.isSubmitting}>
          تغییر شماره
        </Button>
        <Button
          size="small"
          onClick={onResendCode}
          disabled={login.isSubmitting || resendCountdown > 0}
        >
          {resendCountdown > 0 ? `${resendCountdown} ثانیه تا ارسال دوباره` : 'ارسال دوباره کد'}
        </Button>
      </Stack>
    </Stack>
  );
}

export default function LoginDialogContent({ open, onClose, onSuccess }: LoginDialogContentProps) {
  const { status } = useAuth();
  const login = useLogin();
  const phoneInputRef = useRef<HTMLInputElement | null>(null);
  const completedRef = useRef(false);
  const lastCodeRef = useRef('');
  const [resendCountdown, setResendCountdown] = useState(0);
  const isCodeStep = login.step === 'code-sent' || login.step === 'verifying';

  useSmsOtpAutofill({
    enabled: open && login.step === 'code-sent' && !login.isSubmitting,
    onCode: login.setCode,
  });

  useEffect(() => {
    login.reset();
  }, []);

  useEffect(() => {
    if (!open || isCodeStep) return;
    const id = window.setTimeout(() => phoneInputRef.current?.focus({ preventScroll: true }), 120);
    return () => window.clearTimeout(id);
  }, [open, isCodeStep]);

  useEffect(() => {
    if (completedRef.current || status !== 'authenticated') return;
    completedRef.current = true;
    login.reset();
    onSuccess();
  }, [status, login, onSuccess]);

  useEffect(() => {
    if (login.code.length < LOGIN_CODE_LENGTH) {
      lastCodeRef.current = '';
      return;
    }
    if (
      LOGIN_CODE_PATTERN.test(login.code) &&
      login.step === 'code-sent' &&
      !login.isSubmitting &&
      login.code !== lastCodeRef.current
    ) {
      lastCodeRef.current = login.code;
      void login.verifyCode(login.code);
    }
  }, [login.code, login.step, login.isSubmitting, login.verifyCode]);

  useEffect(() => {
    if (login.step !== 'code-sent') {
      setResendCountdown(0);
      return;
    }
    setResendCountdown(60);
    const intervalId = window.setInterval(() => {
      setResendCountdown((value) => {
        if (value <= 1) {
          window.clearInterval(intervalId);
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [login.step]);

  const close = () => {
    if (login.isSubmitting) return;
    login.reset();
    onClose();
  };

  const handleEditPhone = () => {
    if (login.isSubmitting) return;
    const currentPhone = login.phone;
    login.reset();
    login.setPhone(currentPhone);
  };

  const handleResendCode = () => {
    if (login.isSubmitting || resendCountdown > 0 || !login.phone.trim()) return;
    void login.requestCode(login.phone);
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      maxWidth={false}
      slotProps={{
        backdrop: {
          sx: {
            bgcolor: 'rgba(16,16,16,.34)',
          },
        },
        paper: {
          sx: {
            width: 'min(calc(100vw - 24px), 430px)',
            m: 1.5,
            borderRadius: 2,
            overflow: 'hidden',
            border: '1px solid',
            borderColor: 'divider',
            boxShadow: '0 14px 40px rgba(16,16,16,.18)',
            backgroundImage: 'none',
          },
        },
      }}
      sx={{
        '& .MuiDialog-paper': {
          animation: 'loginDialogIn 260ms cubic-bezier(.22,1,.36,1)',
        },
        '@keyframes loginDialogIn': {
          from: { opacity: 0, transform: 'translateY(14px) scale(.985)' },
          to: { opacity: 1, transform: 'translateY(0) scale(1)' },
        },
        '@media (prefers-reduced-motion: reduce)': {
          '& .MuiDialog-paper': { animation: 'none' },
        },
      }}
    >
      <DialogContent
        sx={{
          position: 'relative',
          p: { xs: 1.75, sm: 2.25 },
          bgcolor: 'background.paper',
          background:
            'radial-gradient(circle at 12% 0%, rgba(var(--mui-palette-secondary-mainChannel) / .1), transparent 42%), var(--mui-palette-background-paper)',
        }}
      >
        <IconButton
          onClick={close}
          disabled={login.isSubmitting}
          sx={{
            position: 'absolute',
            insetInlineEnd: 10,
            top: 10,
            width: 44,
            height: 44,
            bgcolor: 'rgba(var(--mui-palette-background-paperChannel) / .82)',
            border: '1px solid',
            borderColor: 'divider',
            '&:hover': { bgcolor: 'background.paper' },
          }}
          aria-label="بستن"
        >
          <CloseRoundedIcon sx={{ fontSize: 20 }} />
        </IconButton>

        <Stack spacing={1.75} sx={{ pt: 1 }}>
          <LoginDialogHeader isCodeStep={isCodeStep} phone={login.phone} />

          {login.error ? <Alert severity="error">{login.error}</Alert> : null}

          {!isCodeStep ? (
            <PhoneStep login={login} phoneInputRef={phoneInputRef} />
          ) : (
            <CodeStep
              login={login}
              resendCountdown={resendCountdown}
              onEditPhone={handleEditPhone}
              onResendCode={handleResendCode}
            />
          )}
        </Stack>
      </DialogContent>
    </Dialog>
  );
}

const primaryButtonSx = {
  height: 48,
  borderRadius: 1.5,
  fontSize: 14,
  fontWeight: 600,
  color: 'common.white',
  background: 'linear-gradient(268deg, #B83232 0%, #8F1D1D 100%)',
  '&:hover': { filter: 'brightness(.96)' },
} as const;
