'use client';

import { POST } from '@/services/http/client';
import {
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Stack,
  Step,
  StepLabel,
  Stepper,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import DialogCloseButton from './dialog-close-button';
import { summarizeSnappConnection } from '@/snapp/connection-status';

export type MarketplaceCredentialService = 'basalaam' | 'snapp';

export function maskCredential(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return 'وارد نشده';
  if (trimmed.length <= 6) return '••••••';
  return `${trimmed.slice(0, 3)}••••${trimmed.slice(-3)}`;
}

type Props = {
  open: boolean;
  onClose: () => void;
  service: MarketplaceCredentialService;
  vendorId: string;
  onSuccess: (response?: unknown) => void;
};

export default function MarketplaceCredentialsDialog({
  open,
  onClose,
  service,
  vendorId,
  onSuccess,
}: Props) {
  const [step, setStep] = useState(0);
  const [token, setToken] = useState('');
  const [clientCode, setClientCode] = useState('');
  const [loading, setLoading] = useState(false);
  const isSnapp = service === 'snapp';
  const title = isSnapp ? 'اتصال مرحله‌ای اسنپ‌شاپ' : 'اتصال مرحله‌ای باسلام';
  const steps = ['اطلاعات اتصال', 'اعتبارنامه', 'بازبینی و ثبت'];

  useEffect(() => {
    if (!open) return;
    setStep(0);
    setToken('');
    setClientCode('');
    setLoading(false);
  }, [open, vendorId]);

  const canContinue = token.trim().length > 0 && (!isSnapp || clientCode.trim().length > 0);
  const values = useMemo(
    () => ({ token: maskCredential(token), clientCode: maskCredential(clientCode) }),
    [token, clientCode],
  );

  async function submit() {
    setLoading(true);
    try {
      let response: unknown;
      if (isSnapp) {
        response = await POST('/api/snapp/auth', {
          vendorId,
          token: token.trim(),
          clientCode: clientCode.trim(),
        });
      } else {
        response = await POST('/api/basalaam/auth', { vendorId, auth_token: token.trim() });
      }
      if (isSnapp) {
        const summary = summarizeSnappConnection(response as { status?: unknown; data?: unknown });
        if (summary.severity === 'warning') toast.warning(summary.message);
        else toast.success(summary.message);
      } else {
        toast.success('اتصال باسلام با موفقیت اعتبارسنجی و ثبت شد');
      }
      onSuccess(response);
      onClose();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'اعتبارسنجی اتصال ناموفق بود';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  function next() {
    if (step === 0) {
      setStep(1);
      return;
    }
    if (step === 1) {
      if (!canContinue) {
        toast.error(isSnapp ? 'توکن و کد یکتای اسنپ‌شاپ را وارد کنید' : 'توکن را وارد کنید');
        return;
      }
      setStep(2);
    }
  }

  return (
    <Dialog open={open} onClose={loading ? undefined : onClose} fullWidth maxWidth="sm" dir="rtl">
      <DialogTitle sx={{ position: 'relative', pr: 6 }}>
        {title}
        <DialogCloseButton onClose={onClose} disabled={loading} />
      </DialogTitle>
      <DialogContent>
        <Stepper activeStep={step} alternativeLabel sx={{ mb: 3 }}>
          {steps.map((label) => (
            <Step key={label}>
              <StepLabel>{label}</StepLabel>
            </Step>
          ))}
        </Stepper>

        {step === 0 && (
          <Stack spacing={2}>
            <Typography variant="h6">آماده‌سازی اتصال</Typography>
            <Typography color="text.secondary">
              اعتبارنامه برای شعبهٔ انتخاب‌شده با شناسهٔ <b>{vendorId}</b> ثبت می‌شود. اطلاعات
              محرمانه فقط به سرویس احراز هویت ارسال می‌شود.
            </Typography>
            <Chip label={isSnapp ? 'پلتفرم: اسنپ‌شاپ' : 'پلتفرم: باسلام'} color="default" />
          </Stack>
        )}

        {step === 1 && (
          <Stack spacing={2}>
            <Typography variant="h6">ورود امن اعتبارنامه</Typography>
            <TextField
              label={isSnapp ? 'توکن اسنپ‌شاپ' : 'توکن باسلام'}
              value={token}
              onChange={(event) => setToken(event.target.value)}
              type="password"
              fullWidth
              autoFocus
              autoComplete="new-password"
              inputProps={{ dir: 'ltr' }}
            />
            {isSnapp && (
              <>
                <TextField
                  label="کد یکتای اسنپ‌شاپ (User-Agent)"
                  value={clientCode}
                  onChange={(event) => setClientCode(event.target.value)}
                  type="password"
                  fullWidth
                  autoComplete="new-password"
                  inputProps={{ dir: 'ltr' }}
                />
                <Typography variant="caption" color="text.secondary">
                  این مقدار «Client Secret» نیست؛ همان کد یکتایی است که اسنپ‌شاپ برای هدر User-Agent
                  در پنل فروشندگان می‌دهد.
                </Typography>
                <Typography variant="caption" color="warning.main">
                  اگر اسنپ‌شاپ کد ۳۰۱۰۰۸ برگرداند، توکن API منقضی/باطل شده است؛ نام کاربری و رمز
                  ورود پنل جایگزین توکن و کد User-Agent نیستند.
                </Typography>
              </>
            )}
            <Typography variant="caption" color="text.secondary">
              مقدار خام در خلاصهٔ نهایی، لاگ‌ها یا پیام‌های خطا نمایش داده نمی‌شود.
            </Typography>
          </Stack>
        )}

        {step === 2 && (
          <Stack spacing={2}>
            <Typography variant="h6">بازبینی قبل از ثبت</Typography>
            <Stack spacing={1} sx={{ p: 2, bgcolor: 'action.hover', borderRadius: 1 }}>
              <Typography>پلتفرم: {isSnapp ? 'اسنپ‌شاپ' : 'باسلام'}</Typography>
              <Typography>شناسه شعبه: {vendorId}</Typography>
              <Typography>توکن: {values.token}</Typography>
              {isSnapp && <Typography>کد یکتا: {values.clientCode}</Typography>}
            </Stack>
            <Divider />
            <Typography variant="body2" color="text.secondary">
              با ثبت، اتصال فعلی این شعبه اعتبارسنجی و در صورت موفقیت جایگزین می‌شود.
            </Typography>
          </Stack>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, gap: 1 }}>
        <Button disabled={loading} onClick={step === 0 ? onClose : () => setStep(step - 1)}>
          {step === 0 ? 'انصراف' : 'مرحله قبل'}
        </Button>
        {step < 2 ? (
          <Button
            variant="contained"
            disabled={loading || (step === 1 && !canContinue)}
            onClick={next}
          >
            مرحله بعد
          </Button>
        ) : (
          <Button variant="contained" disabled={loading} onClick={submit}>
            {loading && <CircularProgress size={16} sx={{ ml: 1 }} />}
            اعتبارسنجی و ثبت
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
