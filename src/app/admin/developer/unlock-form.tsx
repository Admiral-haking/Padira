'use client';

import { useActionState } from 'react';
import { Button, Stack, TextField, Typography } from '@mui/material';
import LockOpenRounded from '@mui/icons-material/LockOpenRounded';
import { unlockDeveloperPages } from './actions';

interface UnlockFormProps {
  nextPath: string;
}

export default function UnlockForm({ nextPath }: UnlockFormProps) {
  const [state, formAction, pending] = useActionState(unlockDeveloperPages, { error: '' });

  return (
    <Stack component="form" action={formAction} spacing={2} sx={{ maxWidth: 420 }}>
      <input type="hidden" name="next" value={nextPath} />
      <TextField
        name="password"
        label="رمز توسعه دهنده"
        type="password"
        autoComplete="current-password"
        autoFocus
        fullWidth
        error={Boolean(state?.error)}
        helperText={state?.error || ' '}
      />
      <Button type="submit" variant="contained" startIcon={<LockOpenRounded />} disabled={pending}>
        باز کردن
      </Button>
      <Typography variant="caption" color="text.secondary">
        این دسترسی فقط برای همین مرورگر فعال می شود.
      </Typography>
    </Stack>
  );
}
