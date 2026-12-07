import type { CallState, RecordingState, VoiceErrorCode } from "./contracts.js";
import { GatewayError } from "./errors.js";

export type VoiceProvider = "faratamas" | "asterisk";

export type VoiceCapability =
  | "originate"
  | "cancel"
  | "history"
  | "live_calls"
  | "recording"
  | "extensions"
  | "voice_messages"
  | "hold"
  | "resume"
  | "mute"
  | "transfer"
  | "dtmf"
  | "inbound"
  | "queues"
  | "ivr"
  | "webrtc";

export type VoiceCallAction =
  "hold" | "resume" | "mute" | "unmute" | "transfer" | "dtmf" | "cancel";

export interface ProviderReadiness {
  provider: VoiceProvider;
  ready: boolean;
  code?: string;
  capabilities: VoiceCapability[];
  details?: Record<string, string | number | boolean>;
}

export interface OriginateInput {
  to: string;
  from?: string;
  voiceMessageId?: string;
  reference: string;
  retries?: number;
}

export interface ProviderCallResult {
  provider: VoiceProvider;
  providerCallId: string;
  state: CallState;
  recording: RecordingState;
  recordingKey?: string;
  httpStatus?: number;
}

export interface ProviderRecordingResult {
  status: number;
  contentType?: string;
  body: Uint8Array;
}

export interface VoiceMessageCreateInput {
  name: string;
  description?: string;
  file: {
    bytes: Uint8Array;
    filename: string;
    contentType: string;
  };
}

export interface VoiceProviderAdapter {
  readonly provider: VoiceProvider;
  getCapabilities(): Set<VoiceCapability>;
  isReady(): Promise<boolean>;
  getReadiness(): Promise<ProviderReadiness>;
  originate(input: OriginateInput): Promise<ProviderCallResult>;
  getCall(providerCallId: string): Promise<ProviderCallResult>;
  cancel(providerCallId: string): Promise<ProviderCallResult>;
  getRecording?(providerCallId: string): Promise<ProviderRecordingResult>;
  listLiveCalls(): Promise<ProviderCallResult[]>;
  performAction(
    providerCallId: string,
    action: VoiceCallAction,
    payload?: Record<string, unknown>,
  ): Promise<ProviderCallResult>;
  listHistory?(query?: string): Promise<{ body: unknown; status: number }>;
  getExtensions?(): Promise<{ body: unknown; status: number }>;
  getExtensionStats?(): Promise<{ body: unknown; status: number }>;
  listVoiceMessages?(): Promise<{ body: unknown; status: number }>;
  createVoiceMessage?(
    input: VoiceMessageCreateInput,
  ): Promise<{ body: unknown; status: number }>;
  deleteVoiceMessage?(id: string): Promise<{ body: unknown; status: number }>;
}

export interface FaratamasVoiceAdapterOptions {
  apiKey: string;
  baseUrl: string;
  defaultFrom?: string;
  timeoutMs?: number;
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

function nestedData(value: unknown): JsonRecord {
  if (!isRecord(value)) return {};
  return isRecord(value.data) ? value.data : value;
}

function providerId(value: unknown): string | undefined {
  const root = nestedData(value);
  return (
    stringValue(root.linkedId) ??
    stringValue(root.linked_id) ??
    stringValue(root.callId) ??
    stringValue(root.call_id) ??
    stringValue(root.uniqueId) ??
    stringValue(root.unique_id) ??
    stringValue(root.id)
  );
}

function statusValue(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[ -]+/g, "_");
}

function mapState(value: unknown, fallback: CallState = "queued"): CallState {
  const status = statusValue(value);
  if (["queued", "created", "pending", "initiating"].includes(status))
    return "queued";
  if (["dialing", "dialing_customer", "ringing", "ring"].includes(status))
    return "customer_ringing";
  if (["answered", "connected", "in_progress", "inprogress"].includes(status))
    return "connected";
  if (["held", "hold"].includes(status)) return "held";
  if (["transferring", "transfer"].includes(status)) return "transferring";
  if (["ended", "completed", "complete", "finished"].includes(status))
    return "ended";
  if (["missed", "no_answer", "noanswer", "busy"].includes(status))
    return "missed";
  if (["voicemail", "voice_mail"].includes(status)) return "voicemail";
  if (["failed", "error"].includes(status)) return "failed";
  if (["cancelled", "canceled"].includes(status)) return "canceled";
  return fallback;
}

function mapRecording(value: unknown): RecordingState {
  if (value === true) return "available";
  if (value === false) return "pending";
  const status = statusValue(value);
  if (["available", "ready"].includes(status)) return "available";
  if (["failed", "error"].includes(status)) return "failed";
  if (["expired"].includes(status)) return "expired";
  return "pending";
}

function errorCodeForStatus(status: number): {
  code: VoiceErrorCode;
  retryable: boolean;
  gatewayStatus: number;
} {
  if (status === 401 || status === 403)
    return {
      code: "PROVIDER_AUTH_FAILED",
      retryable: false,
      gatewayStatus: 502,
    };
  if (status === 429)
    return { code: "PROVIDER_RATE_LIMIT", retryable: true, gatewayStatus: 429 };
  if (status === 400 || status === 404 || status === 422)
    return {
      code: "PROVIDER_VALIDATION",
      retryable: false,
      gatewayStatus: 422,
    };
  return {
    code: "PROVIDER_HTTP",
    retryable:
      status === 502 || status === 503 || status === 504 || status >= 500,
    gatewayStatus: status >= 500 ? 502 : 502,
  };
}

function retryAfterSeconds(value: string | null): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value.trim());
  if (Number.isFinite(seconds) && seconds >= 0)
    return Math.min(Math.ceil(seconds), 86_400);
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return undefined;
  return Math.min(
    Math.max(Math.ceil((timestamp - Date.now()) / 1000), 0),
    86_400,
  );
}

export class FaratamasVoiceAdapter implements VoiceProviderAdapter {
  readonly provider = "faratamas" as const;
  private readonly fetcher: NonNullable<
    FaratamasVoiceAdapterOptions["fetcher"]
  >;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly apiKey: string;
  private readonly defaultFrom: string | undefined;
  private readonly capabilities = new Set<VoiceCapability>([
    "originate",
    "cancel",
    "history",
    "live_calls",
    "recording",
    "extensions",
    "voice_messages",
  ]);

  constructor(options: FaratamasVoiceAdapterOptions) {
    if (!options.apiKey.trim())
      throw new Error("Faratamas API key is required.");
    const parsed = new URL(options.baseUrl);
    if (parsed.protocol !== "https:")
      throw new Error("Faratamas API URL must use HTTPS.");
    this.apiKey = options.apiKey.trim();
    this.baseUrl = options.baseUrl.replace(/\/$/, "");
    this.defaultFrom = options.defaultFrom?.trim() || undefined;
    this.timeoutMs = Math.min(
      Math.max(options.timeoutMs ?? 10_000, 100),
      30_000,
    );
    this.fetcher = options.fetcher ?? globalThis.fetch;
  }

  getCapabilities(): Set<VoiceCapability> {
    return new Set(this.capabilities);
  }

  async isReady(): Promise<boolean> {
    try {
      const response = await this.request("/live-calls");
      return response.status >= 200 && response.status < 300;
    } catch {
      return false;
    }
  }

  async getReadiness(): Promise<ProviderReadiness> {
    const ready = await this.isReady();
    return {
      provider: this.provider,
      ready,
      ...(ready ? {} : { code: "PROVIDER_UNAVAILABLE" }),
      capabilities: [...this.capabilities],
    };
  }

  async originate(input: OriginateInput): Promise<ProviderCallResult> {
    const body = {
      to: input.to,
      ...((input.from ?? this.defaultFrom)
        ? { from: input.from ?? this.defaultFrom }
        : {}),
      ...(input.voiceMessageId ? { voiceMessageId: input.voiceMessageId } : {}),
      reference: input.reference,
      ...(input.retries !== undefined ? { retries: input.retries } : {}),
    };
    const response = await this.request("/voice-calls", {
      method: "POST",
      body: JSON.stringify(body),
    });
    const id = providerId(response.body);
    if (!id)
      throw new GatewayError(
        "فراتماس شناسهٔ تماس معتبر برنگرداند.",
        "PROVIDER_RESPONSE_INVALID",
        502,
      );
    return this.result(id, response.body, "queued", response.status);
  }

  async getCall(providerCallId: string): Promise<ProviderCallResult> {
    const response = await this.request(
      `/voice-calls/${encodeURIComponent(providerCallId)}`,
    );
    const id = providerId(response.body) ?? providerCallId;
    return this.result(id, response.body, "unknown", response.status);
  }

  async cancel(providerCallId: string): Promise<ProviderCallResult> {
    const response = await this.request(
      `/voice-calls/${encodeURIComponent(providerCallId)}/cancel`,
      { method: "POST", body: "{}" },
    );
    const id = providerId(response.body) ?? providerCallId;
    return this.result(id, response.body, "canceled", response.status);
  }

  async getRecording(providerCallId: string): Promise<ProviderRecordingResult> {
    const response = await this.request(
      `/calls/${encodeURIComponent(providerCallId)}/recording`,
      {
        binary: true,
      },
    );
    const body = response.body;
    if (!(body instanceof Uint8Array))
      throw new GatewayError(
        "پاسخ ضبط فراتماس معتبر نیست.",
        "PROVIDER_RESPONSE_INVALID",
        502,
      );
    return {
      status: response.status,
      ...(response.headers.get("content-type")
        ? { contentType: response.headers.get("content-type") as string }
        : {}),
      body,
    };
  }

  async listLiveCalls(): Promise<ProviderCallResult[]> {
    const response = await this.request("/live-calls");
    const root = nestedData(response.body);
    const items = Array.isArray(response.body)
      ? response.body
      : Array.isArray(root.items)
        ? root.items
        : Array.isArray(root.results)
          ? root.results
          : [];
    return items.flatMap((item) => {
      const id = providerId(item);
      return id ? [this.result(id, item, "connected", response.status)] : [];
    });
  }

  async performAction(
    _providerCallId: string,
    action: VoiceCallAction,
    _payload?: Record<string, unknown>,
  ): Promise<ProviderCallResult> {
    if (action === "cancel") return this.cancel(_providerCallId);
    throw new GatewayError(
      `قابلیت ${action} در فراتماس پشتیبانی نمی‌شود.`,
      "PROVIDER_UNSUPPORTED",
      501,
    );
  }

  async listHistory(query = ""): Promise<{ body: unknown; status: number }> {
    return this.request(`/calls${query ? `?${query.replace(/^\?/, "")}` : ""}`);
  }

  async getExtensions(): Promise<{ body: unknown; status: number }> {
    return this.request("/extensions");
  }

  async getExtensionStats(): Promise<{ body: unknown; status: number }> {
    return this.request("/extensions/stats");
  }

  async listVoiceMessages(): Promise<{ body: unknown; status: number }> {
    return this.request("/voice-messages");
  }

  async createVoiceMessage(
    input: VoiceMessageCreateInput,
  ): Promise<{ body: unknown; status: number }> {
    const form = new FormData();
    form.append("Name", input.name);
    if (input.description) form.append("Description", input.description);
    form.append(
      "File",
      new Blob([Buffer.from(input.file.bytes)], {
        type: input.file.contentType,
      }),
      input.file.filename,
    );
    return this.request("/voice-messages", { method: "POST", body: form });
  }

  async deleteVoiceMessage(
    id: string,
  ): Promise<{ body: unknown; status: number }> {
    return this.request(`/voice-messages/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  }

  private result(
    providerCallId: string,
    body: unknown,
    fallback: CallState,
    httpStatus: number,
  ): ProviderCallResult {
    const root = nestedData(body);
    return {
      provider: this.provider,
      providerCallId,
      state: mapState(root.status ?? root.state, fallback),
      recording: mapRecording(
        root.hasRecording ?? root.has_recording ?? root.recording,
      ),
      httpStatus,
    };
  }

  private async request(
    path: string,
    init: { method?: string; body?: string | FormData; binary?: boolean } = {},
  ): Promise<{ body: unknown; status: number; headers: Headers }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetcher(`${this.baseUrl}${path}`, {
        method: init.method ?? "GET",
        headers: {
          accept: init.binary
            ? "audio/*, application/octet-stream"
            : "application/json",
          ...(typeof init.body === "string"
            ? { "content-type": "application/json" }
            : {}),
          "X-Api-Key": this.apiKey,
        },
        ...(init.body ? { body: init.body } : {}),
        signal: controller.signal,
      });
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (init.binary) {
        if (!response.ok) {
          const mapped = errorCodeForStatus(response.status);
          throw new GatewayError(
            `درخواست فراتماس با HTTP ${response.status} رد شد.`,
            mapped.code,
            mapped.gatewayStatus,
            mapped.retryable,
            retryAfterSeconds(response.headers.get("retry-after")),
          );
        }
        return {
          body: bytes,
          status: response.status,
          headers: response.headers,
        };
      }
      const text = new TextDecoder().decode(bytes);
      let body: unknown = undefined;
      if (text) {
        try {
          body = JSON.parse(text);
        } catch {
          body = undefined;
        }
      }
      if (!response.ok) {
        const mapped = errorCodeForStatus(response.status);
        throw new GatewayError(
          `درخواست فراتماس با HTTP ${response.status} رد شد.`,
          mapped.code,
          mapped.gatewayStatus,
          mapped.retryable,
          retryAfterSeconds(response.headers.get("retry-after")),
        );
      }
      return { body, status: response.status, headers: response.headers };
    } catch (error) {
      if (error instanceof GatewayError) throw error;
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new GatewayError(
          "پاسخ فراتماس بیش از زمان مجاز طول کشید.",
          "PROVIDER_TIMEOUT",
          504,
          true,
        );
      }
      throw new GatewayError(
        "ارتباط با فراتماس برقرار نشد.",
        "PROVIDER_HTTP",
        502,
        true,
      );
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * Keeps provider credentials out of the browser while allowing an authorized
 * site-admin to rotate them without restarting the gateway process.
 */
export class ReloadableVoiceProviderAdapter implements VoiceProviderAdapter {
  readonly provider = "faratamas" as const;

  constructor(private delegate?: VoiceProviderAdapter) {}

  setDelegate(delegate: VoiceProviderAdapter | undefined): void {
    this.delegate = delegate;
  }

  getCapabilities(): Set<VoiceCapability> {
    return new Set(this.delegate?.getCapabilities() ?? []);
  }

  async isReady(): Promise<boolean> {
    return this.delegate?.isReady() ?? false;
  }

  async getReadiness(): Promise<ProviderReadiness> {
    if (this.delegate) return this.delegate.getReadiness();
    return {
      provider: this.provider,
      ready: false,
      code: "PROVIDER_NOT_CONFIGURED",
      capabilities: [],
    };
  }

  private requireDelegate(): VoiceProviderAdapter {
    if (!this.delegate)
      throw new GatewayError(
        "فراتماس هنوز تنظیم نشده است.",
        "PROVIDER_HTTP",
        503,
        true,
      );
    return this.delegate;
  }

  async originate(input: OriginateInput): Promise<ProviderCallResult> {
    return this.requireDelegate().originate(input);
  }

  async getCall(providerCallId: string): Promise<ProviderCallResult> {
    return this.requireDelegate().getCall(providerCallId);
  }

  async cancel(providerCallId: string): Promise<ProviderCallResult> {
    return this.requireDelegate().cancel(providerCallId);
  }

  async getRecording(providerCallId: string): Promise<ProviderRecordingResult> {
    const delegate = this.requireDelegate();
    if (!delegate.getRecording)
      throw new GatewayError("ضبط توسط provider پشتیبانی نمی‌شود.", "PROVIDER_UNSUPPORTED", 501);
    return delegate.getRecording(providerCallId);
  }

  async listLiveCalls(): Promise<ProviderCallResult[]> {
    return this.requireDelegate().listLiveCalls();
  }

  async performAction(
    providerCallId: string,
    action: VoiceCallAction,
    payload?: Record<string, unknown>,
  ): Promise<ProviderCallResult> {
    return this.requireDelegate().performAction(providerCallId, action, payload);
  }

  async listHistory(query?: string): Promise<{ body: unknown; status: number }> {
    const delegate = this.requireDelegate();
    if (!delegate.listHistory)
      throw new GatewayError("تاریخچه توسط provider پشتیبانی نمی‌شود.", "PROVIDER_UNSUPPORTED", 501);
    return delegate.listHistory(query);
  }

  async getExtensions(): Promise<{ body: unknown; status: number }> {
    const delegate = this.requireDelegate();
    if (!delegate.getExtensions)
      throw new GatewayError("داخلی‌ها توسط provider پشتیبانی نمی‌شوند.", "PROVIDER_UNSUPPORTED", 501);
    return delegate.getExtensions();
  }

  async getExtensionStats(): Promise<{ body: unknown; status: number }> {
    const delegate = this.requireDelegate();
    if (!delegate.getExtensionStats)
      throw new GatewayError("آمار داخلی‌ها توسط provider پشتیبانی نمی‌شود.", "PROVIDER_UNSUPPORTED", 501);
    return delegate.getExtensionStats();
  }

  async listVoiceMessages(): Promise<{ body: unknown; status: number }> {
    const delegate = this.requireDelegate();
    if (!delegate.listVoiceMessages)
      throw new GatewayError("پیام صوتی توسط provider پشتیبانی نمی‌شود.", "PROVIDER_UNSUPPORTED", 501);
    return delegate.listVoiceMessages();
  }

  async createVoiceMessage(
    input: VoiceMessageCreateInput,
  ): Promise<{ body: unknown; status: number }> {
    const delegate = this.requireDelegate();
    if (!delegate.createVoiceMessage)
      throw new GatewayError("پیام صوتی توسط provider پشتیبانی نمی‌شود.", "PROVIDER_UNSUPPORTED", 501);
    return delegate.createVoiceMessage(input);
  }

  async deleteVoiceMessage(id: string): Promise<{ body: unknown; status: number }> {
    const delegate = this.requireDelegate();
    if (!delegate.deleteVoiceMessage)
      throw new GatewayError("پیام صوتی توسط provider پشتیبانی نمی‌شود.", "PROVIDER_UNSUPPORTED", 501);
    return delegate.deleteVoiceMessage(id);
  }
}
