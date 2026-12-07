'use client';

import {
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Step,
  StepLabel,
  Stepper,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import DialogCloseButton from './dialog-close-button';

type Props = {
  open: boolean;
  loading: boolean;
  onClose: () => void;
  onSubmit: (code: string) => void;
};

export default function DigikalaAuthCodeDialog({ open, loading, onClose, onSubmit }: Props) {
  const [step, setStep] = useState(0);
  const [code, setCode] = useState('');

  useEffect(() => {
    if (open) {
      setStep(0);
      setCode('');
    }
  }, [open]);

  function next() {
    if (step === 0) {
      setStep(1);
      return;
    }
    if (code.trim()) onSubmit(code.trim());
  }

  return (
    <Dialog open={open} onClose={loading ? undefined : onClose} fullWidth maxWidth="sm" dir="rtl">
      <DialogTitle sx={{ position: 'relative', pr: 6 }}>
        اعتبارسنجی اتصال دیجی‌کالا
        <DialogCloseButton onClose={onClose} disabled={loading} />
      </DialogTitle>
      <DialogContent>
        <Stepper activeStep={step} alternativeLabel sx={{ mb: 3 }}>
          <Step>
            <StepLabel>راهنمای اتصال</StepLabel>
          </Step>
          <Step>
            <StepLabel>کد اعتبارسنجی</StepLabel>
          </Step>
        </Stepper>
        {step === 0 ? (
          <Stack spacing={2}>
            <Typography variant="h6">کد را از پنل دیجی‌کالا وارد کنید</Typography>
            <Typography color="text.secondary">
              پس از ثبت کلید عمومی در دیجی‌کالا، کد اعتبارسنجی صادرشده را در مرحلهٔ بعد وارد کنید.
            </Typography>
          </Stack>
        ) : (
          <TextField
            label="کد اعتبارسنجی دیجی‌کالا"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            autoFocus
            fullWidth
            inputProps={{ dir: 'ltr', inputMode: 'numeric' }}
          />
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button disabled={loading} onClick={step === 0 ? onClose : () => setStep(0)}>
          {step === 0 ? 'انصراف' : 'مرحله قبل'}
        </Button>
        <Button
          variant="contained"
          disabled={loading || (step === 1 && !code.trim())}
          onClick={next}
        >
          {loading && <CircularProgress size={16} sx={{ ml: 1 }} />}
          {step === 0 ? 'مرحله بعد' : 'اعتبارسنجی و ثبت'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
