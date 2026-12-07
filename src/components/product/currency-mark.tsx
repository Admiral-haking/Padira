import { Box } from '@mui/material';

import { CURRENCY_LABEL } from './card.shared';

type CurrencyMarkProps = {
  size?: number;
};

export default function CurrencyMark({ size = 20 }: CurrencyMarkProps) {
  return (
    <Box
      component="span"
      role="text"
      title={CURRENCY_LABEL}
      sx={{
        display: 'inline-block',
        flexShrink: 0,
        whiteSpace: 'nowrap',
        fontSize: Math.max(10, Math.round(size * 0.62)),
        fontWeight: 700,
        lineHeight: 1,
        color: 'text.secondary',
      }}
    >
      {CURRENCY_LABEL}
    </Box>
  );
}
