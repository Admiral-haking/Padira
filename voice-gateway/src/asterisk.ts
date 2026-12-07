import { createHash } from "node:crypto";

import type { CallState, RecordingState } from "./contracts.js";
import { GatewayError } from "./errors.js";
import type {
  ProviderReadiness,
  VoiceCallAction,
  VoiceCapability,
} from "./providers.js";
import type {
  PbxAdapter,
  PbxCallResult,
  PbxRecordingResult,
} from "./pbx.js";

export interface AsteriskPbxAdapterOptions {
  baseUrl: string;
  username: string;
  password: string;
  application: string;
  timeoutMs?: number;
  allowInsecureLocal?: boolean;
  sipEndpoint?: string;
  requireSipEndpoint?: boolean;
  directOutbound?: boolean;
  fetcher?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
}

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringValue(value: unknown): string | undefined {
  if (typeof value !== "string" && typeof value !== "number") return undefined;
  const result = String(value).trim();
  return result || undefined;
}

function mapState(value: unknown): CallState {
  const state = String(value ?? "")
    .toLowerCase()
    .replace(/[ -]+/g, "_");
  if (["ringing", "ring"].includes(state)) return "customer_ringing";
  if (["up", "connected", "answered"].includes(state)) return "connected";
  if (["held", "hold"].includes(state)) return "held";
  if (["hungup", "ended", "done"].includes(state)) return "ended";
  if (["busy", "no_answer", "noanswer"].includes(state)) return "missed";
  if (["failed", "error"].includes(state)) return "failed";
  return "initiating";
}

function mapRecording(body: JsonRecord): RecordingState {
  if (body.recordingState === "available" || body.recording === "available")
    return "available";
  if (body.recordingState === "failed" || body.recording === "failed")
    return "failed";
  return "pending";
}

function callId(body: unknown): string | undefined {
  if (!isRecord(body)) return undefined;
  return (
    stringValue(body.id) ??
    stringValue(body.channelId) ??
    stringValue(body.channel_id)
  );
}

function recordingName(channelId: string): string {
  return `voice-${createHash("sha256").update(channelId).digest("hex").slice(0, 32)}`;
}

function endpointResource(value: string): string {
  return value.trim().replace(/^PJSIP[/:]/i, "");
}

export class AsteriskPbxAdapter implements PbxAdapter {
  readonly provider = "asterisk" as const;
  readonly directOutbound: boolean;
  private readonly baseUrl: string;
  private readonly auth: string;
  private readonly application: string;
  private readonly timeoutMs: number;
  private readonly sipEndpoint: string | undefined;
  private readonly requireSipEndpoint: boolean;
  private readonly fetcher: NonNullable<AsteriskPbxAdapterOptions["fetcher"]>;
  private readonly capabilities = new Set<VoiceCapability>([
    "originate",
    "cancel",
    "live_calls",
    "recording",
    "hold",
    "resume",
    "mute",
    "transfer",
    "dtmf",
  ]);

  constructor(options: AsteriskPbxAdapterOptions) {
    const parsed = new URL(options.baseUrl);
    const local =
      parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
    if (parsed.protocol !== "https:" && !(options.allowInsecureLocal && local))
      throw new Error(
        "Asterisk ARI URL must use HTTPS unless it is an explicit local override.",
      );
    if (!options.username.trim() || !options.password)
      throw new Error("Asterisk ARI credentials are required.");
    this.baseUrl = options.baseUrl.replace(/\/$/, "");
    this.auth = `Basic ${Buffer.from(`${options.username}:${options.password}`).toString("base64")}`;
    this.application = options.application.trim();
    this.timeoutMs = Math.min(
      Math.max(options.timeoutMs ?? 10_000, 100),
      30_000,
    );
    this.sipEndpoint = options.sipEndpoint
      ? endpointResource(options.sipEndpoint)
      : undefined;
    this.requireSipEndpoint = options.requireSipEndpoint === true;
    this.directOutbound = options.directOutbound === true;
    this.fetcher = options.fetcher ?? globalThis.fetch;
  }

  getCapabilities(): Set<VoiceCapability> {
    return new Set(this.capabilities);
  }

  async isReady(): Promise<boolean> {
    return (await this.getReadiness()).ready;
  }

  async getReadiness(): Promise<ProviderReadiness> {
    let ariResponse: { body: unknown; status: number };
    try {
      ariResponse = await this.request("/asterisk/info", {
        allowStatuses: [401, 403],
      });
    } catch {
      return this.notReady("ARI_UNAVAILABLE");
    }

    if (ariResponse.status === 401 || ariResponse.status === 403)
      return this.notReady("ARI_AUTH_FAILED");
    if (ariResponse.status < 200 || ariResponse.status >= 300)
      return this.notReady("ARI_UNAVAILABLE");

    const ariDetails = { ari: "verified" as const };
    if (!this.requireSipEndpoint)
      return {
        provider: this.provider,
        ready: true,
        capabilities: [...this.capabilities],
        details: ariDetails,
      };
    if (!this.sipEndpoint)
      return this.notReady("SIP_ENDPOINT_NOT_CONFIGURED", ariDetails);

    const sipDetails = { ...ariDetails, sipEndpoint: this.sipEndpoint };
    let endpoint: { body: unknown; status: number };
    try {
      endpoint = await this.request(
        `/endpoints/PJSIP/${encodeURIComponent(this.sipEndpoint)}`,
        { allowStatuses: [401, 403, 404] },
      );
    } catch (error) {
      if (error instanceof GatewayError && error.code === "PROVIDER_TIMEOUT")
        return this.notReady("SIP_ENDPOINT_TIMEOUT", sipDetails);
      return this.notReady("SIP_ENDPOINT_UNAVAILABLE", sipDetails);
    }

    if (endpoint.status === 401 || endpoint.status === 403)
      return this.notReady("SIP_ENDPOINT_AUTH_FAILED", sipDetails);
    if (endpoint.status === 404)
      return this.notReady("SIP_ENDPOINT_UNAVAILABLE", sipDetails);
    if (endpoint.status < 200 || endpoint.status >= 300)
      return this.notReady("SIP_ENDPOINT_UNAVAILABLE", sipDetails);

    const record = isRecord(endpoint.body) ? endpoint.body : {};
    const state = stringValue(record.state)?.toLowerCase();
    if (state === "offline" || state === "unavailable")
      return this.notReady("SIP_ENDPOINT_OFFLINE", {
        ...sipDetails,
        sipEndpointState: state,
      });
    return {
      provider: this.provider,
      ready: true,
      capabilities: [...this.capabilities],
      details: {
        ...sipDetails,
        ...(state ? { sipEndpointState: state } : {}),
      },
    };
  }

  private notReady(
    code: string,
    details?: Record<string, string | number | boolean>,
  ): ProviderReadiness {
    return {
      provider: this.provider,
      ready: false,
      code,
      capabilities: [...this.capabilities],
      ...(details ? { details } : {}),
    };
  }

  async originate(input: {
    customerNumber: string;
    agentDestination: string;
    recording: true;
  }): Promise<PbxCallResult> {
    const endpoint =
      this.directOutbound && this.sipEndpoint
        ? `PJSIP/${input.customerNumber}@${this.sipEndpoint}`
        : input.agentDestination;
    const params = new URLSearchParams({
      endpoint,
      app: this.application,
      appArgs: input.customerNumber,
    });
    const response = await this.request(`/channels?${params.toString()}`, {
      method: "POST",
    });
    const id = callId(response.body);
    if (!id)
      throw new GatewayError(
        "Asterisk شناسهٔ کانال معتبر برنگرداند.",
        "PROVIDER_RESPONSE_INVALID",
        502,
      );
    const key = recordingName(id);
    try {
      await this.request(
        `/channels/${encodeURIComponent(id)}/record?name=${encodeURIComponent(key)}&format=wav&ifExists=overwrite&beep=false`,
        { method: "POST" },
      );
    } catch (error) {
      await this.request(`/channels/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }).catch(() => undefined);
      if (error instanceof GatewayError && error.code === "PROVIDER_TIMEOUT")
        throw error;
      throw new GatewayError(
        "شروع ضبط تماس در Asterisk ناموفق بود.",
        "RECORDING_UNAVAILABLE",
        503,
        true,
      );
    }
    return {
      ...this.result(id, response.body, response.status),
      recording: "pending",
      recordingKey: key,
    };
  }

  async getCall(gatewayCallId: string): Promise<PbxCallResult> {
    const response = await this.request(
      `/channels/${encodeURIComponent(gatewayCallId)}`,
    );
    const result = this.result(gatewayCallId, response.body, response.status);
    const key = recordingName(gatewayCallId);
    const recording = await this.request(
      `/recordings/stored/${encodeURIComponent(key)}`,
      { allowStatuses: [404] },
    );
    return {
      ...result,
      recording: recording.status === 200 ? "available" : "pending",
      recordingKey: key,
    };
  }

  async cancel(gatewayCallId: string): Promise<PbxCallResult> {
    const response = await this.request(
      `/channels/${encodeURIComponent(gatewayCallId)}`,
      { method: "DELETE" },
    );
    return {
      provider: this.provider,
      gatewayCallId,
      state: "canceled",
      recording: response.status === 204 ? "pending" : "available",
      recordingKey: recordingName(gatewayCallId),
    };
  }

  async getRecording(recordingKey: string): Promise<PbxRecordingResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetcher(
        `${this.baseUrl}/recordings/stored/${encodeURIComponent(recordingKey)}/file`,
        {
          method: "GET",
          headers: {
            accept: "audio/wav, audio/*, application/octet-stream",
            authorization: this.auth,
          },
          signal: controller.signal,
        },
      );
      if (response.status === 404)
        throw new GatewayError(
          "ضبط تماس هنوز آماده نیست.",
          "RECORDING_UNAVAILABLE",
          409,
          true,
        );
      if (!response.ok)
        throw new GatewayError(
          `دریافت ضبط Asterisk با HTTP ${response.status} ناموفق بود.`,
          "PROVIDER_HTTP",
          502,
          response.status >= 500,
        );
      return {
        status: response.status,
        contentType: response.headers.get("content-type") ?? "audio/wav",
        body: new Uint8Array(await response.arrayBuffer()),
      };
    } catch (error) {
      if (error instanceof GatewayError) throw error;
      if (error instanceof DOMException && error.name === "AbortError")
        throw new GatewayError(
          "دریافت ضبط Asterisk بیش از زمان مجاز طول کشید.",
          "PROVIDER_TIMEOUT",
          504,
          true,
        );
      throw new GatewayError(
        "دریافت ضبط Asterisk ناموفق بود.",
        "PROVIDER_HTTP",
        502,
        true,
      );
    } finally {
      clearTimeout(timer);
    }
  }

  async performAction(
    gatewayCallId: string,
    action: VoiceCallAction,
    payload?: Record<string, unknown>,
  ): Promise<PbxCallResult> {
    if (action === "cancel") return this.cancel(gatewayCallId);
    let path: string;
    const method = "POST";
    if (action === "hold")
      path = `/channels/${encodeURIComponent(gatewayCallId)}/hold`;
    else if (action === "resume")
      path = `/channels/${encodeURIComponent(gatewayCallId)}/unhold`;
    else if (action === "mute" || action === "unmute")
      path = `/channels/${encodeURIComponent(gatewayCallId)}/${action}?direction=both`;
    else if (action === "dtmf") {
      const digits = stringValue(payload?.digits);
      if (!digits || !/^[0-9A-D*#]+$/i.test(digits) || digits.length > 32)
        throw new GatewayError("DTMF نامعتبر است.", "INVALID_REQUEST", 400);
      path = `/channels/${encodeURIComponent(gatewayCallId)}/sendDTMF?dtmf=${encodeURIComponent(digits)}`;
    } else if (action === "transfer") {
      const target = stringValue(payload?.target);
      if (!target || !/^[A-Za-z0-9_.:@+/-]{2,128}$/.test(target))
        throw new GatewayError(
          "مقصد انتقال تماس نامعتبر است.",
          "INVALID_REQUEST",
          400,
        );
      path = `/channels/${encodeURIComponent(gatewayCallId)}/redirect?endpoint=${encodeURIComponent(target)}`;
    } else {
      throw new GatewayError(
        "عملیات تماس توسط Asterisk پشتیبانی نمی‌شود.",
        "PROVIDER_UNSUPPORTED",
        501,
      );
    }
    await this.request(path, { method });
    return this.getCall(gatewayCallId);
  }

  async listLiveCalls(): Promise<PbxCallResult[]> {
    const response = await this.request("/channels");
    const items = Array.isArray(response.body) ? response.body : [];
    return items.flatMap((item) => {
      const id = callId(item);
      return id ? [this.result(id, item, response.status)] : [];
    });
  }

  private result(id: string, body: unknown, status: number): PbxCallResult {
    const record = isRecord(body) ? body : {};
    return {
      provider: this.provider,
      gatewayCallId: id,
      state: mapState(record.state ?? record.status),
      recording: mapRecording(record),
      ...(status >= 200 && status < 300
        ? {}
        : { recording: "failed" as const }),
    };
  }

  private async request(
    path: string,
    init: { method?: string; allowStatuses?: number[] } = {},
  ): Promise<{ body: unknown; status: number }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetcher(`${this.baseUrl}${path}`, {
        method: init.method ?? "GET",
        headers: {
          accept: "application/json",
          authorization: this.auth,
        },
        signal: controller.signal,
      });
      const text = await response.text();
      let body: unknown;
      try {
        body = text ? JSON.parse(text) : undefined;
      } catch {
        body = undefined;
      }
      if (!response.ok && !init.allowStatuses?.includes(response.status)) {
        if (response.status === 401 || response.status === 403)
          throw new GatewayError(
            "احراز هویت Asterisk ناموفق بود.",
            "PROVIDER_AUTH_FAILED",
            502,
          );
        throw new GatewayError(
          `Asterisk ARI با HTTP ${response.status} پاسخ داد.`,
          "PROVIDER_HTTP",
          502,
          response.status >= 500,
        );
      }
      return { body, status: response.status };
    } catch (error) {
      if (error instanceof GatewayError) throw error;
      if (error instanceof DOMException && error.name === "AbortError")
        throw new GatewayError(
          "پاسخ Asterisk بیش از زمان مجاز طول کشید.",
          "PROVIDER_TIMEOUT",
          504,
          true,
        );
      throw new GatewayError(
        "ارتباط با Asterisk برقرار نشد.",
        "PROVIDER_HTTP",
        502,
        true,
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
