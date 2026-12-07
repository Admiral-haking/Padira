import { createHash } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { URL } from "node:url";

import { deliverCallback, type SiteCallbackConfig } from "./callbacks.js";
import { asEncryptionKey, hashPhone } from "./crypto.js";
import {
  isCallState,
  isRecordingState,
  maskPhoneNumber,
  normalizeIranPhoneNumber,
  redact,
  type AgentRecord,
  type CallRecord,
  type CallState,
  type RecordingState,
} from "./contracts.js";
import { GatewayError, errorPayload } from "./errors.js";
import { decryptSecret } from "./crypto.js";
import type { PbxAdapter } from "./pbx.js";
import type {
  VoiceCallAction,
  VoiceProvider,
  VoiceProviderAdapter,
  VoiceMessageCreateInput,
} from "./providers.js";
import { canServeRecording, type RecordingStore } from "./recordings.js";
import { verifySignature, type SignatureBody } from "./security.js";
import { maskVoiceConfig, parseVoiceConfigPatch, type VoiceConfigPatch } from "./config.js";
import type { CallStore, VoiceConfigStore } from "./store.js";

const MAX_BODY_BYTES = 10 * 1024 * 1024;
const SIGNATURE_SKEW_SECONDS = 300;

export interface VoiceSiteConfig extends SiteCallbackConfig {
  secret: string;
}

export interface GatewayAppOptions {
  store: CallStore;
  pbx: PbxAdapter;
  recordings: RecordingStore;
  encryptionKey: string | Buffer;
  phoneHashSalt?: string;
  sites: Record<string, VoiceSiteConfig>;
  configStore?: VoiceConfigStore;
  onVoiceConfigChanged?: (config: VoiceConfigPatch) => Promise<{ applied: boolean; note?: string }>;
  providers?: Partial<Record<VoiceProvider, VoiceProviderAdapter>>;
  now?: () => number;
  fetcher?: typeof fetch;
}

function header(request: IncomingMessage, name: string): string | undefined {
  const value = request.headers[name.toLowerCase()];
  return Array.isArray(value) ? value[0] : value;
}

function writeJson(
  response: ServerResponse,
  status: number,
  value: unknown,
): void {
  const body = JSON.stringify(value);
  response.statusCode = status;
  response.setHeader("content-type", "application/json; charset=utf-8");
  response.setHeader("cache-control", "no-store");
  response.end(body);
}

function writeBytes(
  response: ServerResponse,
  status: number,
  bytes: Uint8Array,
  contentType = "application/octet-stream",
): void {
  response.statusCode = status;
  response.setHeader("content-type", contentType);
  response.setHeader("cache-control", "no-store");
  response.end(Buffer.from(bytes));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringField(
  body: Record<string, unknown>,
  key: string,
  max = 256,
): string | undefined {
  const value = body[key];
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= max ? trimmed : undefined;
}

async function readBody(request: IncomingMessage): Promise<Buffer> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > MAX_BODY_BYTES)
      throw new GatewayError(
        "بدنهٔ درخواست بیش از حد مجاز است.",
        "INVALID_REQUEST",
        413,
      );
    chunks.push(buffer);
  }
  return Buffer.concat(chunks);
}

function parseBody(raw: Buffer): Record<string, unknown> {
  if (!raw) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.toString("utf8"));
  } catch {
    throw new GatewayError("بدنهٔ JSON نامعتبر است.", "INVALID_REQUEST", 400);
  }
  if (!isRecord(parsed))
    throw new GatewayError(
      "بدنهٔ درخواست نامعتبر است.",
      "INVALID_REQUEST",
      400,
    );
  return parsed;
}

function multipartBoundary(
  contentType: string | undefined,
): string | undefined {
  const match = contentType?.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  return (match?.[1] ?? match?.[2])?.trim() || undefined;
}

function parseVoiceMessageMultipart(
  raw: Buffer,
  contentType: string | undefined,
): VoiceMessageCreateInput {
  const boundary = multipartBoundary(contentType);
  if (!boundary)
    throw new GatewayError(
      "بدنهٔ پیام صوتی باید multipart/form-data باشد.",
      "INVALID_REQUEST",
      415,
    );
  const marker = Buffer.from(`--${boundary}`);
  const parts: Array<{ headers: string; body: Buffer }> = [];
  let cursor = raw.indexOf(marker);
  while (cursor !== -1) {
    const partStart = cursor + marker.length;
    if (raw.subarray(partStart, partStart + 2).equals(Buffer.from("--"))) break;
    const contentStart = raw.indexOf(Buffer.from("\r\n"), partStart);
    if (contentStart === -1) break;
    const headersStart = contentStart + 2;
    const headersEnd = raw.indexOf(Buffer.from("\r\n\r\n"), headersStart);
    if (headersEnd === -1) break;
    const bodyStart = headersEnd + 4;
    const nextBoundary = raw.indexOf(marker, bodyStart);
    if (nextBoundary === -1) break;
    const bodyEnd = Math.max(bodyStart, nextBoundary - 2);
    parts.push({
      headers: raw.subarray(headersStart, headersEnd).toString("utf8"),
      body: raw.subarray(bodyStart, bodyEnd),
    });
    cursor = nextBoundary;
  }

  let name: string | undefined;
  let description: string | undefined;
  let file: VoiceMessageCreateInput["file"] | undefined;
  for (const part of parts) {
    const disposition =
      part.headers.match(/content-disposition:[^\r\n]*/i)?.[0] ?? "";
    const field = disposition.match(/(?:^|;)\s*name="([^"]+)"/i)?.[1];
    if (!field) continue;
    const filename = disposition.match(/(?:^|;)\s*filename="([^"]*)"/i)?.[1];
    if (field === "Name" && !filename) name = part.body.toString("utf8").trim();
    else if (field === "Description" && !filename)
      description = part.body.toString("utf8").trim() || undefined;
    else if (field === "File" && filename) {
      const contentTypeHeader = part.headers
        .match(/content-type:\s*([^\r\n]+)/i)?.[1]
        ?.trim();
      file = {
        bytes: new Uint8Array(part.body),
        filename: filename.slice(0, 160),
        contentType: contentTypeHeader || "application/octet-stream",
      };
    }
  }
  if (!name || name.length > 160 || !file || file.bytes.byteLength === 0)
    throw new GatewayError(
      "نام و فایل پیام صوتی الزامی است.",
      "INVALID_REQUEST",
      400,
    );
  return {
    name,
    ...(description ? { description } : {}),
    file,
  };
}

function validDestination(value: string): boolean {
  if (normalizeIranPhoneNumber(value)) return true;
  return /^[A-Za-z0-9_.:@+/-]{2,128}$/.test(value) && !value.includes("..");
}

function publicAgent(agent: AgentRecord) {
  return {
    agentId: agent.agentId,
    label: agent.label,
    enabled: agent.enabled,
    createdAt: agent.createdAt.toISOString(),
    updatedAt: agent.updatedAt.toISOString(),
  };
}

function publicCall(call: CallRecord, capabilities?: Iterable<string>) {
  return {
    ok: true,
    callId: call.gatewayCallId ?? call.id,
    gatewayCallId: call.gatewayCallId,
    ...(call.provider ? { provider: call.provider } : {}),
    ...(call.providerCallId ? { providerCallId: call.providerCallId } : {}),
    operationId: call.operationId,
    state: call.state,
    recording: call.recordingState,
    recordingState: call.recordingState,
    ...(call.startedAt ? { startedAt: call.startedAt.toISOString() } : {}),
    ...(call.connectedAt
      ? { connectedAt: call.connectedAt.toISOString() }
      : {}),
    ...(call.endedAt ? { endedAt: call.endedAt.toISOString() } : {}),
    ...(typeof call.durationSeconds === "number"
      ? { durationSeconds: call.durationSeconds }
      : {}),
    ...(call.errorCode ? { errorCode: call.errorCode } : {}),
    ...(call.errorMessage ? { errorMessage: redact(call.errorMessage) } : {}),
    ...(capabilities ? { capabilities: [...capabilities] } : {}),
  };
}

function publicError(error: unknown, call?: CallRecord) {
  const result = errorPayload(error);
  return {
    status: result.status,
    payload: {
      ...result.payload,
      ...(call
        ? {
            callId: call.gatewayCallId ?? call.id,
            operationId: call.operationId,
          }
        : {}),
    },
  };
}

async function findCallByRouteId(
  store: CallStore,
  siteKey: string,
  routeId: string,
): Promise<CallRecord | undefined> {
  return (
    (await store.findCall(siteKey, routeId)) ??
    (await store.findByGatewayCallId(siteKey, routeId))
  );
}

function pathParts(request: IncomingMessage): string[] {
  const parsed = new URL(request.url ?? "/", "http://voice-gateway.local");
  return parsed.pathname
    .split("/")
    .filter(Boolean)
    .map((part) => decodeURIComponent(part));
}

function operationId(): string {
  return createHash("sha256")
    .update(`${Date.now()}:${Math.random()}`)
    .digest("hex")
    .slice(0, 32);
}

export function createGatewayApp(options: GatewayAppOptions) {
  // Validate at construction time so a mistyped encryption key cannot result in plaintext fallback.
  asEncryptionKey(options.encryptionKey);
  const now = options.now ?? Date.now;
  const fetcher = options.fetcher ?? globalThis.fetch;
  const providers = options.providers ?? {};

  function providerAdapter(value: unknown): VoiceProviderAdapter | undefined {
    if (value !== "faratamas" && value !== "asterisk") return undefined;
    return providers[value];
  }

  async function publicVoiceConfig() {
    const snapshot = await options.configStore?.getVoiceConfig();
    if (!snapshot) return { config: {}, configuredSecrets: [], updatedAt: null };
    const safe = maskVoiceConfig(snapshot.config) as Record<string, unknown>;
    for (const path of snapshot.configuredSecrets) {
      const [section, key] = path.split(".");
      if (!section || !key) continue;
      const sectionValue = (safe[section] ?? {}) as Record<string, unknown>;
      sectionValue[`${key}Configured`] = true;
      safe[section] = sectionValue;
    }
    return {
      config: safe,
      configuredSecrets: snapshot.configuredSecrets,
      updatedAt: snapshot.updatedAt.toISOString(),
    };
  }

  function capabilitiesFor(call: CallRecord): Iterable<string> | undefined {
    if (call.provider === "faratamas")
      return providers.faratamas?.getCapabilities();
    if (call.provider === "asterisk") {
      return options.pbx.getCapabilities?.();
    }
    return undefined;
  }

  async function authenticate(
    request: IncomingMessage,
    rawBody: SignatureBody,
  ): Promise<{ siteKey: string; config: VoiceSiteConfig }> {
    const siteKey = header(request, "x-voice-site");
    const timestamp = header(request, "x-voice-timestamp");
    const signature = header(request, "x-voice-signature");
    const config = siteKey ? options.sites[siteKey] : undefined;
    if (
      !siteKey ||
      !timestamp ||
      !signature ||
      !config ||
      !verifySignature(
        config.secret,
        timestamp,
        rawBody,
        signature,
        Math.floor(now() / 1000),
        SIGNATURE_SKEW_SECONDS,
      )
    ) {
      throw new GatewayError(
        "احراز هویت درخواست نامعتبر است.",
        "UNAUTHORIZED",
        401,
      );
    }
    return { siteKey, config };
  }

  async function updateFromProviderResult(
    siteKey: string,
    call: CallRecord,
    result: {
      provider?: VoiceProvider;
      providerCallId?: string;
      gatewayCallId?: string;
      state: CallState;
      recording: RecordingState;
      recordingKey?: string;
    },
  ) {
    const providerCallId = result.providerCallId ?? result.gatewayCallId;
    const updated = await options.store.updateCall(siteKey, call.id, {
      ...(result.provider ? { provider: result.provider } : {}),
      ...(providerCallId
        ? { gatewayCallId: providerCallId, providerCallId }
        : {}),
      state: result.state,
      recordingState: result.recording,
      ...(result.recordingKey ? { recordingKey: result.recordingKey } : {}),
      ...(result.state === "connected" ? { connectedAt: new Date() } : {}),
    });
    return updated;
  }

  async function notify(
    siteConfig: VoiceSiteConfig,
    call: CallRecord,
  ): Promise<void> {
    await deliverCallback(siteConfig, call, fetcher);
  }

  async function assertReadyForCall(
    provider: VoiceProvider | undefined,
  ): Promise<void> {
    const storeReady = await options.store.isReady();
    const pbxReady = options.pbx.isReady ? await options.pbx.isReady() : true;
    const recordingStoreReady = options.recordings.isReady
      ? await options.recordings.isReady()
      : true;
    const selectedProvider = provider ? providers[provider] : undefined;
    const providerReady = provider
      ? await selectedProvider?.isReady()
      : undefined;
    const providerOwnsRecording = provider
      ? selectedProvider?.getCapabilities().has("recording") === true
      : options.pbx.getCapabilities?.().has("recording") === true;
    const transportReady = provider ? providerReady === true : pbxReady;
    if (!storeReady || !transportReady || (!recordingStoreReady && !providerOwnsRecording)) {
      throw new GatewayError(
        "مرکز تماس هنوز برای شروع تماس آماده نیست؛ ابتدا readiness را بررسی کنید.",
        "NOT_READY",
        503,
        true,
      );
    }
  }

  async function handle(
    request: IncomingMessage,
    response: ServerResponse,
  ): Promise<void> {
    if (request.method === "GET" && request.url?.split("?")[0] === "/healthz") {
      writeJson(response, 200, { ok: true, service: "voice-gateway" });
      return;
    }
    if (request.method === "GET" && request.url?.split("?")[0] === "/readyz") {
      const storeReady = await options.store.isReady();
      const pbxReady = (await options.pbx.isReady?.()) ?? false;
      const recordingReady = (await options.recordings.isReady?.()) ?? true;
      const pbxRecordingReady =
        options.pbx.getCapabilities?.().has("recording") === true;
      const ready = storeReady && pbxReady && (recordingReady || pbxRecordingReady);
      writeJson(
        response,
        ready ? 200 : 503,
        ready ? { ok: true } : { ok: false, code: "NOT_READY" },
      );
      return;
    }

    const rawBody = await readBody(request);
    const { siteKey, config } = await authenticate(request, rawBody);
    const parts = pathParts(request);
    const isVoiceMessageUpload =
      request.method === "POST" &&
      parts.length === 2 &&
      parts[0] === "v1" &&
      parts[1] === "voice-messages";
    const body =
      request.method === "POST" || request.method === "PATCH"
        ? isVoiceMessageUpload
          ? {}
          : parseBody(rawBody)
        : {};

    if (
      request.method === "GET" &&
      parts.length === 2 &&
      parts[0] === "v1" &&
      parts[1] === "readiness"
    ) {
      const providerEntries: Record<string, unknown> = {};
      const pbxReady = (await options.pbx.isReady?.()) ?? false;
      providerEntries.asterisk = options.pbx.getReadiness
        ? await options.pbx.getReadiness()
        : {
            provider: "asterisk",
            ready: pbxReady,
            capabilities: [...(options.pbx.getCapabilities?.() ?? [])],
            ...(pbxReady ? {} : { code: "PBX_UNAVAILABLE" }),
          };
      for (const [name, adapter] of Object.entries(providers)) {
        if (adapter) providerEntries[name] = await adapter.getReadiness();
      }
      const storeReady = await options.store.isReady();
      const recordingReady = (await options.recordings.isReady?.()) ?? true;
      const pbxRecordingReady =
        options.pbx.getCapabilities?.().has("recording") === true;
      const providerReady = Object.values(providers).some(Boolean)
        ? (
            await Promise.all(
              Object.values(providers).map((adapter) =>
                adapter ? adapter.isReady() : Promise.resolve(false),
              ),
            )
          ).some(Boolean)
        : false;
      const ready =
        storeReady &&
        ((pbxReady && (recordingReady || pbxRecordingReady)) || providerReady);
      writeJson(response, ready ? 200 : 503, {
        ok: ready,
        code: ready ? undefined : "NOT_READY",
        providers: providerEntries,
      });
      return;
    }

    if (
      (request.method === "GET" || request.method === "PATCH") &&
      parts.length === 3 &&
      parts[0] === "v1" &&
      parts[1] === "admin" &&
      parts[2] === "config"
    ) {
      if (header(request, "x-voice-admin") !== "config")
        throw new GatewayError("دسترسی مدیریت تنظیمات لازم است.", "UNAUTHORIZED", 401);
      if (!options.configStore)
        throw new GatewayError("ذخیرهٔ تنظیمات تماس در دسترس نیست.", "PBX_UNAVAILABLE", 503, true);
      if (request.method === "GET") {
        writeJson(response, 200, { ok: true, ...(await publicVoiceConfig()) });
        return;
      }
      const parsed = parseVoiceConfigPatch(body);
      if (!parsed.ok)
        throw new GatewayError(parsed.issues.join(" "), "INVALID_REQUEST", 400);
      const snapshot = await options.configStore.updateVoiceConfig(parsed.value, options.encryptionKey);
      let apply: { applied: boolean; note?: string } = {
        applied: false,
        note: "برای اعمال کامل، تنظیمات host یا provider بررسی شود.",
      };
      if (options.onVoiceConfigChanged) {
        const resolved = await options.configStore.getResolvedVoiceConfig(options.encryptionKey);
        if (resolved) apply = await options.onVoiceConfigChanged(resolved);
      }
      const safe = maskVoiceConfig(snapshot.config) as Record<string, unknown>;
      for (const path of snapshot.configuredSecrets) {
        const [section, key] = path.split(".");
        if (!section || !key) continue;
        const sectionValue = (safe[section] ?? {}) as Record<string, unknown>;
        sectionValue[`${key}Configured`] = true;
        safe[section] = sectionValue;
      }
      writeJson(response, 200, {
        ok: true,
        config: safe,
        configuredSecrets: snapshot.configuredSecrets,
        updatedAt: snapshot.updatedAt.toISOString(),
        ...apply,
      });
      return;
    }

    if (
      request.method === "GET" &&
      parts.length === 2 &&
      parts[0] === "v1" &&
      parts[1] === "agents"
    ) {
      const agents = await options.store.listAgents(siteKey);
      writeJson(response, 200, { ok: true, items: agents.map(publicAgent) });
      return;
    }

    if (
      request.method === "GET" &&
      parts.length === 2 &&
      parts[0] === "v1" &&
      parts[1] === "extensions"
    ) {
      const adapter = providers.faratamas;
      if (!adapter?.getExtensions)
        throw new GatewayError(
          "داخلی‌ها توسط provider فعال پشتیبانی نمی‌شوند.",
          "PROVIDER_UNSUPPORTED",
          501,
        );
      const result = await adapter.getExtensions();
      writeJson(response, 200, {
        ok: true,
        provider: adapter.provider,
        data: result.body,
      });
      return;
    }

    if (
      request.method === "GET" &&
      parts.length === 3 &&
      parts[0] === "v1" &&
      parts[1] === "extensions" &&
      parts[2] === "stats"
    ) {
      const adapter = providers.faratamas;
      if (!adapter?.getExtensionStats)
        throw new GatewayError(
          "آمار داخلی‌ها توسط provider فعال پشتیبانی نمی‌شوند.",
          "PROVIDER_UNSUPPORTED",
          501,
        );
      const result = await adapter.getExtensionStats();
      writeJson(response, 200, {
        ok: true,
        provider: adapter.provider,
        data: result.body,
      });
      return;
    }

    if (
      request.method === "GET" &&
      parts.length === 2 &&
      parts[0] === "v1" &&
      parts[1] === "voice-messages"
    ) {
      const adapter = providers.faratamas;
      if (!adapter?.listVoiceMessages)
        throw new GatewayError(
          "پیام صوتی توسط provider فعال پشتیبانی نمی‌شود.",
          "PROVIDER_UNSUPPORTED",
          501,
        );
      const result = await adapter.listVoiceMessages();
      writeJson(response, 200, {
        ok: true,
        provider: adapter.provider,
        data: result.body,
      });
      return;
    }

    if (
      request.method === "POST" &&
      parts.length === 2 &&
      parts[0] === "v1" &&
      parts[1] === "agents"
    ) {
      const label = stringField(body, "label", 120);
      const destination = stringField(body, "destination", 128);
      if (!label || !destination || !validDestination(destination)) {
        throw new GatewayError(
          "نام خط یا مقصد تماس نامعتبر است.",
          "INVALID_REQUEST",
          400,
        );
      }
      if (typeof body.siteKey === "string" && body.siteKey !== siteKey)
        throw new GatewayError("شناسهٔ سایت نامعتبر است.", "UNAUTHORIZED", 401);
      const agent = await options.store.createAgent({
        siteKey,
        label,
        destination,
        encryptionKey: options.encryptionKey,
      });
      writeJson(response, 201, publicAgent(agent));
      return;
    }

    if (
      request.method === "POST" &&
      parts.length === 2 &&
      parts[0] === "v1" &&
      parts[1] === "voice-messages"
    ) {
      const adapter = providers.faratamas;
      if (!adapter?.createVoiceMessage)
        throw new GatewayError(
          "ساخت پیام صوتی توسط provider فعال پشتیبانی نمی‌شود.",
          "PROVIDER_UNSUPPORTED",
          501,
        );
      const result = await adapter.createVoiceMessage(
        parseVoiceMessageMultipart(rawBody, header(request, "content-type")),
      );
      writeJson(
        response,
        result.status >= 200 && result.status < 300 ? 201 : result.status,
        { ok: true, provider: adapter.provider, data: result.body },
      );
      return;
    }

    if (
      request.method === "DELETE" &&
      parts.length === 3 &&
      parts[0] === "v1" &&
      parts[1] === "voice-messages"
    ) {
      const adapter = providers.faratamas;
      if (!adapter?.deleteVoiceMessage)
        throw new GatewayError(
          "حذف پیام صوتی توسط provider فعال پشتیبانی نمی‌شود.",
          "PROVIDER_UNSUPPORTED",
          501,
        );
      const result = await adapter.deleteVoiceMessage(parts[2] ?? "");
      writeJson(response, 200, {
        ok: true,
        provider: adapter.provider,
        data: result.body,
      });
      return;
    }

    if (
      request.method === "PATCH" &&
      parts.length === 3 &&
      parts[0] === "v1" &&
      parts[1] === "agents"
    ) {
      const label =
        body.label === undefined ? undefined : stringField(body, "label", 120);
      const destination =
        body.destination === undefined
          ? undefined
          : stringField(body, "destination", 128);
      const enabled =
        body.enabled === undefined
          ? undefined
          : body.enabled === true || body.enabled === false
            ? body.enabled
            : undefined;
      if (body.label !== undefined && !label) {
        throw new GatewayError(
          "نام خط تماس نامعتبر است.",
          "INVALID_REQUEST",
          400,
        );
      }
      if (
        body.destination !== undefined &&
        (!destination || !validDestination(destination))
      ) {
        throw new GatewayError(
          "مقصد خط تماس نامعتبر است.",
          "INVALID_REQUEST",
          400,
        );
      }
      if (body.enabled !== undefined && enabled === undefined) {
        throw new GatewayError(
          "وضعیت خط تماس نامعتبر است.",
          "INVALID_REQUEST",
          400,
        );
      }
      const agent = await options.store.updateAgent(siteKey, parts[2] ?? "", {
        ...(label ? { label } : {}),
        ...(destination
          ? { destination, encryptionKey: options.encryptionKey }
          : {}),
        ...(enabled !== undefined ? { enabled } : {}),
      });
      writeJson(response, 200, publicAgent(agent));
      return;
    }

    if (
      request.method === "POST" &&
      parts.length === 4 &&
      parts[0] === "v1" &&
      parts[1] === "agents" &&
      parts[3] === "disable"
    ) {
      const agent = await options.store.updateAgent(siteKey, parts[2] ?? "", {
        enabled: false,
      });
      writeJson(response, 200, publicAgent(agent));
      return;
    }

    if (
      parts.length === 2 &&
      parts[0] === "v1" &&
      parts[1] === "calls" &&
      request.method === "POST"
    ) {
      const requestedProvider =
        body.provider === undefined
          ? undefined
          : stringField(body, "provider", 32);
      if (body.provider !== undefined && !requestedProvider) {
        throw new GatewayError("provider نامعتبر است.", "INVALID_REQUEST", 400);
      }
      if (
        requestedProvider &&
        requestedProvider !== "faratamas" &&
        requestedProvider !== "asterisk"
      ) {
        throw new GatewayError(
          "provider پشتیبانی نمی‌شود.",
          "PROVIDER_UNSUPPORTED",
          501,
        );
      }
      const provider =
        requestedProvider === "faratamas"
          ? providerAdapter("faratamas")
          : undefined;
      if (requestedProvider === "faratamas" && !provider) {
        throw new GatewayError(
          "provider هنوز در gateway تنظیم نشده است.",
          "PROVIDER_UNSUPPORTED",
          501,
        );
      }
      const agentId = stringField(body, "agentId", 160);
      const customerNumber = stringField(body, "customerNumber", 32);
      const requestedOperationId = stringField(body, "operationId", 160);
      const idempotencyKey = header(request, "idempotency-key");
      const directPbxCall =
        requestedProvider === "asterisk" && options.pbx.directOutbound === true;
      if (
        (!provider && !agentId && !directPbxCall) ||
        !customerNumber ||
        !requestedOperationId ||
        !idempotencyKey ||
        idempotencyKey.length > 160
      ) {
        throw new GatewayError(
          "شناسه خط، شماره مشتری، عملیات و کلید یکتا الزامی است.",
          "INVALID_REQUEST",
          400,
        );
      }
      if (body.record !== true)
        throw new GatewayError(
          "تماس بدون ضبط مجاز نیست.",
          "RECORDING_UNAVAILABLE",
          400,
        );
      const normalizedPhone = normalizeIranPhoneNumber(customerNumber);
      if (!normalizedPhone)
        throw new GatewayError("شماره مشتری معتبر نیست.", "INVALID_PHONE", 400);
      await assertReadyForCall(provider?.provider);
      const existing = await options.store.findByIdempotency(
        siteKey,
        idempotencyKey,
      );
      if (existing) {
        writeJson(
          response,
          200,
          publicCall(existing, capabilitiesFor(existing)),
        );
        return;
      }
      const resolvedAgentId = agentId ?? `${requestedProvider}-provider`;
      let destination: string | undefined;
      if (!provider && !directPbxCall) {
        const agent = await options.store.findAgent(siteKey, resolvedAgentId);
        if (!agent)
          throw new GatewayError(
            "خط تماس فعال پیدا نشد.",
            "NO_AGENT_ENDPOINT",
            409,
          );
        try {
          destination = decryptSecret(
            agent.encryptedDestination,
            options.encryptionKey,
          );
        } catch {
          throw new GatewayError(
            "تنظیمات خط تماس قابل استفاده نیست.",
            "NO_AGENT_ENDPOINT",
            503,
            true,
          );
        }
      }
      let call: CallRecord;
      try {
        call = await options.store.createCall({
          siteKey,
          ...(provider ? { provider: provider.provider } : {}),
          operationId: requestedOperationId,
          idempotencyKey,
          agentId: resolvedAgentId,
          customerPhoneMasked: maskPhoneNumber(normalizedPhone),
          ...(options.phoneHashSalt
            ? {
                customerPhoneHash: hashPhone(
                  normalizedPhone,
                  options.phoneHashSalt,
                ),
              }
            : {}),
          recordingState: "pending",
        });
      } catch (error) {
        if (
          error instanceof GatewayError &&
          error.code === "DUPLICATE_OPERATION"
        ) {
          const duplicate = await options.store.findByIdempotency(
            siteKey,
            idempotencyKey,
          );
          if (duplicate) {
            writeJson(
              response,
              200,
              publicCall(duplicate, capabilitiesFor(duplicate)),
            );
            return;
          }
        }
        throw error;
      }
      try {
        let gatewayCallId: string;
        let providerCallId: string | undefined;
        let providerName: VoiceProvider | undefined;
        let callState: CallState;
        let recordingState: RecordingState;
        let recordingKey: string | undefined;
        if (provider) {
          const from = stringField(body, "from", 128);
          const voiceMessageId = stringField(body, "voiceMessageId", 160);
          const retries =
            Number.isInteger(body.retries) && Number(body.retries) >= 0
              ? Math.min(Number(body.retries), 3)
              : undefined;
          const providerResult = await provider.originate({
            to: normalizedPhone,
            ...(from ? { from } : {}),
            ...(voiceMessageId ? { voiceMessageId } : {}),
            reference: requestedOperationId,
            ...(retries !== undefined ? { retries } : {}),
          });
          gatewayCallId = providerResult.providerCallId;
          providerCallId = providerResult.providerCallId;
          providerName = provider.provider;
          callState = providerResult.state;
          recordingState = providerResult.recording;
          recordingKey = providerResult.recordingKey;
        } else {
          const pbxResult = await options.pbx.originate({
            customerNumber: normalizedPhone,
            agentDestination: destination ?? "",
            recording: true,
          });
          gatewayCallId = pbxResult.gatewayCallId;
          providerCallId = pbxResult.gatewayCallId;
          providerName = pbxResult.provider;
          callState = pbxResult.state;
          recordingState = pbxResult.recording;
          recordingKey = pbxResult.recordingKey;
        }
        const updated = await options.store.updateCall(siteKey, call.id, {
          gatewayCallId,
          ...(providerName ? { provider: providerName } : {}),
          ...(providerCallId ? { providerCallId } : {}),
          state: callState,
          recordingState,
          ...(recordingKey ? { recordingKey } : {}),
          startedAt: new Date(),
          attempts: call.attempts + 1,
        });
        void notify(config, updated).catch(() => undefined);
        writeJson(
          response,
          202,
          publicCall(
            updated,
            provider
              ? provider.getCapabilities()
              : options.pbx.getCapabilities?.(),
          ),
        );
      } catch (error) {
        const retryable =
          error instanceof GatewayError ? error.retryable : true;
        const code =
          error instanceof GatewayError ? error.code : "PBX_UNAVAILABLE";
        const updated = await options.store.updateCall(siteKey, call.id, {
          state: retryable ? "pending_reconciliation" : "failed",
          errorCode:
            code === "INVALID_REQUEST" ||
            code === "UNAUTHORIZED" ||
            code === "NOT_FOUND" ||
            code === "NOT_READY"
              ? "CALL_FAILED"
              : code,
          errorMessage: redact(error),
          attempts: call.attempts + 1,
        });
        const safeError =
          error instanceof GatewayError
            ? error
            : new GatewayError(
                "مرکز تماس در دسترس نیست.",
                "PBX_UNAVAILABLE",
                502,
                true,
              );
        const result = publicError(safeError, updated);
        writeJson(response, result.status, result.payload);
      }
      return;
    }

    if (
      parts.length === 2 &&
      parts[0] === "v1" &&
      parts[1] === "calls" &&
      request.method === "GET"
    ) {
      const parsed = new URL(request.url ?? "/", "http://voice-gateway.local");
      const rawLimit = Number(parsed.searchParams.get("limit") ?? "50");
      const limit = Number.isInteger(rawLimit)
        ? Math.min(Math.max(rawLimit, 1), 100)
        : 50;
      const items = await options.store.listCalls(siteKey, limit);
      writeJson(response, 200, {
        ok: true,
        items: items.map((item) => publicCall(item, capabilitiesFor(item))),
      });
      return;
    }

    if (
      parts.length === 3 &&
      parts[0] === "v1" &&
      parts[1] === "calls" &&
      request.method === "GET"
    ) {
      const call = await findCallByRouteId(
        options.store,
        siteKey,
        parts[2] ?? "",
      );
      if (!call) throw new GatewayError("تماس پیدا نشد.", "NOT_FOUND", 404);
      writeJson(response, 200, publicCall(call, capabilitiesFor(call)));
      return;
    }

    if (
      parts.length === 4 &&
      parts[0] === "v1" &&
      parts[1] === "calls" &&
      parts[3] === "cancel" &&
      request.method === "POST"
    ) {
      const call = await findCallByRouteId(
        options.store,
        siteKey,
        parts[2] ?? "",
      );
      if (!call) throw new GatewayError("تماس پیدا نشد.", "NOT_FOUND", 404);
      if (!call.gatewayCallId)
        throw new GatewayError(
          "تماس هنوز شناسهٔ provider ندارد.",
          "PROVIDER_RESPONSE_INVALID",
          409,
          true,
        );
      const adapter =
        call.provider === "faratamas"
          ? providers.faratamas
          : call.provider === "asterisk"
            ? options.pbx
            : options.pbx;
      if (!adapter?.cancel)
        throw new GatewayError(
          "لغو تماس توسط provider پشتیبانی نمی‌شود.",
          "PROVIDER_UNSUPPORTED",
          501,
        );
      const result = await adapter.cancel(call.gatewayCallId);
      const updated = await updateFromProviderResult(siteKey, call, result);
      void notify(config, updated).catch(() => undefined);
      writeJson(response, 200, publicCall(updated, capabilitiesFor(updated)));
      return;
    }

    if (
      parts.length === 4 &&
      parts[0] === "v1" &&
      parts[1] === "calls" &&
      parts[3] === "actions" &&
      request.method === "POST"
    ) {
      const call = await findCallByRouteId(
        options.store,
        siteKey,
        parts[2] ?? "",
      );
      if (!call) throw new GatewayError("تماس پیدا نشد.", "NOT_FOUND", 404);
      const action = stringField(body, "action", 32) as
        VoiceCallAction | undefined;
      if (
        !action ||
        ![
          "hold",
          "resume",
          "mute",
          "unmute",
          "transfer",
          "dtmf",
          "cancel",
        ].includes(action)
      )
        throw new GatewayError(
          "عملیات تماس نامعتبر است.",
          "INVALID_REQUEST",
          400,
        );
      if (!call.gatewayCallId)
        throw new GatewayError(
          "تماس هنوز شناسهٔ provider ندارد.",
          "PROVIDER_RESPONSE_INVALID",
          409,
          true,
        );
      const adapter =
        call.provider === "faratamas"
          ? providers.faratamas
          : call.provider === "asterisk"
            ? options.pbx
            : options.pbx;
      if (!adapter?.performAction)
        throw new GatewayError(
          "این عملیات توسط provider پشتیبانی نمی‌شود.",
          "PROVIDER_UNSUPPORTED",
          501,
        );
      const result = await adapter.performAction(
        call.gatewayCallId,
        action,
        isRecord(body.payload) ? body.payload : undefined,
      );
      const updated = await updateFromProviderResult(siteKey, call, result);
      void notify(config, updated).catch(() => undefined);
      writeJson(response, 200, publicCall(updated, capabilitiesFor(updated)));
      return;
    }

    if (
      parts.length === 3 &&
      parts[0] === "v1" &&
      parts[1] === "calls" &&
      parts[2] === "live" &&
      request.method === "GET"
    ) {
      const items: unknown[] = [];
      if (options.pbx.listLiveCalls)
        items.push(...(await options.pbx.listLiveCalls()));
      for (const adapter of Object.values(providers)) {
        if (adapter) items.push(...(await adapter.listLiveCalls()));
      }
      writeJson(response, 200, { ok: true, items });
      return;
    }

    if (
      parts.length === 4 &&
      parts[0] === "v1" &&
      parts[1] === "calls" &&
      parts[3] === "reconcile" &&
      request.method === "POST"
    ) {
      const call = await findCallByRouteId(
        options.store,
        siteKey,
        parts[2] ?? "",
      );
      if (!call) throw new GatewayError("تماس پیدا نشد.", "NOT_FOUND", 404);
      if (!call.gatewayCallId)
        throw new GatewayError(
          "تماس هنوز شناسهٔ مرکز تماس ندارد.",
          "PBX_UNAVAILABLE",
          409,
          true,
        );
      const adapter =
        call.provider === "faratamas"
          ? providers.faratamas
          : call.provider === "asterisk"
            ? options.pbx
            : options.pbx;
      if (!adapter)
        throw new GatewayError(
          "provider تماس تنظیم نشده است.",
          "PROVIDER_UNSUPPORTED",
          501,
        );
      const result = await adapter.getCall(call.gatewayCallId);
      const updated = await updateFromProviderResult(siteKey, call, result);
      void notify(config, updated).catch(() => undefined);
      writeJson(response, 200, publicCall(updated, capabilitiesFor(updated)));
      return;
    }

    if (
      parts.length === 4 &&
      parts[0] === "v1" &&
      parts[1] === "calls" &&
      parts[3] === "recording" &&
      request.method === "GET"
    ) {
      const call = await findCallByRouteId(
        options.store,
        siteKey,
        parts[2] ?? "",
      );
      if (!call) throw new GatewayError("تماس پیدا نشد.", "NOT_FOUND", 404);
      if (!canServeRecording(call.recordingState, call.recordingKey))
        if (call.provider !== "faratamas")
          throw new GatewayError(
            "ضبط تماس هنوز آماده نیست.",
            "RECORDING_UNAVAILABLE",
            409,
            true,
          );
      if (call.provider === "asterisk" && call.recordingKey) {
        if (!options.pbx.getRecording)
          throw new GatewayError(
            "دریافت ضبط Asterisk توسط adapter فعال پشتیبانی نمی‌شود.",
            "PROVIDER_UNSUPPORTED",
            501,
          );
        const recording = await options.pbx.getRecording(call.recordingKey);
        if (recording.status === 204 || recording.body.byteLength === 0) {
          response.statusCode = 204;
          response.setHeader("cache-control", "no-store");
          response.end();
          return;
        }
        writeBytes(response, 200, recording.body, recording.contentType);
        return;
      }
      if (call.provider === "faratamas" && call.providerCallId) {
        const adapter = providers.faratamas;
        if (!adapter?.getRecording)
          throw new GatewayError(
            "ضبط فراتماس توسط adapter فعال پشتیبانی نمی‌شود.",
            "PROVIDER_UNSUPPORTED",
            501,
          );
        const recording = await adapter.getRecording(call.providerCallId);
        if (recording.status === 204 || recording.body.byteLength === 0) {
          response.statusCode = 204;
          response.setHeader("cache-control", "no-store");
          response.end();
          return;
        }
        writeBytes(response, 200, recording.body, recording.contentType);
        return;
      }
      const signed = await options.recordings.getSignedUrl({
        recordingKey: call.recordingKey as string,
        expiresInSeconds: 300,
      });
      writeJson(response, 200, signed);
      return;
    }

    throw new GatewayError("مسیر درخواست پیدا نشد.", "NOT_FOUND", 404);
  }

  return (request: IncomingMessage, response: ServerResponse) => {
    void handle(request, response).catch((error) => {
      const result = errorPayload(error);
      if (!response.headersSent) {
        const retryAfter =
          "retryAfterSeconds" in result.payload
            ? result.payload.retryAfterSeconds
            : undefined;
        if (typeof retryAfter === "number")
          response.setHeader("retry-after", String(retryAfter));
        writeJson(response, result.status, result.payload);
      } else response.end();
    });
  };
}
