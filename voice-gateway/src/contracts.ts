export const CALL_STATES = [
  "created",
  "queued",
  "initiating",
  "dialing_agent",
  "agent_ringing",
  "dialing_customer",
  "customer_ringing",
  "connected",
  "held",
  "transferring",
  "ended",
  "missed",
  "voicemail",
  "failed",
  "canceled",
  "unknown",
  "pending_reconciliation",
] as const;

export type CallState = (typeof CALL_STATES)[number];

export const RECORDING_STATES = [
  "disabled",
  "pending",
  "available",
  "failed",
  "expired",
] as const;
export type RecordingState = (typeof RECORDING_STATES)[number];

export const ERROR_CODES = [
  "VOICE_DISABLED",
  "NO_AGENT_ENDPOINT",
  "INVALID_PHONE",
  "PBX_UNAVAILABLE",
  "PROVIDER_AUTH_FAILED",
  "PROVIDER_TIMEOUT",
  "PROVIDER_RATE_LIMIT",
  "PROVIDER_VALIDATION",
  "PROVIDER_HTTP",
  "PROVIDER_RESPONSE_INVALID",
  "PROVIDER_UNSUPPORTED",
  "DUPLICATE_OPERATION",
  "CALL_FAILED",
  "RECORDING_UNAVAILABLE",
] as const;

export type VoiceErrorCode = (typeof ERROR_CODES)[number];

export interface AgentRecord {
  siteKey: string;
  agentId: string;
  label: string;
  enabled: boolean;
  encryptedDestination: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CallRecord {
  id: string;
  siteKey: string;
  provider?: "faratamas" | "asterisk";
  operationId: string;
  idempotencyKey: string;
  agentId: string;
  customerPhoneMasked: string;
  customerPhoneHash?: string;
  gatewayCallId?: string;
  providerCallId?: string;
  state: CallState;
  recordingState: RecordingState;
  recordingKey?: string;
  createdAt: Date;
  updatedAt: Date;
  startedAt?: Date;
  connectedAt?: Date;
  endedAt?: Date;
  durationSeconds?: number;
  attempts: number;
  errorCode?: VoiceErrorCode;
  errorMessage?: string;
  lastEventId?: string;
}

export interface NewCallRecord {
  siteKey: string;
  provider?: "faratamas" | "asterisk";
  operationId: string;
  idempotencyKey: string;
  agentId: string;
  customerPhoneMasked: string;
  customerPhoneHash?: string;
  recordingState: RecordingState;
}

export function isCallState(value: unknown): value is CallState {
  return (
    typeof value === "string" &&
    (CALL_STATES as readonly string[]).includes(value)
  );
}

export function isRecordingState(value: unknown): value is RecordingState {
  return (
    typeof value === "string" &&
    (RECORDING_STATES as readonly string[]).includes(value)
  );
}

export function normalizeIranPhoneNumber(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const normalizedDigits = value
    .trim()
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[\s()-]/g, "");
  const national = normalizedDigits.replace(/^\+98/, "0").replace(/^0098/, "0");
  return /^09\d{9}$/.test(national) ? national : undefined;
}

export function maskPhoneNumber(phone: string): string {
  return phone.length === 11
    ? `${phone.slice(0, 4)}******${phone.slice(-2)}`
    : "********";
}

export function isTerminalState(state: CallState): boolean {
  return (
    state === "ended" ||
    state === "failed" ||
    state === "canceled" ||
    state === "missed" ||
    state === "voicemail"
  );
}

export function redact(value: unknown): string {
  const source =
    value instanceof Error ? value.message : String(value ?? "خطای نامشخص");
  return source
    .replace(
      /(?:password|secret|token|api[_-]?key|authority)\s*[=:]\s*[^\s,;]+/gi,
      "$1=[REDACTED]",
    )
    .replace(/\b(?:\+?98|0098)?09\d{9}\b/g, "[PHONE_REDACTED]")
    .slice(0, 500);
}
