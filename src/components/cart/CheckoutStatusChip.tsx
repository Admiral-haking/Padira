import { Badge } from '@/components/ui/badge';

type CheckoutStatusChipProps = {
  complete: boolean;
  completeLabel?: string;
  pendingLabel?: string;
};

export function CheckoutStatusChip({
  complete,
  completeLabel = 'تکمیل شد',
  pendingLabel = 'نیاز به تکمیل',
}: CheckoutStatusChipProps) {
  return (
    <Badge
      variant={complete ? 'secondary' : 'outline'}
      className={
        complete ? 'rounded-lg bg-emerald-600 font-bold text-white' : 'rounded-lg font-bold'
      }
    >
      {complete ? completeLabel : pendingLabel}
    </Badge>
  );
}
