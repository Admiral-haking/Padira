'use client';

import { Box, Button, Stack, TextField, Tooltip } from '@mui/material';
import Orderly from '@/components/orderly';

type Props = {
  price: number;
  onPriceChange: (price: number) => void;
  onApply: () => void;
};

export default function ProductBulkPriceSection({ price, onPriceChange, onApply }: Props) {
  return (
    <Tooltip title="اعمال قیمت روی همه تنوع ها">
      <Orderly
        buttonProps={{ children: 'همگام‌سازی قیمت', variant: 'contained' }}
        dialogProps={{ maxWidth: 'sm' }}
      >
        <Stack direction="row" alignItems="center" gap={1}>
          <Box flex="1 1 auto">
            <TextField
              variant="standard"
              value={price.toLocaleString('IR-fa')}
              label="قیمت"
              fullWidth
              onChange={(event) =>
                onPriceChange(parseInt(event.target.value.replace(/\D/g, ''), 10))
              }
              helperText="قیمت به تومان"
            />
          </Box>
          <Button variant="contained" onClick={onApply}>
            اعمال
          </Button>
        </Stack>
      </Orderly>
    </Tooltip>
  );
}
