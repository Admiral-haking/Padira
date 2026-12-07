import { Button, Stack } from '@mui/material';

type CheckoutStepperProps = {
  activeStep: number;
  stepCount: number;
  onBack: () => void;
  onNext: () => void;
};

export function CheckoutStepper({ activeStep, stepCount, onBack, onNext }: CheckoutStepperProps) {
  return (
    <Stack direction="row" gap={1} alignItems="center" sx={{ flex: '1 1 auto' }}>
      {activeStep !== 0 ? (
        <Button sx={{ flex: '1 1 auto', borderRadius: 1.5 }} variant="outlined" onClick={onBack}>
          بازگشت
        </Button>
      ) : null}
      {activeStep < stepCount - 1 ? (
        <Button sx={{ flex: '1 1 auto', borderRadius: 1.5 }} variant="contained" onClick={onNext}>
          {activeStep === 0 ? 'ادامه به ارسال' : 'ادامه به پرداخت'}
        </Button>
      ) : null}
    </Stack>
  );
}
