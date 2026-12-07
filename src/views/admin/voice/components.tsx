'use client';

import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';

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

export function isActive(state: string) {
  return !['ended', 'failed', 'canceled', 'missed', 'voicemail'].includes(state);
}

type ProviderReadinessCardProps = {
  providers: VoiceProviderReadiness[];
  capabilities: VoiceCapability[];
};

export function ProviderReadinessCard({ providers, capabilities }: ProviderReadinessCardProps) {
  return (
    <Card>
      <CardContent>
        <Stack spacing={1.5}>
          <Typography variant="h6">آمادگی providerها</Typography>
          <Stack direction="row" gap={1} flexWrap="wrap">
            {providers.length === 0 ? (
              <Chip label="provider تنظیم نشده" color="warning" />
            ) : (
              providers.map((item) => (
                <Chip
                  key={item.provider}
                  label={`${item.provider === 'faratamas' ? 'فراتماس' : 'Asterisk'}: ${item.ready ? 'آماده' : readinessCodeLabels[item.code ?? ''] || item.code || 'آماده نیست'}`}
                  color={item.ready ? 'success' : 'warning'}
                />
              ))
            )}
          </Stack>
          <Typography variant="body2" color="text.secondary">
            قابلیت‌های provider انتخاب‌شده:{' '}
            {capabilities.length
              ? capabilities.map((item) => capabilityLabels[item] || item).join('، ')
              : 'نامشخص'}
          </Typography>
        </Stack>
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
    <Card>
      <CardContent>
        <Stack spacing={2}>
          <Typography variant="h6">تماس خروجی</Typography>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
            <TextField
              select
              label="provider"
              value={provider}
              onChange={(event) => onProviderChange(event.target.value as VoiceProvider)}
              sx={{ minWidth: 190 }}
            >
              <MenuItem value="faratamas">فراتماس</MenuItem>
              <MenuItem value="asterisk">Asterisk / Nexfon</MenuItem>
            </TextField>
            <TextField
              select
              label="داخلی / agent"
              value={agentId}
              onChange={(event) => onAgentChange(event.target.value)}
              sx={{ minWidth: 220 }}
            >
              <MenuItem value="">provider مدیریت می‌کند</MenuItem>
              {agents
                .filter((agent) => agent.enabled)
                .map((agent) => (
                  <MenuItem key={agent.agentId} value={agent.agentId}>
                    {agent.label}
                  </MenuItem>
                ))}
            </TextField>
            <TextField
              label="شماره موبایل مشتری"
              value={customerNumber}
              onChange={(event) => onCustomerNumberChange(event.target.value)}
              inputMode="tel"
              placeholder="09xxxxxxxxx"
              fullWidth
            />
          </Stack>
          <Button
            variant="contained"
            onClick={onStartCall}
            disabled={!canCall || !customerNumber.trim()}
            sx={{ alignSelf: 'flex-start', minHeight: 44 }}
          >
            {calling ? (
              <CircularProgress size={20} color="inherit" />
            ) : (
              `برقراری تماس با ${providerName}`
            )}
          </Button>
          {unavailableReason && (
            <Typography variant="caption" color="text.secondary">
              {unavailableReason}
            </Typography>
          )}
        </Stack>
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
    <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 1.5 }}>
      <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" gap={1}>
        <Box>
          <Typography fontWeight={700}>
            {call.provider === 'faratamas'
              ? 'فراتماس'
              : call.provider === 'asterisk'
                ? 'Asterisk'
                : 'provider نامشخص'}{' '}
            · {call.callId}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            عملیات: {call.operationId || 'نامشخص'} · شناسه provider:{' '}
            {call.providerCallId || 'دریافت نشده'}
          </Typography>
        </Box>
        <Chip color={callColor(call.state)} label={stateLabels[call.state] || 'نامشخص'} />
      </Stack>
      <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 1 }}>
        {capabilities.includes('cancel') && isActive(call.state) && (
          <Button size="small" onClick={() => onAction(call.callId, 'cancel')}>
            لغو
          </Button>
        )}
        {capabilities.includes('hold') && call.state === 'connected' && (
          <Button size="small" onClick={() => onAction(call.callId, 'hold')}>
            hold
          </Button>
        )}
        {capabilities.includes('resume') && call.state === 'held' && (
          <Button size="small" onClick={() => onAction(call.callId, 'resume')}>
            ادامه
          </Button>
        )}
        {capabilities.includes('mute') && call.state === 'connected' && (
          <Button size="small" onClick={() => onAction(call.callId, 'mute')}>
            mute
          </Button>
        )}
        {call.state === 'pending_reconciliation' && (
          <Button size="small" onClick={() => onReconcile(call.callId)}>
            بررسی مجدد
          </Button>
        )}
        {call.recordingState === 'available' && (
          <Button
            size="small"
            component="a"
            href={`/api/admin/voice/calls/${encodeURIComponent(call.callId)}/recording`}
            target="_blank"
            rel="noreferrer"
          >
            پخش ضبط
          </Button>
        )}
      </Stack>
    </Box>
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
    <Card>
      <CardContent>
        <Stack spacing={1.5}>
          <Typography variant="h6">آخرین تماس‌ها</Typography>
          <Divider />
          {loading && calls.length === 0 ? (
            <CircularProgress size={24} />
          ) : calls.length === 0 ? (
            <Typography color="text.secondary">تماسی برای نمایش نیست.</Typography>
          ) : (
            calls.map((call) => (
              <CallItem
                key={call.callId}
                call={call}
                onAction={onAction}
                onReconcile={onReconcile}
              />
            ))
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
