import { Chip } from '@mui/material';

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
    <Chip
      label={complete ? completeLabel : pendingLabel}
      size="small"
      color={complete ? 'success' : 'default'}
      variant={complete ? 'filled' : 'outlined'}
      sx={{ borderRadius: 1.25, fontWeight: 800 }}
    />
  );
}
