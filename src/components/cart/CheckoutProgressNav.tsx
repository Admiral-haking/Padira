import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';

type CheckoutProgressNavProps = {
  steps: string[];
  activeStep: number;
  onSelect: (step: number) => void;
};

export function CheckoutProgressNav({ steps, activeStep, onSelect }: CheckoutProgressNavProps) {
  return (
    <nav aria-label="مراحل ثبت سفارش" className="mb-3 flex max-w-[520px] md:mb-4">
      {steps.map((label, index) => {
        const active = activeStep === index;
        const done = activeStep > index;
        const reachable = index <= activeStep;
        return (
          <Button
            key={label}
            type="button"
            variant="ghost"
            disabled={!reachable}
            onClick={() => reachable && onSelect(index)}
            aria-current={active ? 'step' : undefined}
            className={`min-h-[42px] min-w-0 flex-1 rounded-none border-b-2 px-1.5 font-bold sm:px-5 ${
              active
                ? 'border-primary text-foreground font-black'
                : done
                  ? 'border-primary/40 text-muted-foreground'
                  : 'border-border text-muted-foreground'
            }`}
          >
            <span
              aria-hidden
              className={`grid size-[21px] shrink-0 place-items-center rounded-full text-xs font-black ${
                active || done
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              {done ? <Check className="size-4" /> : index + 1}
            </span>
            {label}
          </Button>
        );
      })}
    </nav>
  );
}
