import { isIP } from "node:net";

export type SipTransport = "udp" | "tcp" | "tls" | "ws" | "wss";

export interface AsteriskConfigPatch {
  baseUrl?: string;
  username?: string;
  password?: string;
  application?: string;
  allowInsecureLocal?: boolean;
  timeoutMs?: number;
}

export interface NexfonConfigPatch {
  enabled?: boolean;
  sipDomain?: string;
  transport?: SipTransport;
  port?: number;
  localPort?: number;
  username?: string;
  password?: string;
  callerId?: string;
  outboundPrefix?: string;
  extension?: string;
  endpointName?: string;
  directOutbound?: boolean;
  codecs?: string;
  dtmfMode?: "rfc4733" | "inband" | "info";
  displayName?: string;
  registrationExpirySeconds?: number;
}

export interface FaratamasConfigPatch {
  enabled?: boolean;
  baseUrl?: string;
  apiKey?: string;
  webhookSecret?: string;
  from?: string;
  timeoutMs?: number;
}

export interface VoiceConfigPatch {
  asterisk?: AsteriskConfigPatch;
  nexfon?: NexfonConfigPatch;
  faratamas?: FaratamasConfigPatch;
}

export const VOICE_SECRET_PATHS = [
  "asterisk.password",
  "nexfon.password",
  "faratamas.apiKey",
  "faratamas.webhookSecret",
] as const;

export type VoiceSecretPath = (typeof VOICE_SECRET_PATHS)[number];

const ASTERISK_KEYS = new Set([
  "baseUrl",
  "username",
  "password",
  "application",
  "allowInsecureLocal",
  "timeoutMs",
]);
const NEXFON_KEYS = new Set([
  "enabled",
  "sipDomain",
  "transport",
  "port",
  "localPort",
  "username",
  "password",
  "callerId",
  "outboundPrefix",
  "extension",
  "endpointName",
  "directOutbound",
  "codecs",
  "dtmfMode",
  "displayName",
  "registrationExpirySeconds",
]);
const FARATAMAS_KEYS = new Set([
  "enabled",
  "baseUrl",
  "apiKey",
  "webhookSecret",
  "from",
  "timeoutMs",
]);

export type VoiceConfigResult =
  | { ok: true; value: VoiceConfigPatch }
  | { ok: false; issues: string[] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown, field: string, max: number, issues: string[]) {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
    issues.push(`${field} باید متن غیرخالی و حداکثر ${max} کاراکتر باشد.`);
    return undefined;
  }
  return value.trim();
}

function validateUrl(
  value: unknown,
  field: string,
  options: { httpsOnly?: boolean; allowLocalHttp?: boolean; allowInsecureLocal?: boolean },
  issues: string[],
) {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.length > 512) {
    issues.push(`${field} باید URL معتبر باشد.`);
    return undefined;
  }
  let parsed: URL;
  try {
    parsed = new URL(value.trim());
  } catch {
    issues.push(`${field} باید URL معتبر باشد.`);
    return undefined;
  }
  const local = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  if (options.httpsOnly && parsed.protocol !== "https:") {
    issues.push(`${field} باید با HTTPS باشد.`);
  } else if (
    parsed.protocol !== "https:" &&
    !(options.allowLocalHttp && options.allowInsecureLocal === true && local)
  ) {
    issues.push(`${field} فقط HTTPS یا HTTP محلی با allowInsecureLocal را می‌پذیرد.`);
  }
  return parsed.toString().replace(/\/$/, "");
}

function validateObject(
  value: unknown,
  field: string,
  keys: Set<string>,
  issues: string[],
): Record<string, unknown> | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value)) {
    issues.push(`${field} باید شیء تنظیمات باشد.`);
    return undefined;
  }
  for (const key of Object.keys(value)) {
    if (!keys.has(key)) issues.push(`${field}.${key} فیلد ناشناخته است.`);
  }
  return value;
}

function validateTimeout(value: unknown, field: string, issues: string[]) {
  if (value === undefined) return undefined;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1_000 || value > 30_000) {
    issues.push(`${field} باید عدد صحیح بین ۱۰۰۰ و ۳۰۰۰۰ باشد.`);
    return undefined;
  }
  return value;
}

function validatePort(value: unknown, field: string, issues: string[]) {
  if (value === undefined) return undefined;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 65_535) {
    issues.push(`${field} باید پورت معتبر بین ۱ و ۶۵۵۳۵ باشد.`);
    return undefined;
  }
  return value;
}

function validatePositiveInteger(
  value: unknown,
  field: string,
  min: number,
  max: number,
  issues: string[],
) {
  if (value === undefined) return undefined;
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    issues.push(`${field} باید عدد صحیح بین ${min} و ${max} باشد.`);
    return undefined;
  }
  return value;
}

function validateSecret(value: unknown, field: string, issues: string[]) {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.trim().length < 8 || value.length > 32_000) {
    issues.push(`${field} باید حداقل ۸ کاراکتر باشد.`);
    return undefined;
  }
  return value.trim();
}

export function parseVoiceConfigPatch(input: unknown): VoiceConfigResult {
  if (!isRecord(input)) return { ok: false, issues: ["تنظیمات تماس باید شیء باشد."] };
  const issues: string[] = [];
  const asteriskInput = validateObject(input.asterisk, "asterisk", ASTERISK_KEYS, issues);
  const nexfonInput = validateObject(input.nexfon, "nexfon", NEXFON_KEYS, issues);
  const faratamasInput = validateObject(input.faratamas, "faratamas", FARATAMAS_KEYS, issues);

  const asterisk: AsteriskConfigPatch | undefined = asteriskInput
    ? (() => {
        const result: AsteriskConfigPatch = {};
        const baseUrl = validateUrl(
          asteriskInput.baseUrl,
          "asterisk.baseUrl",
          { allowLocalHttp: true, allowInsecureLocal: asteriskInput.allowInsecureLocal === true },
          issues,
        );
        const username = nonEmptyString(asteriskInput.username, "asterisk.username", 160, issues);
        const password = validateSecret(asteriskInput.password, "asterisk.password", issues);
        const application = nonEmptyString(asteriskInput.application, "asterisk.application", 160, issues);
        const timeoutMs = validateTimeout(asteriskInput.timeoutMs, "asterisk.timeoutMs", issues);
        if (baseUrl) result.baseUrl = baseUrl;
        if (username) result.username = username;
        if (password) result.password = password;
        if (application) result.application = application;
        if (asteriskInput.allowInsecureLocal !== undefined) {
          if (typeof asteriskInput.allowInsecureLocal === "boolean") result.allowInsecureLocal = asteriskInput.allowInsecureLocal;
          else issues.push("asterisk.allowInsecureLocal باید boolean باشد.");
        }
        if (timeoutMs !== undefined) result.timeoutMs = timeoutMs;
        return result;
      })()
    : undefined;

  const nexfon: NexfonConfigPatch | undefined = nexfonInput
    ? (() => {
        const result: NexfonConfigPatch = {};
        const sipDomain = nonEmptyString(nexfonInput.sipDomain, "nexfon.sipDomain", 253, issues);
        const port = validatePort(nexfonInput.port, "nexfon.port", issues);
        const localPort = validatePort(nexfonInput.localPort, "nexfon.localPort", issues);
        const username = nonEmptyString(nexfonInput.username, "nexfon.username", 160, issues);
        const password = validateSecret(nexfonInput.password, "nexfon.password", issues);
        const callerId = nonEmptyString(nexfonInput.callerId, "nexfon.callerId", 64, issues);
        const outboundPrefix = nonEmptyString(nexfonInput.outboundPrefix, "nexfon.outboundPrefix", 16, issues);
        const extension = nonEmptyString(nexfonInput.extension, "nexfon.extension", 64, issues);
        const endpointName = nonEmptyString(nexfonInput.endpointName, "nexfon.endpointName", 64, issues);
        const displayName = nonEmptyString(nexfonInput.displayName, "nexfon.displayName", 160, issues);
        const registrationExpirySeconds = validatePositiveInteger(
          nexfonInput.registrationExpirySeconds,
          "nexfon.registrationExpirySeconds",
          60,
          86_400,
          issues,
        );
        if (nexfonInput.enabled !== undefined) {
          if (typeof nexfonInput.enabled === "boolean") result.enabled = nexfonInput.enabled;
          else issues.push("nexfon.enabled باید boolean باشد.");
        }
        if (nexfonInput.directOutbound !== undefined) {
          if (typeof nexfonInput.directOutbound === "boolean") result.directOutbound = nexfonInput.directOutbound;
          else issues.push("nexfon.directOutbound باید boolean باشد.");
        }
        const codecs = nonEmptyString(nexfonInput.codecs, "nexfon.codecs", 128, issues);
        if (codecs && !/^[A-Za-z0-9_, -]+$/.test(codecs)) issues.push("nexfon.codecs معتبر نیست.");
        if (codecs) result.codecs = codecs;
        if (nexfonInput.dtmfMode !== undefined) {
          const dtmfMode = nexfonInput.dtmfMode;
          if (dtmfMode === "rfc4733" || dtmfMode === "inband" || dtmfMode === "info")
            result.dtmfMode = dtmfMode;
          else issues.push("nexfon.dtmfMode معتبر نیست.");
        }
        if (sipDomain) result.sipDomain = sipDomain;
        if (nexfonInput.transport !== undefined) {
          if (["udp", "tcp", "tls", "ws", "wss"].includes(String(nexfonInput.transport))) result.transport = nexfonInput.transport as SipTransport;
          else issues.push("nexfon.transport معتبر نیست.");
        }
        if (port !== undefined) result.port = port;
        if (localPort !== undefined) result.localPort = localPort;
        if (username) result.username = username;
        if (password) result.password = password;
        if (callerId) result.callerId = callerId;
        if (outboundPrefix) result.outboundPrefix = outboundPrefix;
        if (extension) result.extension = extension;
        if (endpointName) result.endpointName = endpointName;
        if (displayName) result.displayName = displayName;
        if (registrationExpirySeconds !== undefined)
          result.registrationExpirySeconds = registrationExpirySeconds;
        return result;
      })()
    : undefined;

  const faratamas: FaratamasConfigPatch | undefined = faratamasInput
    ? (() => {
        const result: FaratamasConfigPatch = {};
        const baseUrl = validateUrl(faratamasInput.baseUrl, "faratamas.baseUrl", { httpsOnly: true }, issues);
        const apiKey = validateSecret(faratamasInput.apiKey, "faratamas.apiKey", issues);
        const webhookSecret = validateSecret(faratamasInput.webhookSecret, "faratamas.webhookSecret", issues);
        const from = nonEmptyString(faratamasInput.from, "faratamas.from", 64, issues);
        const timeoutMs = validateTimeout(faratamasInput.timeoutMs, "faratamas.timeoutMs", issues);
        if (faratamasInput.enabled !== undefined) {
          if (typeof faratamasInput.enabled === "boolean") result.enabled = faratamasInput.enabled;
          else issues.push("faratamas.enabled باید boolean باشد.");
        }
        if (baseUrl) result.baseUrl = baseUrl;
        if (apiKey) result.apiKey = apiKey;
        if (webhookSecret) result.webhookSecret = webhookSecret;
        if (from) result.from = from;
        if (timeoutMs !== undefined) result.timeoutMs = timeoutMs;
        return result;
      })()
    : undefined;

  if (issues.length) return { ok: false, issues };
  return {
    ok: true,
    value: {
      ...(asterisk ? { asterisk } : {}),
      ...(nexfon ? { nexfon } : {}),
      ...(faratamas ? { faratamas } : {}),
    },
  };
}

export function maskVoiceConfig(value: VoiceConfigPatch): Record<string, unknown> {
  const maskSection = (section: Record<string, unknown> | undefined) => {
    if (!section) return undefined;
    const { password, apiKey, webhookSecret, ...safe } = section;
    return {
      ...safe,
      ...(password !== undefined ? { passwordConfigured: true } : {}),
      ...(apiKey !== undefined ? { apiKeyConfigured: true } : {}),
      ...(webhookSecret !== undefined ? { webhookSecretConfigured: true } : {}),
    };
  };
  return {
    ...(value.asterisk ? { asterisk: maskSection(value.asterisk as Record<string, unknown>) } : {}),
    ...(value.nexfon ? { nexfon: maskSection(value.nexfon as Record<string, unknown>) } : {}),
    ...(value.faratamas ? { faratamas: maskSection(value.faratamas as Record<string, unknown>) } : {}),
  };
}

function cloneSection<T extends object>(section: T | undefined): T | undefined {
  return section ? { ...section } : undefined;
}

export function mergeVoiceConfig(
  current: VoiceConfigPatch | undefined,
  patch: VoiceConfigPatch,
): VoiceConfigPatch {
  return {
    ...(current?.asterisk || patch.asterisk
      ? { asterisk: { ...cloneSection(current?.asterisk), ...cloneSection(patch.asterisk) } }
      : {}),
    ...(current?.nexfon || patch.nexfon
      ? { nexfon: { ...cloneSection(current?.nexfon), ...cloneSection(patch.nexfon) } }
      : {}),
    ...(current?.faratamas || patch.faratamas
      ? { faratamas: { ...cloneSection(current?.faratamas), ...cloneSection(patch.faratamas) } }
      : {}),
  };
}

function getPath(value: VoiceConfigPatch, path: VoiceSecretPath): string | undefined {
  const [section, key] = path.split(".") as ["asterisk" | "nexfon" | "faratamas", string];
  const sectionValue = value[section] as Record<string, unknown> | undefined;
  const candidate = sectionValue?.[key];
  return typeof candidate === "string" && candidate ? candidate : undefined;
}

function setPath(value: VoiceConfigPatch, path: VoiceSecretPath, secret: string): void {
  const [section, key] = path.split(".") as ["asterisk" | "nexfon" | "faratamas", string];
  const target = (value[section] ??= {}) as Record<string, unknown>;
  target[key] = secret;
}

export function splitVoiceConfig(value: VoiceConfigPatch): {
  publicConfig: VoiceConfigPatch;
  secrets: Partial<Record<VoiceSecretPath, string>>;
} {
  const publicConfig = mergeVoiceConfig(undefined, value);
  const secrets: Partial<Record<VoiceSecretPath, string>> = {};
  for (const path of VOICE_SECRET_PATHS) {
    const secret = getPath(value, path);
    if (!secret) continue;
    secrets[path] = secret;
    const [section, key] = path.split(".") as ["asterisk" | "nexfon" | "faratamas", string];
    const target = publicConfig[section] as Record<string, unknown> | undefined;
    if (target) delete target[key];
  }
  return { publicConfig, secrets };
}

export function applyVoiceSecrets(
  value: VoiceConfigPatch,
  secrets: Partial<Record<VoiceSecretPath, string>>,
): VoiceConfigPatch {
  const resolved = mergeVoiceConfig(undefined, value);
  for (const [path, secret] of Object.entries(secrets) as Array<[VoiceSecretPath, string]>) {
    setPath(resolved, path, secret);
  }
  return resolved;
}

export function configuredVoiceSecretPaths(
  secrets: Partial<Record<VoiceSecretPath, string>>,
): VoiceSecretPath[] {
  return VOICE_SECRET_PATHS.filter((path) => Boolean(secrets[path]));
}

export function isValidSipHost(value: string): boolean {
  return Boolean(value && (isIP(value) || /^[A-Za-z0-9.-]+$/.test(value)));
}
