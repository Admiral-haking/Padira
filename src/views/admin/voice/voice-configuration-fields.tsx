'use client';

import { useId, type ReactNode } from 'react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';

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

type Props = { form: VoiceConfigForm; safeConfig: SafeConfig; update: UpdateVoiceConfig };

export function VoiceConfigurationFields({ form, safeConfig, update }: Props) {
  return (
    <div className="space-y-4">
      <AsteriskFields form={form} safeConfig={safeConfig} update={update} />
      <NexfonFields form={form} safeConfig={safeConfig} update={update} />
      <FaratamasFields form={form} safeConfig={safeConfig} update={update} />
    </div>
  );
}

function AsteriskFields({ form, safeConfig, update }: Props) {
  return (
    <Section title="اتصال Asterisk / ARI">
      <VoiceTextField
        label="آدرس ARI"
        value={form.asterisk.baseUrl}
        onChange={(value) => update('asterisk', { baseUrl: value })}
        placeholder="http://127.0.0.1:8088/ari"
        dir="ltr"
        wide
      />
      <VoiceTextField
        label="نام کاربری ARI"
        value={form.asterisk.username}
        onChange={(value) => update('asterisk', { username: value })}
        dir="ltr"
      />
      <SecretField
        label="رمز ARI جدید"
        configured={safeConfig.asterisk?.passwordConfigured === true}
        value={form.asterisk.password}
        onChange={(value) => update('asterisk', { password: value })}
      />
      <VoiceTextField
        label="نام application"
        value={form.asterisk.application}
        onChange={(value) => update('asterisk', { application: value })}
        dir="ltr"
      />
      <VoiceTextField
        label="timeout (ms)"
        type="number"
        value={form.asterisk.timeoutMs}
        onChange={(value) => update('asterisk', { timeoutMs: value })}
        min={1000}
        max={30000}
        dir="ltr"
      />
      <VoiceToggleField
        label="HTTP فقط برای ARI محلی (در production خاموش باشد)"
        checked={form.asterisk.allowInsecureLocal}
        onCheckedChange={(checked) => update('asterisk', { allowInsecureLocal: checked })}
        wide
      />
      <VoiceTextField
        label="کدک‌های صوتی"
        value={form.nexfon.codecs}
        onChange={(value) => update('nexfon', { codecs: value })}
        dir="ltr"
        helperText="فقط کدک‌های تأییدشدهٔ Nexfon را وارد کنید؛ پیش‌فرض alaw,ulaw است."
      />
      <VoiceSelectField
        label="حالت DTMF"
        value={form.nexfon.dtmfMode}
        onValueChange={(value) =>
          update('nexfon', { dtmfMode: value as VoiceConfigForm['nexfon']['dtmfMode'] })
        }
        options={['rfc4733', 'inband', 'info'].map((value) => ({ value, label: value }))}
      />
    </Section>
  );
}

function NexfonFields({ form, safeConfig, update }: Props) {
  return (
    <Section title="حساب SIP / Nexfon">
      <VoiceToggleField
        label="حساب SIP فعال باشد"
        checked={form.nexfon.enabled}
        onCheckedChange={(checked) => update('nexfon', { enabled: checked })}
        wide
      />
      <VoiceTextField
        label="دامنه SIP"
        value={form.nexfon.sipDomain}
        onChange={(value) => update('nexfon', { sipDomain: value })}
        dir="ltr"
        wide
      />
      <VoiceSelectField
        label="Transport"
        value={form.nexfon.transport}
        onValueChange={(value) =>
          update('nexfon', { transport: value as VoiceConfigForm['nexfon']['transport'] })
        }
        options={['udp', 'tcp', 'tls', 'ws', 'wss'].map((value) => ({
          value,
          label: value.toUpperCase(),
        }))}
      />
      <VoiceTextField
        label="پورت SIP"
        type="number"
        value={form.nexfon.port}
        onChange={(value) => update('nexfon', { port: value })}
        min={1}
        max={65535}
        dir="ltr"
      />
      <VoiceTextField
        label="پورت محلی PJSIP"
        type="number"
        value={form.nexfon.localPort}
        onChange={(value) => update('nexfon', { localPort: value })}
        min={1}
        max={65535}
        dir="ltr"
        helperText="پورت مقصد SIP جدا از پورت محلی Asterisk است؛ در صورت فعال‌بودن chan_sip معمولاً 5062 استفاده می‌شود."
      />
      <VoiceTextField
        label="نام کاربری SIP"
        value={form.nexfon.username}
        onChange={(value) => update('nexfon', { username: value })}
        dir="ltr"
      />
      <SecretField
        label="رمز SIP جدید"
        configured={safeConfig.nexfon?.passwordConfigured === true}
        value={form.nexfon.password}
        onChange={(value) => update('nexfon', { password: value })}
      />
      <VoiceTextField
        label="داخلی"
        value={form.nexfon.extension}
        onChange={(value) => update('nexfon', { extension: value })}
        dir="ltr"
      />
      <VoiceTextField
        label="نام endpoint در Asterisk"
        value={form.nexfon.endpointName}
        onChange={(value) => update('nexfon', { endpointName: value })}
        dir="ltr"
        helperText="باید با endpoint ساخته‌شده در PJSIP یکسان باشد؛ مقدار پیش‌فرض nexfon-outbound است."
        wide
      />
      <VoiceToggleField
        label="تماس مستقیم از trunk (بدون داخلی ثبت‌شده)"
        checked={form.nexfon.directOutbound}
        onCheckedChange={(checked) => update('nexfon', { directOutbound: checked })}
        wide
      />
      <VoiceTextField
        label="نام نمایشی داخلی"
        value={form.nexfon.displayName}
        onChange={(value) => update('nexfon', { displayName: value })}
      />
      <VoiceTextField
        label="Caller ID"
        value={form.nexfon.callerId}
        onChange={(value) => update('nexfon', { callerId: value })}
        dir="ltr"
      />
      <VoiceTextField
        label="پیش‌شماره خروجی"
        value={form.nexfon.outboundPrefix}
        onChange={(value) => update('nexfon', { outboundPrefix: value })}
        dir="ltr"
      />
      <VoiceTextField
        label="انقضای registration (ثانیه)"
        type="number"
        value={form.nexfon.registrationExpirySeconds}
        onChange={(value) => update('nexfon', { registrationExpirySeconds: value })}
        min={60}
        max={86400}
        dir="ltr"
      />
    </Section>
  );
}

function FaratamasFields({ form, safeConfig, update }: Props) {
  return (
    <Section title="فراتماس">
      <VoiceToggleField
        label="فراتماس فعال باشد"
        checked={form.faratamas.enabled}
        onCheckedChange={(checked) => update('faratamas', { enabled: checked })}
        wide
      />
      <VoiceTextField
        label="آدرس API"
        value={form.faratamas.baseUrl}
        onChange={(value) => update('faratamas', { baseUrl: value })}
        dir="ltr"
        wide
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
      <VoiceTextField
        label="شماره/شناسه مبدأ"
        value={form.faratamas.from}
        onChange={(value) => update('faratamas', { from: value })}
        dir="ltr"
      />
      <VoiceTextField
        label="timeout (ms)"
        type="number"
        value={form.faratamas.timeoutMs}
        onChange={(value) => update('faratamas', { timeoutMs: value })}
        min={1000}
        max={30000}
        dir="ltr"
      />
    </Section>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="gap-0 rounded-xl border-border p-0 shadow-none">
      <CardHeader className="border-b px-4 py-4 sm:px-5">
        <CardTitle className="text-base font-bold">{title}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">{children}</CardContent>
    </Card>
  );
}

function VoiceTextField({
  label,
  value,
  onChange,
  placeholder,
  helperText,
  type = 'text',
  min,
  max,
  dir,
  wide = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  helperText?: string;
  type?: 'text' | 'number';
  min?: number;
  max?: number;
  dir?: 'ltr' | 'rtl';
  wide?: boolean;
}) {
  const id = useId();
  return (
    <div className={`min-w-0 space-y-2 ${wide ? 'sm:col-span-2' : ''}`}>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        min={min}
        max={max}
        dir={dir}
      />
      {helperText ? <p className="text-xs leading-6 text-muted-foreground">{helperText}</p> : null}
    </div>
  );
}

function VoiceSelectField({
  label,
  value,
  onValueChange,
  options,
}: {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  const id = useId();
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={onValueChange}>
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function VoiceToggleField({
  label,
  checked,
  onCheckedChange,
  wide = false,
}: {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  wide?: boolean;
}) {
  const id = useId();
  return (
    <div
      className={`flex min-h-12 items-center justify-between gap-4 rounded-lg border bg-background px-3 py-2 ${wide ? 'sm:col-span-2' : ''}`}
    >
      <Label htmlFor={id} className="cursor-pointer leading-6">
        {label}
      </Label>
      <Switch id={id} checked={checked} onChange={(event) => onCheckedChange(event.target.checked)} />
    </div>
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
  const id = useId();
  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="password"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete="new-password"
        dir="ltr"
      />
      <p className="text-xs leading-6 text-muted-foreground">
        مقدار فعلی نمایش داده نمی‌شود؛ فقط در صورت تغییر وارد کنید.
      </p>
      {configured ? (
        <Badge variant="outline" className="border-success/40 text-success">
          مقدار قبلی تنظیم شده است
        </Badge>
      ) : null}
    </div>
  );
}
