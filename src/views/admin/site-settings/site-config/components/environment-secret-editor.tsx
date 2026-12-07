'use client';

import { LockRounded, SaveRounded } from '@mui/icons-material';
import {
  Alert,
  Button,
  Card,
  CardContent,
  Chip,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import type { EnvVariableSummary } from '@/hooks/admin/site-settings/hooks';
import { axiosRequest } from '@/utils/axios-request';

interface EnvironmentSecretEditorProps {
  items: EnvVariableSummary[];
  canEdit: boolean;
  onSaved: () => void | Promise<void>;
}

export default function EnvironmentSecretEditor({
  items,
  canEdit,
  onSaved,
}: EnvironmentSecretEditorProps) {
  const editableItems = items.filter(
    (item) =>
      item.key !== 'SITE_CONFIG_ENCRYPTION_KEY' &&
      (item.siteEditable || item.secret || item.editPolicy === 'secret-store'),
  );
  const [values, setValues] = useState<Record<string, string>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!editableItems.length) return null;

  async function save(key: string) {
    const value = values[key]?.trim();
    if (!value) {
      setError('برای ذخیره، مقدار جدید را وارد کنید. مقدار قبلی نمایش داده نمی‌شود.');
      return;
    }
    setSavingKey(key);
    setError(null);
    setMessage(null);
    try {
      const response = await axiosRequest('/api/settings/site-config/env', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ key, value }),
      });
      const body = (await response.json().catch(() => null)) as {
        ok?: boolean;
        code?: string;
      } | null;
      if (!response.ok || !body?.ok) throw new Error(body?.code || 'SECRET_STORE_UNAVAILABLE');
      setValues((current) => ({ ...current, [key]: '' }));
      setMessage(
        `${key} ذخیره و در runtime اعمال شد؛ restart فقط برای بررسی مستقل process لازم است.`,
      );
      await onSaved();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'ذخیره secret ناموفق بود.');
    } finally {
      setSavingKey(null);
    }
  }

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={2}>
          <Stack direction="row" spacing={1} alignItems="center">
            <LockRounded color="warning" />
            <Typography variant="h6">ویرایش امن تنظیمات و مقدارهای حساس</Typography>
          </Stack>
          <Alert severity="warning">
            مقدار فعلی secret هرگز نمایش داده نمی‌شود. تنظیمات runtime و مقدارهای غیرحساس بلافاصله
            ذخیره می‌شوند؛ secretها فقط به‌صورت جایگزینی و رمزنگاری‌شده نگهداری می‌شوند.
          </Alert>
          {message ? <Alert severity="success">{message}</Alert> : null}
          {error ? <Alert severity="error">{error}</Alert> : null}
          {editableItems.map((item) => (
            <Stack
              key={item.key}
              spacing={1}
              sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1.5 }}
            >
              <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={1}>
                <Stack spacing={0.5}>
                  <Typography fontWeight={700} sx={{ direction: 'ltr', textAlign: 'left' }}>
                    {item.key}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {item.label} — {item.description}
                  </Typography>
                </Stack>
                <Chip
                  size="small"
                  label={item.present ? 'تنظیم‌شده' : 'تنظیم‌نشده'}
                  color={item.present ? 'success' : 'warning'}
                />
              </Stack>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1}
                alignItems={{ sm: 'flex-start' }}
              >
                <TextField
                  fullWidth
                  size="small"
                  type={item.secret ? 'password' : 'text'}
                  autoComplete="new-password"
                  label="مقدار جدید"
                  value={values[item.key] ?? ''}
                  onChange={(event) =>
                    setValues((current) => ({ ...current, [item.key]: event.target.value }))
                  }
                  disabled={!canEdit || savingKey !== null}
                  helperText={
                    item.secret
                      ? 'مقدار قبلی قابل مشاهده نیست؛ خالی‌گذاشتن یعنی بدون تغییر.'
                      : `مقدار فعلی: ${item.value || 'تنظیم نشده'}`
                  }
                  inputProps={{ dir: 'ltr' }}
                />
                <Button
                  variant="contained"
                  startIcon={<SaveRounded />}
                  onClick={() => void save(item.key)}
                  disabled={!canEdit || savingKey !== null || !values[item.key]?.trim()}
                  sx={{ minWidth: 170, minHeight: 44 }}
                >
                  ذخیره مقدار جدید
                </Button>
              </Stack>
            </Stack>
          ))}
        </Stack>
      </CardContent>
    </Card>
  );
}
