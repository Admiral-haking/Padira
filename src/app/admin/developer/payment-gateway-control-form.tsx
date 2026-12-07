'use client';

import { useActionState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  FormControlLabel,
  Paper,
  Stack,
  Switch,
  Typography,
} from '@mui/material';
import SaveRounded from '@mui/icons-material/SaveRounded';
import type { PaymentGatewayControl } from '@/services/payments/paymentGatewayControls';
import { updateDeveloperPaymentGateways, type DeveloperPaymentGatewayActionState } from './actions';

interface PaymentGatewayControlFormProps {
  controls: PaymentGatewayControl[];
}

export default function PaymentGatewayControlForm({ controls }: PaymentGatewayControlFormProps) {
  const initialState: DeveloperPaymentGatewayActionState = {
    error: '',
    success: '',
  };
  const [state, formAction, pending] = useActionState(updateDeveloperPaymentGateways, initialState);

  return (
    <Stack component="form" action={formAction} spacing={2}>
      {state?.error ? <Alert severity="error">{state.error}</Alert> : null}
      {state?.success ? <Alert severity="success">{state.success}</Alert> : null}

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            lg: 'repeat(2, minmax(320px, 1fr))',
          },
          gap: 1.5,
          minWidth: 0,
        }}
      >
        {controls.map((control) => (
          <Paper
            key={control.gateway}
            variant="outlined"
            sx={{
              p: { xs: 1.5, sm: 2 },
              borderRadius: 2,
              bgcolor: 'background.paper',
              minWidth: 0,
            }}
          >
            <Stack
              direction={{ xs: 'column', md: 'row' }}
              alignItems={{ xs: 'stretch', md: 'center' }}
              justifyContent="space-between"
              spacing={1.5}
              sx={{ minWidth: 0 }}
            >
              <Stack spacing={0.5} sx={{ minWidth: 0 }}>
                <Stack
                  direction="row"
                  alignItems="center"
                  spacing={1}
                  useFlexGap
                  flexWrap="wrap"
                  sx={{ minWidth: 0 }}
                >
                  <Typography fontWeight={800} sx={{ overflowWrap: 'anywhere' }}>
                    {control.label}
                  </Typography>
                  <Chip
                    size="small"
                    label={control.configured ? 'env کامل' : 'env ناقص'}
                    color={control.configured ? 'success' : 'warning'}
                    variant={control.configured ? 'filled' : 'outlined'}
                    sx={{ maxWidth: '100%' }}
                  />
                </Stack>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  dir="ltr"
                  sx={{ overflowWrap: 'anywhere' }}
                >
                  {control.gateway}
                </Typography>
              </Stack>

              <Stack
                direction={{ xs: 'column', sm: 'row', md: 'column', xl: 'row' }}
                spacing={1}
                sx={{
                  flexShrink: 0,
                  '& .MuiFormControlLabel-root': {
                    m: 0,
                    justifyContent: { xs: 'space-between', sm: 'flex-start' },
                    minWidth: { xs: '100%', sm: 'max-content' },
                  },
                  '& .MuiFormControlLabel-label': {
                    whiteSpace: 'normal',
                    overflowWrap: 'anywhere',
                  },
                }}
              >
                <FormControlLabel
                  control={
                    <Switch
                      name={`${control.gateway}:visible`}
                      defaultChecked={control.visible}
                      disabled={pending}
                    />
                  }
                  label="نمایش در سبد"
                />
                <FormControlLabel
                  control={
                    <Switch
                      name={`${control.gateway}:enabled`}
                      defaultChecked={control.enabled}
                      disabled={pending}
                    />
                  }
                  label="در دسترس برای پرداخت"
                />
              </Stack>
            </Stack>
          </Paper>
        ))}
      </Box>

      <Button
        type="submit"
        variant="contained"
        startIcon={<SaveRounded />}
        disabled={pending}
        sx={{ alignSelf: { xs: 'stretch', sm: 'flex-start' } }}
      >
        ذخیره تنظیمات درگاه ها
      </Button>
    </Stack>
  );
}
