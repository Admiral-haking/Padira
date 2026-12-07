import { randomUUID } from "node:crypto";

import { buildSignature } from "./security.js";
import type { CallRecord } from "./contracts.js";

export interface SiteCallbackConfig {
  secret: string;
  callbackUrl?: string;
}

export async function deliverCallback(
  config: SiteCallbackConfig,
  call: CallRecord,
  fetcher: typeof fetch = globalThis.fetch,
): Promise<void> {
  if (!config.callbackUrl) return;
  const body = JSON.stringify({
    eventId: randomUUID(),
    callId: call.gatewayCallId ?? call.id,
    state: call.state,
    recording: call.recordingState,
    ...(call.recordingKey ? { recordingKey: call.recordingKey } : {}),
    ...(call.startedAt ? { startedAt: call.startedAt.toISOString() } : {}),
    ...(call.connectedAt
      ? { connectedAt: call.connectedAt.toISOString() }
      : {}),
    ...(call.endedAt ? { endedAt: call.endedAt.toISOString() } : {}),
    ...(typeof call.durationSeconds === "number"
      ? { durationSeconds: call.durationSeconds }
      : {}),
    ...(call.errorCode ? { errorCode: call.errorCode } : {}),
    ...(call.errorMessage ? { errorMessage: call.errorMessage } : {}),
  });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5_000);
  try {
    const response = await fetcher(config.callbackUrl, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "x-voice-timestamp": timestamp,
        "x-voice-signature": buildSignature(config.secret, timestamp, body),
      },
      body,
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`callback HTTP ${response.status}`);
  } finally {
    clearTimeout(timeout);
  }
}
