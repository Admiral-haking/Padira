import { Box, Button, Stack } from '@mui/material';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';

type CheckoutProgressNavProps = {
  steps: string[];
  activeStep: number;
  onSelect: (step: number) => void;
};

export function CheckoutProgressNav({ steps, activeStep, onSelect }: CheckoutProgressNavProps) {
  return (
    <Stack
      component="nav"
      aria-label="مراحل ثبت سفارش"
      direction="row"
      sx={{ mb: { xs: 1.25, md: 1.5 }, maxWidth: 520 }}
    >
      {steps.map((label, index) => {
        const active = activeStep === index;
        const done = activeStep > index;
        const reachable = index <= activeStep;
        return (
          <Button
            key={label}
            color={active || done ? 'secondary' : 'inherit'}
            disabled={!reachable}
            onClick={() => reachable && onSelect(index)}
            aria-current={active ? 'step' : undefined}
            startIcon={
              <Box
                sx={{
                  width: 21,
                  height: 21,
                  display: 'grid',
                  placeItems: 'center',
                  borderRadius: '50%',
                  bgcolor: active || done ? 'secondary.main' : 'grey.100',
                  color: active || done ? 'secondary.contrastText' : 'text.secondary',
                  fontSize: 12,
                  fontWeight: 900,
                }}
              >
                {done ? <CheckRoundedIcon sx={{ fontSize: 16 }} /> : index + 1}
              </Box>
            }
            sx={{
              flex: 1,
              minWidth: 0,
              minHeight: 42,
              px: { xs: 0.5, sm: 1.25 },
              borderRadius: 0,
              borderBottom: '2px solid',
              borderColor: active ? 'secondary.main' : done ? 'secondary.light' : 'divider',
              color: active ? 'text.primary' : 'text.secondary',
              fontWeight: active ? 900 : 700,
              '&.Mui-disabled': { color: 'text.disabled' },
            }}
          >
            {label}
          </Button>
        );
      })}
    </Stack>
  );
}
