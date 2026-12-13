import { Button } from '@/components/ui/button';

type CheckoutStepperProps = {
  activeStep: number;
  stepCount: number;
  onBack: () => void;
  onNext: () => void;
};

export function CheckoutStepper({ activeStep, stepCount, onBack, onNext }: CheckoutStepperProps) {
  return (
    <div className="flex flex-1 items-center gap-2">
      {activeStep !== 0 ? (
        <Button
          type="button"
          className="min-h-11 flex-1 rounded-xl"
          variant="outline"
          onClick={onBack}
        >
          بازگشت
        </Button>
      ) : null}
      {activeStep < stepCount - 1 ? (
        <Button
          type="button"
          className="min-h-11 flex-1 rounded-xl font-extrabold"
          onClick={onNext}
        >
          {activeStep === 0 ? 'ادامه به ارسال' : 'ادامه به پرداخت'}
        </Button>
      ) : null}
    </div>
  );
}
