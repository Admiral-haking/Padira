'use client';

import { useActionState } from 'react';
import { Alert, Button, FormControlLabel, Paper, Stack, Switch, Typography } from '@mui/material';
import SaveRounded from '@mui/icons-material/SaveRounded';
import { updateDeveloperMonitoring, type DeveloperMonitoringActionState } from './actions';

export default function MonitoringControlForm({ enabled }: { enabled: boolean }) {
  const initialState: DeveloperMonitoringActionState = { error: '', success: '' };
  const [state, formAction, pending] = useActionState(updateDeveloperMonitoring, initialState);

  return (
    <Stack component="form" action={formAction} spacing={2}>
      {state.error ? <Alert severity="error">{state.error}</Alert> : null}
      {state.success ? <Alert severity="success">{state.success}</Alert> : null}
      <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 2, minWidth: 0 }}>
        <Stack spacing={1}>
          <FormControlLabel
            control={
              <Switch
                name="customerMonitoringEnabled"
                defaultChecked={enabled}
                disabled={pending}
              />
            }
            label="ثبت و مانیتورینگ رفتار مشتریان فعال باشد"
            sx={{
              m: 0,
              alignItems: 'center',
              justifyContent: { xs: 'space-between', sm: 'flex-start' },
              gap: 1,
              '& .MuiFormControlLabel-label': { overflowWrap: 'anywhere' },
            }}
          />
          <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
            با خاموش کردن این گزینه، tracker عمومی سایت دیگر رویداد بازدید و مدت حضور را ثبت نمی
            کند.
          </Typography>
        </Stack>
      </Paper>
      <Button
        type="submit"
        variant="contained"
        startIcon={<SaveRounded />}
        disabled={pending}
        sx={{ alignSelf: { xs: 'stretch', sm: 'flex-start' } }}
      >
        ذخیره تنظیمات مانیتورینگ
      </Button>
    </Stack>
  );
}
