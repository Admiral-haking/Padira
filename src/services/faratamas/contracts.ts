import { createHmac, timingSafeEqual } from 'node:crypto';

export type FaratamasDirection = 'incoming' | 'outgoing' | 'internal' | 'unknown';
export type FaratamasCallStatus =
  | 'answered'
  | 'no_answer'
  | 'busy'
  | 'failed'
  | 'cancelled'
  | 'unknown';

export type FaratamasCallRecord = {
  providerCallId: string;
  callId?: string;
  phoneNumber?: string;
  direction: FaratamasDirection;
  status: FaratamasCallStatus;
  providerCallDate?: string;
  occurredAtUtc?: string;
  durationSeconds?: number;
  talkSeconds?: number;
  answered?: boolean;
  extensionNumber?: string;
  lineNumber?: string;
  lineCityCode?: string;
  lineLocalNumber?: string;
  source?: 'api' | 'webhook';
  hasRecording?: boolean;
};

const stringValue = (value: unknown): string | undefined => {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  const result = String(value).trim();
  return result || undefined;
};

const numberValue = (value: unknown): number | undefined => {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
};

const booleanValue = (value: unknown): boolean | undefined => {
  if (typeof value === 'boolean') return value;
  if (value === 1 || value === '1' || value === 'true') return true;
  if (value === 0 || value === '0' || value === 'false') return false;
  return undefined;
};

function directionValue(value: unknown): FaratamasDirection {
  if (value === 1 || String(value).toLowerCase() === 'incoming') return 'incoming';
  if (value === 2 || String(value).toLowerCase() === 'outgoing') return 'outgoing';
  if (value === 3 || String(value).toLowerCase() === 'internal') return 'internal';
  return 'unknown';
}

function statusValue(value: unknown): FaratamasCallStatus {
  const normalized = String(value).toLowerCase().replace(/[ -]/g, '_');
  if (value === 1 || normalized === 'answered') return 'answered';
  if (value === 2 || normalized === 'no_answer' || normalized === 'noanswer') return 'no_answer';
  if (value === 3 || normalized === 'busy') return 'busy';
  if (value === 4 || normalized === 'failed') return 'failed';
  if (value === 5 || normalized === 'cancelled' || normalized === 'canceled') return 'cancelled';
  return 'unknown';
}

export function normalizeFaratamasCall(input: Record<string, unknown>): FaratamasCallRecord {
  const providerCallId =
    stringValue(input.linkedId) ??
    stringValue(input.linked_id) ??
    stringValue(input.callId) ??
    stringValue(input.call_id) ??
    stringValue(input.id);
  if (!providerCallId) throw new Error('Faratamas call has no linkedId/callId');

  const answered = booleanValue(input.answered);
  const status = statusValue(input.status);
  return {
    providerCallId,
    callId: stringValue(input.callId) ?? stringValue(input.call_id),
    phoneNumber: stringValue(input.phoneNumber) ?? stringValue(input.phone_number),
    direction: directionValue(input.direction),
    status,
    providerCallDate: stringValue(input.callDate) ?? stringValue(input.call_date),
    occurredAtUtc: stringValue(input.occurredAtUtc) ?? stringValue(input.occurred_at_utc),
    durationSeconds: numberValue(input.durationSeconds ?? input.duration_seconds ?? input.duration),
    talkSeconds: numberValue(input.talkSeconds ?? input.talk_seconds ?? input.talkDuration),
    answered: answered ?? (status === 'answered' ? true : undefined),
    extensionNumber: stringValue(input.extensionNumber) ?? stringValue(input.extension_number),
    lineNumber: stringValue(input.lineNumber) ?? stringValue(input.line_number),
    lineCityCode: stringValue(input.lineCityCode) ?? stringValue(input.line_city_code),
    lineLocalNumber: stringValue(input.lineLocalNumber) ?? stringValue(input.line_local_number),
    source: input.source === 'webhook' ? 'webhook' : 'api',
    hasRecording: booleanValue(input.hasRecording ?? input.has_recording),
  };
}

export function parseFaratamasCallList(input: unknown): {
  items: FaratamasCallRecord[];
  totalCount: number;
} {
  const root = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const nested = (root.data && typeof root.data === 'object' ? root.data : {}) as Record<
    string,
    unknown
  >;
  const rawItems = root.items ?? root.results ?? nested.items ?? nested.results ?? root.data;
  const items = Array.isArray(rawItems)
    ? rawItems.flatMap((item) => {
        try {
          return item && typeof item === 'object'
            ? [normalizeFaratamasCall(item as Record<string, unknown>)]
            : [];
        } catch {
          return [];
        }
      })
    : [];
  const total = Number(root.totalCount ?? root.total ?? nested.totalCount ?? nested.total);
  return { items, totalCount: Number.isFinite(total) && total >= 0 ? total : items.length };
}

export function maskFaratamasPhone(phone: string | null | undefined): string | undefined {
  if (!phone) return undefined;
  const value = phone.trim();
  if (value.length <= 7) return '*'.repeat(value.length);
  const prefixLength = value.startsWith('+') ? 5 : 4;
  return `${value.slice(0, prefixLength)}****${value.slice(-3)}`;
}

export function buildFaratamasEventKey(input: {
  eventType?: unknown;
  callId?: unknown;
  linkedId?: unknown;
}): string | null {
  const eventType = stringValue(input.eventType);
  const callId = stringValue(input.callId) ?? stringValue(input.linkedId);
  return eventType && callId ? `${eventType}:${callId}` : null;
}

export function verifyFaratamasWebhook(input: {
  rawBody: string;
  signature: string | null | undefined;
  secret: string | undefined;
}): { configured: boolean; trusted: boolean } {
  const secret = input.secret?.trim();
  const signature = input.signature?.trim().replace(/^sha256=/i, '');
  if (!secret) return { configured: false, trusted: false };
  if (!signature || !/^[a-f0-9]{64}$/i.test(signature)) {
    return { configured: true, trusted: false };
  }
  const expected = createHmac('sha256', secret).update(input.rawBody, 'utf8').digest('hex');
  const expectedBuffer = Buffer.from(expected, 'hex');
  const actualBuffer = Buffer.from(signature, 'hex');
  return {
    configured: true,
    trusted:
      expectedBuffer.length === actualBuffer.length &&
      timingSafeEqual(expectedBuffer, actualBuffer),
  };
}

export function parseFaratamasWebhook(rawBody: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(rawBody);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Invalid Faratamas webhook payload');
  }
  const payload = parsed as Record<string, unknown>;
  const eventType = stringValue(payload.eventType) ?? stringValue(payload.event_type);
  if (eventType !== 'call.ended') throw new Error('Unsupported Faratamas event');
  if (!buildFaratamasEventKey(payload)) throw new Error('Faratamas webhook has no call id');
  return payload;
}
