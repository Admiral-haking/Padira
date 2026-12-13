'use client';

import { LoaderCircle } from 'lucide-react';
import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import type {
  VoiceAgent,
  VoiceCall,
  VoiceCapability,
  VoiceProvider,
  VoiceProviderReadiness,
} from '@/services/voice-gateway/contracts';

export const stateLabels: Record<string, string> = {
  created: 'ایجادشده',
  queued: 'در صف',
  initiating: 'در حال شروع',
  dialing_agent: 'تماس با اپراتور',
  agent_ringing: 'زنگ اپراتور',
  dialing_customer: 'تماس با مشتری',
  customer_ringing: 'زنگ مشتری',
  connected: 'متصل',
  held: 'در انتظار',
  transferring: 'در حال انتقال',
  ended: 'پایان‌یافته',
  missed: 'بی‌پاسخ',
  voicemail: 'پیام صوتی',
  failed: 'ناموفق',
  canceled: 'لغوشده',
  pending_reconciliation: 'نیازمند بررسی مجدد',
  unknown: 'نامشخص',
};

const capabilityLabels: Record<string, string> = {
  originate: 'تماس خروجی',
  cancel: 'لغو',
  history: 'تاریخچه',
  live_calls: 'تماس زنده',
  recording: 'ضبط',
  extensions: 'داخلی‌ها',
  voice_messages: 'پیام صوتی',
  hold: 'hold',
  resume: 'resume',
  mute: 'mute',
  transfer: 'انتقال',
  dtmf: 'DTMF',
  inbound: 'ورودی',
  queues: 'صف',
  ivr: 'IVR',
  webrtc: 'WebRTC',
};

const readinessCodeLabels: Record<string, string> = {
  ARI_UNAVAILABLE: 'ARI در دسترس نیست',
  ARI_AUTH_FAILED: 'احراز هویت ARI ناموفق است',
  SIP_ENDPOINT_NOT_CONFIGURED: 'endpoint PJSIP تنظیم نشده',
  SIP_ENDPOINT_UNAVAILABLE: 'endpoint PJSIP ساخته نشده',
  SIP_ENDPOINT_AUTH_FAILED: 'احراز هویت PJSIP ناموفق است',
  SIP_ENDPOINT_TIMEOUT: 'پاسخ PJSIP دیر رسید',
  SIP_ENDPOINT_OFFLINE: 'endpoint PJSIP آفلاین است',
};

export function callColor(state: string): 'success' | 'error' | 'warning' | 'default' {
  if (state === 'connected' || state === 'ended') return 'success';
  if (state === 'failed' || state === 'canceled' || state === 'missed') return 'error';
  if (state === 'pending_reconciliation') return 'warning';
  return 'default';
}

function callBadgeClass(state: string) {
  const color = callColor(state);
  if (color === 'success') return 'border-success/40 text-success';
  if (color === 'error') return 'border-destructive/40 text-destructive';
  if (color === 'warning') return 'border-warning/40 text-warning-foreground';
  return 'text-muted-foreground';
}

export function isActive(state: string) {
  return !['ended', 'failed', 'canceled', 'missed', 'voicemail'].includes(state);
}

type ProviderReadinessCardProps = {
  providers: VoiceProviderReadiness[];
  capabilities: VoiceCapability[];
};

export function ProviderReadinessCard({ providers, capabilities }: ProviderReadinessCardProps) {
  return (
    <Card className="gap-0 rounded-xl border-border p-0 shadow-none">
      <CardContent className="space-y-4 p-4 sm:p-5">
        <CardTitle className="text-base font-bold">آمادگی providerها</CardTitle>
        <div className="flex flex-wrap gap-2">
          {providers.length === 0 ? (
            <Badge variant="outline" className="border-warning/40 text-warning-foreground">
              provider تنظیم نشده
            </Badge>
          ) : (
            providers.map((item) => (
              <Badge
                key={item.provider}
                variant="outline"
                className={
                  item.ready
                    ? 'border-success/40 text-success'
                    : 'border-warning/40 text-warning-foreground'
                }
              >
                {item.provider === 'faratamas' ? 'فراتماس' : 'Asterisk'}:{' '}
                {item.ready
                  ? 'آماده'
                  : readinessCodeLabels[item.code ?? ''] || item.code || 'آماده نیست'}
              </Badge>
            ))
          )}
        </div>
        <p className="text-sm leading-7 text-muted-foreground">
          قابلیت‌های provider انتخاب‌شده:{' '}
          {capabilities.length
            ? capabilities.map((item) => capabilityLabels[item] || item).join('، ')
            : 'نامشخص'}
        </p>
      </CardContent>
    </Card>
  );
}

type OutboundCallCardProps = {
  provider: VoiceProvider;
  providerName: string;
  agents: VoiceAgent[];
  customerNumber: string;
  agentId: string;
  calling: boolean;
  canCall: boolean;
  unavailableReason: string;
  onCustomerNumberChange: (value: string) => void;
  onAgentChange: (value: string) => void;
  onProviderChange: (value: VoiceProvider) => void;
  onStartCall: () => void;
};

const PROVIDER_MANAGED_AGENT = '__provider_managed__';

export function OutboundCallCard({
  provider,
  providerName,
  agents,
  customerNumber,
  agentId,
  calling,
  canCall,
  unavailableReason,
  onCustomerNumberChange,
  onAgentChange,
  onProviderChange,
  onStartCall,
}: OutboundCallCardProps) {
  return (
    <Card className="gap-0 rounded-xl border-border p-0 shadow-none">
      <CardContent className="space-y-4 p-4 sm:p-5">
        <CardTitle className="text-base font-bold">تماس خروجی</CardTitle>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="min-w-0 space-y-2">
            <Label htmlFor="voice-provider">provider</Label>
            <Select
              value={provider}
              onValueChange={(value) => onProviderChange(value as VoiceProvider)}
            >
              <SelectTrigger id="voice-provider">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="faratamas">فراتماس</SelectItem>
                <SelectItem value="asterisk">Asterisk / Nexfon</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="min-w-0 space-y-2">
            <Label htmlFor="voice-agent">داخلی / agent</Label>
            <Select
              value={agentId || PROVIDER_MANAGED_AGENT}
              onValueChange={(value) =>
                onAgentChange(value === PROVIDER_MANAGED_AGENT ? '' : value)
              }
            >
              <SelectTrigger id="voice-agent">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={PROVIDER_MANAGED_AGENT}>provider مدیریت می‌کند</SelectItem>
                {agents
                  .filter((agent) => agent.enabled)
                  .map((agent) => (
                    <SelectItem key={agent.agentId} value={agent.agentId}>
                      {agent.label}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>

          <div className="min-w-0 space-y-2">
            <Label htmlFor="voice-customer-number">شماره موبایل مشتری</Label>
            <Input
              id="voice-customer-number"
              type="tel"
              dir="ltr"
              value={customerNumber}
              onChange={(event) => onCustomerNumberChange(event.target.value)}
              inputMode="tel"
              placeholder="09xxxxxxxxx"
            />
          </div>
        </div>

        <Button type="button" onClick={onStartCall} disabled={!canCall || !customerNumber.trim()}>
          {calling ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : null}
          {calling ? 'در حال اتصال…' : `برقراری تماس با ${providerName}`}
        </Button>
        {unavailableReason ? (
          <p className="text-xs leading-6 text-muted-foreground">{unavailableReason}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}

type CallItemProps = {
  call: VoiceCall;
  onAction: (callId: string, action: string) => void;
  onReconcile: (callId: string) => void;
};

function CallItem({ call, onAction, onReconcile }: CallItemProps) {
  const capabilities = call.capabilities ?? [];
  return (
    <Card className="gap-3 rounded-xl border-border p-4 shadow-none">
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-start">
        <div className="min-w-0 space-y-1">
          <p className="break-all font-bold">
            {call.provider === 'faratamas'
              ? 'فراتماس'
              : call.provider === 'asterisk'
                ? 'Asterisk'
                : 'provider نامشخص'}{' '}
            · {call.callId}
          </p>
          <p className="break-all text-sm leading-6 text-muted-foreground">
            عملیات: {call.operationId || 'نامشخص'} · شناسه provider:{' '}
            {call.providerCallId || 'دریافت نشده'}
          </p>
        </div>
        <Badge variant="outline" className={callBadgeClass(call.state)}>
          {stateLabels[call.state] || 'نامشخص'}
        </Badge>
      </div>

      <div className="flex flex-wrap gap-2">
        {capabilities.includes('cancel') && isActive(call.state) ? (
          <Button type="button" size="sm" variant="outline" onClick={() => onAction(call.callId, 'cancel')}>
            لغو
          </Button>
        ) : null}
        {capabilities.includes('hold') && call.state === 'connected' ? (
          <Button type="button" size="sm" variant="outline" onClick={() => onAction(call.callId, 'hold')}>
            hold
          </Button>
        ) : null}
        {capabilities.includes('resume') && call.state === 'held' ? (
          <Button type="button" size="sm" variant="outline" onClick={() => onAction(call.callId, 'resume')}>
            ادامه
          </Button>
        ) : null}
        {capabilities.includes('mute') && call.state === 'connected' ? (
          <Button type="button" size="sm" variant="outline" onClick={() => onAction(call.callId, 'mute')}>
            mute
          </Button>
        ) : null}
        {call.state === 'pending_reconciliation' ? (
          <Button type="button" size="sm" variant="outline" onClick={() => onReconcile(call.callId)}>
            بررسی مجدد
          </Button>
        ) : null}
        {call.recordingState === 'available' ? (
          <Button asChild size="sm" variant="outline">
            <Link
              href={`/api/admin/voice/calls/${encodeURIComponent(call.callId)}/recording`}
              target="_blank"
              rel="noreferrer"
            >
              پخش ضبط
            </Link>
          </Button>
        ) : null}
      </div>
    </Card>
  );
}

type CallHistoryCardProps = {
  calls: VoiceCall[];
  loading: boolean;
  onAction: (callId: string, action: string) => void;
  onReconcile: (callId: string) => void;
};

export function CallHistoryCard({ calls, loading, onAction, onReconcile }: CallHistoryCardProps) {
  return (
    <Card className="gap-0 rounded-xl border-border p-0 shadow-none">
      <CardContent className="space-y-4 p-4 sm:p-5">
        <CardTitle className="text-base font-bold">آخرین تماس‌ها</CardTitle>
        <Separator />
        {loading && calls.length === 0 ? (
          <div role="status" className="grid min-h-28 place-items-center">
            <LoaderCircle aria-hidden="true" className="size-6 animate-spin text-primary" />
            <span className="sr-only">در حال بارگیری تماس‌ها</span>
          </div>
        ) : calls.length === 0 ? (
          <p className="text-sm text-muted-foreground">تماسی برای نمایش نیست.</p>
        ) : (
          <div className="space-y-3">
            {calls.map((call) => (
              <CallItem
                key={call.callId}
                call={call}
                onAction={onAction}
                onReconcile={onReconcile}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
