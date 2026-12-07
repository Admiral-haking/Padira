export type VoiceProvider = 'faratamas' | 'asterisk';

export type VoiceCapability =
  | 'originate'
  | 'cancel'
  | 'history'
  | 'live_calls'
  | 'recording'
  | 'extensions'
  | 'voice_messages'
  | 'hold'
  | 'resume'
  | 'mute'
  | 'transfer'
  | 'dtmf'
  | 'inbound'
  | 'queues'
  | 'ivr'
  | 'webrtc';

export type VoiceCallState =
  | 'created'
  | 'queued'
  | 'initiating'
  | 'dialing_agent'
  | 'agent_ringing'
  | 'dialing_customer'
  | 'customer_ringing'
  | 'connected'
  | 'held'
  | 'transferring'
  | 'ended'
  | 'missed'
  | 'voicemail'
  | 'failed'
  | 'canceled'
  | 'pending_reconciliation'
  | 'unknown';

export interface VoiceProviderReadiness {
  provider: VoiceProvider;
  ready: boolean;
  code?: string;
  capabilities?: VoiceCapability[];
  details?: Record<string, string | number | boolean>;
}

export interface VoiceReadiness {
  ok: boolean;
  code?: string;
  providers?: Record<string, VoiceProviderReadiness>;
}

export interface VoiceAgent {
  agentId: string;
  label: string;
  enabled: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface VoiceCall {
  callId: string;
  gatewayCallId?: string;
  provider?: VoiceProvider;
  providerCallId?: string;
  operationId?: string;
  state: VoiceCallState;
  recording?: string;
  recordingState?: string;
  startedAt?: string;
  connectedAt?: string;
  endedAt?: string;
  durationSeconds?: number;
  errorCode?: string;
  errorMessage?: string;
  capabilities?: VoiceCapability[];
}

export interface VoiceListResponse<T> {
  ok?: boolean;
  items?: T[];
  error?: string;
  code?: string;
  retryable?: boolean;
}

export function normalizeIranPhoneNumber(value: string): string | undefined {
  const digits = value
    .trim()
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[\s()\-]/g, '');
  const national = digits.replace(/^\+98/, '0').replace(/^0098/, '0');
  return /^09\d{9}$/.test(national) ? national : undefined;
}

export function voiceGatewayConfigStatus() {
  const enabled = process.env.VOICE_GATEWAY_ENABLED !== 'false';
  return {
    enabled,
    configured:
      enabled &&
      Boolean(
        process.env.VOICE_GATEWAY_URL?.trim() && process.env.VOICE_GATEWAY_SHARED_SECRET?.trim(),
      ),
    siteKey: process.env.VOICE_GATEWAY_SITE_KEY?.trim() || 'padira',
    baseUrl: process.env.VOICE_GATEWAY_URL?.trim() || null,
  };
}
