import { Typography } from '@mui/material';

type CartStockNoticeProps = {
  severity: 'error' | 'warning';
  text: string;
};

export function CartStockNotice({ severity, text }: CartStockNoticeProps) {
  return (
    <Typography
      variant="caption"
      sx={{
        mt: 0.5,
        fontWeight: 700,
        color: severity === 'error' ? 'error.main' : 'warning.main',
      }}
    >
      {text}
    </Typography>
  );
}
