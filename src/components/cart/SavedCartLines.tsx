import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Chip,
  Stack,
  Typography,
} from '@mui/material';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import type { CartLine } from '@/hooks/cart/useCart';
import CartLineItem from './CartLineItem';

type SavedCartLinesProps = { lines: CartLine[] };

export function SavedCartLines({ lines }: SavedCartLinesProps) {
  if (lines.length === 0) return null;
  return (
    <Accordion
      disableGutters
      elevation={0}
      sx={{
        borderRadius: 1.5,
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: 'rgba(var(--mui-palette-background-defaultChannel) / 0.55)',
        '&:before': { display: 'none' },
      }}
    >
      <AccordionSummary
        expandIcon={<ExpandMoreRoundedIcon />}
        sx={{ px: { xs: 1, md: 1.35 }, minHeight: 56 }}
      >
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{ width: '100%' }}
        >
          <Box>
            <Typography variant="subtitle2" fontWeight={800}>
              ذخیره‌شده برای بعد
            </Typography>
            <Typography variant="caption" color="text.secondary">
              در مبلغ این سفارش حساب نمی‌شود
            </Typography>
          </Box>
          <Chip label={`${lines.length} مورد`} size="small" variant="outlined" color="default" />
        </Stack>
      </AccordionSummary>
      <AccordionDetails sx={{ px: { xs: 1, md: 1.35 }, pb: { xs: 1, md: 1.35 } }}>
        <Stack spacing={0.9}>
          {lines.map((line) => (
            <CartLineItem key={`saved-${line.variantId}`} line={line} mode="saved" />
          ))}
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
}
