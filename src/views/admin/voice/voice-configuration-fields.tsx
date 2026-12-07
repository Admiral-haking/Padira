'use client';

import {
  Checkbox,
  Chip,
  FormControlLabel,
  Grid,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import type { ReactNode } from 'react';

export type VoiceConfigForm = {
  asterisk: {
    baseUrl: string;
    username: string;
    password: string;
    application: string;
    allowInsecureLocal: boolean;
    timeoutMs: string;
  };
  nexfon: {
    enabled: boolean;
    sipDomain: string;
    transport: 'udp' | 'tcp' | 'tls' | 'ws' | 'wss';
    port: string;
    localPort: string;
    username: string;
    password: string;
    callerId: string;
    outboundPrefix: string;
    extension: string;
    endpointName: string;
    directOutbound: boolean;
    codecs: string;
    dtmfMode: 'rfc4733' | 'inband' | 'info';
    displayName: string;
    registrationExpirySeconds: string;
  };
  faratamas: {
    enabled: boolean;
    baseUrl: string;
    apiKey: string;
    webhookSecret: string;
    from: string;
    timeoutMs: string;
  };
};

export type SafeConfig = {
  asterisk?: Partial<VoiceConfigForm['asterisk']> & { passwordConfigured?: boolean };
  nexfon?: Partial<VoiceConfigForm['nexfon']> & { passwordConfigured?: boolean };
  faratamas?: Partial<VoiceConfigForm['faratamas']> & {
    apiKeyConfigured?: boolean;
    webhookSecretConfigured?: boolean;
  };
};

export type UpdateVoiceConfig = <K extends keyof VoiceConfigForm>(
  section: K,
  patch: Partial<VoiceConfigForm[K]>,
) => void;

export const emptyForm: VoiceConfigForm = {
  asterisk: {
    baseUrl: '',
    username: '',
    password: '',
    application: 'voice-gateway',
    allowInsecureLocal: false,
    timeoutMs: '10000',
  },
  nexfon: {
    enabled: false,
    sipDomain: '',
    transport: 'tls',
    port: '5061',
    localPort: '5062',
    username: '',
    password: '',
    callerId: '',
    outboundPrefix: '',
    extension: '',
    endpointName: 'nexfon-outbound',
    directOutbound: false,
    codecs: 'alaw,ulaw',
    dtmfMode: 'rfc4733',
    displayName: '',
    registrationExpirySeconds: '3600',
  },
  faratamas: {
    enabled: false,
    baseUrl: 'https://api.faratamas.com/developer/v1',
    apiKey: '',
    webhookSecret: '',
    from: '',
    timeoutMs: '10000',
  },
};

function asText(value: unknown, fallback = '') {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : fallback;
}

export function formFromConfig(config: SafeConfig): VoiceConfigForm {
  return {
    asterisk: {
      ...emptyForm.asterisk,
      baseUrl: asText(config.asterisk?.baseUrl),
      username: asText(config.asterisk?.username),
      application: asText(config.asterisk?.application, emptyForm.asterisk.application),
      allowInsecureLocal: config.asterisk?.allowInsecureLocal === true,
      timeoutMs: asText(config.asterisk?.timeoutMs, emptyForm.asterisk.timeoutMs),
    },
    nexfon: {
      ...emptyForm.nexfon,
      enabled: config.nexfon?.enabled === true,
      sipDomain: asText(config.nexfon?.sipDomain),
      transport: config.nexfon?.transport ?? emptyForm.nexfon.transport,
      port: asText(config.nexfon?.port, emptyForm.nexfon.port),
      localPort: asText(config.nexfon?.localPort, emptyForm.nexfon.localPort),
      username: asText(config.nexfon?.username),
      callerId: asText(config.nexfon?.callerId),
      outboundPrefix: asText(config.nexfon?.outboundPrefix),
      extension: asText(config.nexfon?.extension),
      endpointName: asText(config.nexfon?.endpointName, emptyForm.nexfon.endpointName),
      directOutbound: config.nexfon?.directOutbound === true,
      codecs: asText(config.nexfon?.codecs, emptyForm.nexfon.codecs),
      dtmfMode: config.nexfon?.dtmfMode ?? emptyForm.nexfon.dtmfMode,
      displayName: asText(config.nexfon?.displayName),
      registrationExpirySeconds: asText(
        config.nexfon?.registrationExpirySeconds,
        emptyForm.nexfon.registrationExpirySeconds,
      ),
    },
    faratamas: {
      ...emptyForm.faratamas,
      enabled: config.faratamas?.enabled === true,
      baseUrl: asText(config.faratamas?.baseUrl, emptyForm.faratamas.baseUrl),
      from: asText(config.faratamas?.from),
      timeoutMs: asText(config.faratamas?.timeoutMs, emptyForm.faratamas.timeoutMs),
    },
  };
}

export function numberOrUndefined(value: string) {
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

export function VoiceConfigurationFields({
  form,
  safeConfig,
  update,
}: {
  form: VoiceConfigForm;
  safeConfig: SafeConfig;
  update: UpdateVoiceConfig;
}) {
  return (
    <Stack spacing={2}>
      <AsteriskFields form={form} safeConfig={safeConfig} update={update} />
      <NexfonFields form={form} safeConfig={safeConfig} update={update} />
      <FaratamasFields form={form} safeConfig={safeConfig} update={update} />
    </Stack>
  );
}

function AsteriskFields({ form, safeConfig, update }: Props) {
  return (
    <Section title="اتصال Asterisk / ARI">
      <TextField
        label="آدرس ARI"
        value={form.asterisk.baseUrl}
        onChange={(e) => update('asterisk', { baseUrl: e.target.value })}
        placeholder="http://127.0.0.1:8088/ari"
        inputProps={{ dir: 'ltr' }}
        fullWidth
      />
      <TextField
        label="نام کاربری ARI"
        value={form.asterisk.username}
        onChange={(e) => update('asterisk', { username: e.target.value })}
        inputProps={{ dir: 'ltr' }}
        fullWidth
      />
      <SecretField
        label="رمز ARI جدید"
        configured={safeConfig.asterisk?.passwordConfigured === true}
        value={form.asterisk.password}
        onChange={(value) => update('asterisk', { password: value })}
      />
      <TextField
        label="نام application"
        value={form.asterisk.application}
        onChange={(e) => update('asterisk', { application: e.target.value })}
        inputProps={{ dir: 'ltr' }}
        fullWidth
      />
      <TextField
        label="timeout (ms)"
        type="number"
        value={form.asterisk.timeoutMs}
        onChange={(e) => update('asterisk', { timeoutMs: e.target.value })}
        inputProps={{ min: 1000, max: 30000, dir: 'ltr' }}
      />
      <FormControlLabel
        control={
          <Checkbox
            checked={form.asterisk.allowInsecureLocal}
            onChange={(e) => update('asterisk', { allowInsecureLocal: e.target.checked })}
          />
        }
        label="HTTP فقط برای ARI محلی (در production خاموش باشد)"
      />
      <TextField
        label="کدک‌های صوتی"
        value={form.nexfon.codecs}
        onChange={(e) => update('nexfon', { codecs: e.target.value })}
        inputProps={{ dir: 'ltr' }}
        helperText="فقط کدک‌های تأییدشدهٔ Nexfon را وارد کنید؛ پیش‌فرض alaw,ulaw است."
        fullWidth
      />
      <TextField
        select
        label="حالت DTMF"
        value={form.nexfon.dtmfMode}
        onChange={(e) =>
          update('nexfon', { dtmfMode: e.target.value as VoiceConfigForm['nexfon']['dtmfMode'] })
        }
      >
        {['rfc4733', 'inband', 'info'].map((value) => (
          <MenuItem key={value} value={value}>
            {value}
          </MenuItem>
        ))}
      </TextField>
    </Section>
  );
}

function NexfonFields({ form, safeConfig, update }: Props) {
  return (
    <Section title="حساب SIP / Nexfon">
      <FormControlLabel
        control={
          <Checkbox
            checked={form.nexfon.enabled}
            onChange={(e) => update('nexfon', { enabled: e.target.checked })}
          />
        }
        label="حساب SIP فعال باشد"
      />
      <TextField
        label="دامنه SIP"
        value={form.nexfon.sipDomain}
        onChange={(e) => update('nexfon', { sipDomain: e.target.value })}
        inputProps={{ dir: 'ltr' }}
        fullWidth
      />
      <TextField
        select
        label="Transport"
        value={form.nexfon.transport}
        onChange={(e) =>
          update('nexfon', { transport: e.target.value as VoiceConfigForm['nexfon']['transport'] })
        }
      >
        {['udp', 'tcp', 'tls', 'ws', 'wss'].map((value) => (
          <MenuItem key={value} value={value}>
            {value.toUpperCase()}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        label="پورت SIP"
        type="number"
        value={form.nexfon.port}
        onChange={(e) => update('nexfon', { port: e.target.value })}
        inputProps={{ min: 1, max: 65535, dir: 'ltr' }}
      />
      <TextField
        label="پورت محلی PJSIP"
        type="number"
        value={form.nexfon.localPort}
        onChange={(e) => update('nexfon', { localPort: e.target.value })}
        inputProps={{ min: 1, max: 65535, dir: 'ltr' }}
        helperText="پورت مقصد SIP جدا از پورت محلی Asterisk است؛ در صورت فعال‌بودن chan_sip معمولاً 5062 استفاده می‌شود."
      />
      <TextField
        label="نام کاربری SIP"
        value={form.nexfon.username}
        onChange={(e) => update('nexfon', { username: e.target.value })}
        inputProps={{ dir: 'ltr' }}
      />
      <SecretField
        label="رمز SIP جدید"
        configured={safeConfig.nexfon?.passwordConfigured === true}
        value={form.nexfon.password}
        onChange={(value) => update('nexfon', { password: value })}
      />
      <TextField
        label="داخلی"
        value={form.nexfon.extension}
        onChange={(e) => update('nexfon', { extension: e.target.value })}
        inputProps={{ dir: 'ltr' }}
      />
      <TextField
        label="نام endpoint در Asterisk"
        value={form.nexfon.endpointName}
        onChange={(e) => update('nexfon', { endpointName: e.target.value })}
        inputProps={{ dir: 'ltr' }}
        helperText="باید با endpoint ساخته‌شده در PJSIP یکسان باشد؛ مقدار پیش‌فرض nexfon-outbound است."
        fullWidth
      />
      <FormControlLabel
        control={
          <Checkbox
            checked={form.nexfon.directOutbound}
            onChange={(e) => update('nexfon', { directOutbound: e.target.checked })}
          />
        }
        label="تماس مستقیم از trunk (بدون داخلی ثبت‌شده)"
      />
      <TextField
        label="نام نمایشی داخلی"
        value={form.nexfon.displayName}
        onChange={(e) => update('nexfon', { displayName: e.target.value })}
        fullWidth
      />
      <TextField
        label="Caller ID"
        value={form.nexfon.callerId}
        onChange={(e) => update('nexfon', { callerId: e.target.value })}
        inputProps={{ dir: 'ltr' }}
      />
      <TextField
        label="پیش‌شماره خروجی"
        value={form.nexfon.outboundPrefix}
        onChange={(e) => update('nexfon', { outboundPrefix: e.target.value })}
        inputProps={{ dir: 'ltr' }}
      />
      <TextField
        label="انقضای registration (ثانیه)"
        type="number"
        value={form.nexfon.registrationExpirySeconds}
        onChange={(e) => update('nexfon', { registrationExpirySeconds: e.target.value })}
        inputProps={{ min: 60, max: 86400, dir: 'ltr' }}
      />
    </Section>
  );
}

function FaratamasFields({ form, safeConfig, update }: Props) {
  return (
    <Section title="فراتماس">
      <FormControlLabel
        control={
          <Checkbox
            checked={form.faratamas.enabled}
            onChange={(e) => update('faratamas', { enabled: e.target.checked })}
          />
        }
        label="فراتماس فعال باشد"
      />
      <TextField
        label="آدرس API"
        value={form.faratamas.baseUrl}
        onChange={(e) => update('faratamas', { baseUrl: e.target.value })}
        inputProps={{ dir: 'ltr' }}
        fullWidth
      />
      <SecretField
        label="API key جدید"
        configured={safeConfig.faratamas?.apiKeyConfigured === true}
        value={form.faratamas.apiKey}
        onChange={(value) => update('faratamas', { apiKey: value })}
      />
      <SecretField
        label="Webhook secret جدید"
        configured={safeConfig.faratamas?.webhookSecretConfigured === true}
        value={form.faratamas.webhookSecret}
        onChange={(value) => update('faratamas', { webhookSecret: value })}
      />
      <TextField
        label="شماره/شناسه مبدأ"
        value={form.faratamas.from}
        onChange={(e) => update('faratamas', { from: e.target.value })}
        inputProps={{ dir: 'ltr' }}
      />
      <TextField
        label="timeout (ms)"
        type="number"
        value={form.faratamas.timeoutMs}
        onChange={(e) => update('faratamas', { timeoutMs: e.target.value })}
        inputProps={{ min: 1000, max: 30000, dir: 'ltr' }}
      />
    </Section>
  );
}

type Props = { form: VoiceConfigForm; safeConfig: SafeConfig; update: UpdateVoiceConfig };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack spacing={1.25} sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}>
      <Typography fontWeight={800}>{title}</Typography>
      <Grid container spacing={1.25}>
        {children}
      </Grid>
    </Stack>
  );
}

function SecretField({
  label,
  configured,
  value,
  onChange,
}: {
  label: string;
  configured: boolean;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Stack spacing={0.5} sx={{ gridColumn: { xs: 'span 12', md: 'span 6' } }}>
      <TextField
        fullWidth
        type="password"
        label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete="new-password"
        inputProps={{ dir: 'ltr' }}
        helperText="مقدار فعلی نمایش داده نمی‌شود؛ فقط در صورت تغییر وارد کنید."
      />
      {configured ? (
        <Chip
          size="small"
          color="success"
          label="مقدار قبلی تنظیم شده است"
          sx={{ alignSelf: 'flex-start' }}
        />
      ) : null}
    </Stack>
  );
}
