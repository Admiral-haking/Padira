'use client';

import { Alert, Button, Card, CardContent, Stack, Typography } from '@mui/material';
import { RefreshRounded, SaveRounded, SecurityRounded } from '@mui/icons-material';
import { useCallback, useEffect, useState } from 'react';

import { axiosRequest, safeJson } from '@/utils/axios-request';
import {
  emptyForm,
  formFromConfig,
  numberOrUndefined,
  VoiceConfigurationFields,
  type SafeConfig,
  type UpdateVoiceConfig,
  type VoiceConfigForm,
} from './voice-configuration-fields';

export default function VoiceConfigurationCard() {
  const [form, setForm] = useState<VoiceConfigForm>(emptyForm);
  const [safeConfig, setSafeConfig] = useState<SafeConfig>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [messageSeverity, setMessageSeverity] = useState<'success' | 'warning'>('success');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await axiosRequest('/api/admin/voice/config', {
        credentials: 'include',
        cache: 'no-store',
      });
      const payload = await safeJson<{ config?: SafeConfig; error?: string; code?: string }>(
        response,
      );
      if (!response.ok)
        throw new Error(payload.error || payload.code || 'تنظیمات مرکز تماس خوانده نشد.');
      const nextConfig = payload.config ?? {};
      setSafeConfig(nextConfig);
      setForm(formFromConfig(nextConfig));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'تنظیمات مرکز تماس خوانده نشد.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const update: UpdateVoiceConfig = (section, patch) => {
    setForm((current) => ({ ...current, [section]: { ...current[section], ...patch } }));
  };

  async function save() {
    setSaving(true);
    setError('');
    setMessage('');
    setMessageSeverity('success');
    const patch = {
      asterisk: {
        baseUrl: form.asterisk.baseUrl || undefined,
        username: form.asterisk.username || undefined,
        ...(form.asterisk.password ? { password: form.asterisk.password } : {}),
        application: form.asterisk.application || undefined,
        allowInsecureLocal: form.asterisk.allowInsecureLocal,
        timeoutMs: numberOrUndefined(form.asterisk.timeoutMs),
      },
      nexfon: {
        enabled: form.nexfon.enabled,
        sipDomain: form.nexfon.sipDomain || undefined,
        transport: form.nexfon.transport,
        port: numberOrUndefined(form.nexfon.port),
        localPort: numberOrUndefined(form.nexfon.localPort),
        username: form.nexfon.username || undefined,
        ...(form.nexfon.password ? { password: form.nexfon.password } : {}),
        callerId: form.nexfon.callerId || undefined,
        outboundPrefix: form.nexfon.outboundPrefix || undefined,
        extension: form.nexfon.extension || undefined,
        endpointName: form.nexfon.endpointName || undefined,
        directOutbound: form.nexfon.directOutbound,
        codecs: form.nexfon.codecs || undefined,
        dtmfMode: form.nexfon.dtmfMode,
        displayName: form.nexfon.displayName || undefined,
        registrationExpirySeconds: numberOrUndefined(form.nexfon.registrationExpirySeconds),
      },
      faratamas: {
        enabled: form.faratamas.enabled,
        baseUrl: form.faratamas.baseUrl || undefined,
        ...(form.faratamas.apiKey ? { apiKey: form.faratamas.apiKey } : {}),
        ...(form.faratamas.webhookSecret ? { webhookSecret: form.faratamas.webhookSecret } : {}),
        from: form.faratamas.from || undefined,
        timeoutMs: numberOrUndefined(form.faratamas.timeoutMs),
      },
    };
    try {
      const response = await axiosRequest('/api/admin/voice/config', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const payload = await safeJson<{
        ok?: boolean;
        config?: SafeConfig;
        error?: string;
        note?: string;
        applied?: boolean;
      }>(response);
      if (!response.ok || !payload.ok)
        throw new Error(payload.error || 'ذخیرهٔ تنظیمات مرکز تماس ناموفق بود.');
      const nextConfig = payload.config ?? safeConfig;
      setSafeConfig(nextConfig);
      setForm(formFromConfig(nextConfig));
      setMessageSeverity(payload.applied === false ? 'warning' : 'success');
      setMessage(payload.note || 'تنظیمات ذخیره و مقدارهای قابل reload اعمال شدند.');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'ذخیرهٔ تنظیمات ناموفق بود.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={2}>
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={1}>
            <Stack spacing={0.5}>
              <Typography variant="h6">پیکربندی مرکز تماس</Typography>
              <Typography variant="body2" color="text.secondary">
                همهٔ اطلاعات ARI، SIP/Nexfon و فراتماس را از پنل وارد کنید. مقدارهای معتبر ذخیره
                می‌شوند؛ قابلیت پشتیبانی‌نشده فعال نمی‌شود.
              </Typography>
            </Stack>
            <Button
              variant="outlined"
              startIcon={<RefreshRounded />}
              onClick={() => void load()}
              disabled={loading || saving}
              sx={{ minHeight: 44 }}
            >
              بازخوانی
            </Button>
          </Stack>
          <Alert severity="warning" icon={<SecurityRounded />}>
            رمز ARI، رمز SIP، API key و secret وب‌هوک فقط به‌صورت جایگزینی وارد می‌شوند؛ مقدار فعلی
            هرگز به مرورگر برنمی‌گردد. اطلاعات در Voice Gateway رمزنگاری می‌شود.
          </Alert>
          {error ? <Alert severity="error">{error}</Alert> : null}
          {message ? <Alert severity={messageSeverity}>{message}</Alert> : null}
          <VoiceConfigurationFields form={form} safeConfig={safeConfig} update={update} />
          <Button
            variant="contained"
            startIcon={<SaveRounded />}
            onClick={() => void save()}
            disabled={loading || saving}
            sx={{ minHeight: 48, alignSelf: 'flex-start' }}
          >
            {saving ? 'در حال ذخیره…' : 'ذخیره و اعمال تنظیمات تماس'}
          </Button>
        </Stack>
      </CardContent>
    </Card>
  );
}
