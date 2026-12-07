'use client';

import { useState } from 'react';
import { Alert, Button, Paper, Stack, Typography } from '@mui/material';
import UploadFileRoundedIcon from '@mui/icons-material/UploadFileRounded';
import { axiosRequest, safeJson } from '@/utils/axios-request';

type Result = {
  recipientCount: number;
  invalid: number;
  withoutConsent: number;
  truncated: boolean;
  imported: number;
};

export default function SmsContactImport() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const submit = async (mode: 'preview' | 'import') => {
    if (!file) return;
    setBusy(true);
    setMessage(null);
    const body = new FormData();
    body.set('file', file);
    body.set('mode', mode);
    const response = await axiosRequest('/api/admin/sms/import', {
      method: 'POST',
      body,
      credentials: 'include',
    });
    const result = await safeJson<{ data?: Result }>(response);
    setBusy(false);
    if (!response.ok || result.error || !result.data)
      return setMessage(result.error || 'پردازش فایل ناموفق بود.');
    setPreview(result.data);
    if (mode === 'import')
      setMessage(`${result.data.imported.toLocaleString('fa-IR')} مخاطب دارای رضایت ثبت شد.`);
  };
  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
      <Stack gap={1.25}>
        <Typography fontWeight={900}>ورود مخاطبان از Excel / CSV</Typography>
        <Typography variant="body2" color="text.secondary">
          فایل باید ستون «شماره موبایل» و ستون «رضایت پیامک» داشته باشد. فقط مقادیر بله / yes / true
          / 1 وارد مخاطبان تبلیغاتی می‌شوند.
        </Typography>
        <input
          type="file"
          accept=".csv,.xlsx,.xls"
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            setPreview(null);
          }}
        />
        <Stack direction="row" gap={1}>
          <Button
            startIcon={<UploadFileRoundedIcon />}
            disabled={!file || busy}
            onClick={() => void submit('preview')}
          >
            پیش‌نمایش فایل
          </Button>
          <Button
            variant="contained"
            color="secondary"
            disabled={!preview || busy}
            onClick={() => void submit('import')}
          >
            تایید و ثبت مخاطبان
          </Button>
        </Stack>
        {preview ? (
          <Alert severity="info">
            {preview.recipientCount.toLocaleString('fa-IR')} شماره قابل ورود،{' '}
            {preview.invalid.toLocaleString('fa-IR')} نامعتبر و{' '}
            {preview.withoutConsent.toLocaleString('fa-IR')} بدون رضایت.
          </Alert>
        ) : null}
        {message ? (
          <Alert severity={preview?.imported ? 'success' : 'error'}>{message}</Alert>
        ) : null}
      </Stack>
    </Paper>
  );
}
