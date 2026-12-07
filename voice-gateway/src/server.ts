import { createServer } from "node:http";

import { createGatewayApp } from "./app.js";
import { AsteriskPbxAdapter } from "./asterisk.js";
import type { VoiceConfigPatch } from "./config.js";
import { CommandPjsipConfigSync, type PjsipSyncInput } from "./pjsip.js";
import { UnconfiguredPbxAdapter } from "./pbx.js";
import { ReloadablePbxAdapter } from "./pbx.js";
import {
  FaratamasVoiceAdapter,
  ReloadableVoiceProviderAdapter,
} from "./providers.js";
import { UnavailableRecordingStore } from "./recordings.js";
import {
  MongoCallStore,
  UnavailableCallStore,
  type CallStore,
  type VoiceConfigStore,
} from "./store.js";

const port = Number(process.env.PORT ?? 8787);
const mongoUri = process.env.MONGODB_URI;
const mongoDbName = process.env.MONGODB_DB_NAME ?? "voice_gateway";
const encryptionKey = process.env.VOICE_DATA_ENCRYPTION_KEY;
const sitesJson = process.env.VOICE_SITES_JSON;
const fallbackSiteKey = process.env.VOICE_SITE_KEY;
const fallbackSiteSecret = process.env.VOICE_SITE_SHARED_SECRET;
const pjsipSync = process.env.ASTERISK_PJSIP_SYNC_COMMAND?.trim()
  ? new CommandPjsipConfigSync(
      process.env.ASTERISK_PJSIP_SYNC_COMMAND.trim(),
      (process.env.ASTERISK_PJSIP_SYNC_COMMAND_ARGS ?? "")
        .trim()
        .split(/\s+/)
        .filter(Boolean),
    )
  : undefined;

if (
  !mongoUri ||
  !encryptionKey ||
  (!sitesJson && (!fallbackSiteKey || !fallbackSiteSecret))
) {
  throw new Error(
    "MONGODB_URI, VOICE_DATA_ENCRYPTION_KEY and VOICE_SITES_JSON (or single-site credentials) are required.",
  );
}

let sites: Record<string, { secret: string; callbackUrl?: string }>;
if (sitesJson) {
  try {
    const parsed: unknown = JSON.parse(sitesJson);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      throw new Error("invalid sites");
    sites = parsed as Record<string, { secret: string; callbackUrl?: string }>;
    if (
      Object.keys(sites).length === 0 ||
      Object.values(sites).some(
        (site) => !site || typeof site.secret !== "string" || !site.secret,
      )
    )
      throw new Error("invalid site config");
  } catch {
    throw new Error("VOICE_SITES_JSON is invalid.");
  }
} else {
  sites = {
    [fallbackSiteKey as string]: {
      secret: fallbackSiteSecret as string,
      ...(process.env.VOICE_CALLBACK_URL
        ? { callbackUrl: process.env.VOICE_CALLBACK_URL }
        : {}),
    },
  };
}

let store: CallStore & VoiceConfigStore & { close?: () => Promise<void> };
try {
  store = await MongoCallStore.connect(mongoUri, mongoDbName);
} catch {
  // Keep the process alive for health/readiness probes; PM2 must not turn a Mongo outage into a restart loop.
  store = new UnavailableCallStore();
}
const callbackUrl = process.env.VOICE_CALLBACK_URL;
const phoneHashSalt = process.env.VOICE_PHONE_HASH_SALT;
let storedVoiceConfig: VoiceConfigPatch | undefined;
try {
  if ("getResolvedVoiceConfig" in store && typeof store.getResolvedVoiceConfig === "function") {
    storedVoiceConfig = await store.getResolvedVoiceConfig(encryptionKey);
  }
} catch {
  // The env configuration remains the safe bootstrap source when the config
  // collection is unavailable during process startup.
}

function asteriskFromConfig(config: VoiceConfigPatch | undefined) {
  const asterisk = config?.asterisk;
  const nexfon = config?.nexfon;
  const baseUrl = asterisk?.baseUrl?.trim() || process.env.ASTERISK_ARI_BASE_URL?.trim();
  const username = asterisk?.username?.trim() || process.env.ASTERISK_ARI_USERNAME?.trim();
  const password = asterisk?.password || process.env.ASTERISK_ARI_PASSWORD;
  const application = asterisk?.application?.trim() || process.env.ASTERISK_ARI_APPLICATION?.trim();
  if (!baseUrl || !username || !password || !application) return new UnconfiguredPbxAdapter();
  const nexfonEnabled =
    nexfon?.enabled === true ||
    (nexfon?.enabled === undefined &&
      Boolean(
        process.env.NEXFON_SIP_DOMAIN?.trim() &&
          process.env.NEXFON_SIP_USERNAME?.trim() &&
          process.env.NEXFON_SIP_PASSWORD,
      ));
  const sipEndpoint =
    nexfon?.endpointName?.trim() ||
    process.env.NEXFON_SIP_ENDPOINT?.trim() ||
    "nexfon-outbound";
  if (!nexfonEnabled) return new UnconfiguredPbxAdapter();
  return new AsteriskPbxAdapter({
    baseUrl,
    username,
    password,
    application,
    ...(asterisk?.allowInsecureLocal === true || process.env.ASTERISK_ALLOW_INSECURE_LOCAL === "true"
      ? { allowInsecureLocal: true }
      : {}),
    ...(asterisk?.timeoutMs ? { timeoutMs: asterisk.timeoutMs } : {}),
    sipEndpoint,
    requireSipEndpoint: true,
    directOutbound: nexfon?.directOutbound === true,
  });
}

async function applyStoredPjsipConfig(config: VoiceConfigPatch | undefined): Promise<void> {
  if (!pjsipSync || config?.nexfon?.enabled !== true) return;
  try {
    await pjsipSync.apply({
      ...config.nexfon,
      endpointName: config.nexfon.endpointName?.trim() || "nexfon-outbound",
    } as PjsipSyncInput);
  } catch {
    // Readiness remains false until the admin saves a valid configuration and
    // the root-owned sync helper can reload PJSIP successfully.
  }
}

const pbx = new ReloadablePbxAdapter(asteriskFromConfig(storedVoiceConfig));
await applyStoredPjsipConfig(storedVoiceConfig);
function faratamasFromConfig(config: VoiceConfigPatch | undefined) {
  const faratamas = config?.faratamas;
  const enabled = faratamas?.enabled ?? process.env.FARATAMAS_ENABLED !== "false";
  const apiKey = faratamas?.apiKey?.trim() || process.env.FARATAMAS_API_KEY?.trim();
  if (!enabled || !apiKey) return undefined;
  const defaultFrom = faratamas?.from?.trim() || process.env.FARATAMAS_FROM?.trim();
  const timeoutMs = faratamas?.timeoutMs ?? Number(process.env.FARATAMAS_REQUEST_TIMEOUT_MS);
  return new FaratamasVoiceAdapter({
    apiKey,
    baseUrl:
      faratamas?.baseUrl?.trim() ||
      process.env.FARATAMAS_API_BASE_URL?.trim() ||
      "https://api.faratamas.com/developer/v1",
    ...(defaultFrom ? { defaultFrom } : {}),
    ...(Number.isFinite(timeoutMs) && timeoutMs > 0 ? { timeoutMs } : {}),
  });
}
const faratamas = new ReloadableVoiceProviderAdapter(
  faratamasFromConfig(storedVoiceConfig),
);
const app = createGatewayApp({
  store,
  pbx,
  recordings: new UnavailableRecordingStore(),
  encryptionKey,
  configStore: store,
  onVoiceConfigChanged: async (config) => {
    try {
      pbx.setDelegate(asteriskFromConfig(config));
      faratamas.setDelegate(faratamasFromConfig(config));
      const configured = pbx.getCapabilities().size > 0 || faratamas.getCapabilities().size > 0;
      let pjsipNote: string | undefined;
      let pjsipApplied = config.nexfon?.enabled !== true;
      if (config.nexfon?.enabled === true) {
        if (!pjsipSync) {
          pjsipNote = "تنظیمات ذخیره شد اما helper امن PJSIP روی سرور نصب نیست.";
        } else {
          try {
            const input = {
              ...config.nexfon,
              endpointName: config.nexfon.endpointName?.trim() || "nexfon-outbound",
            } as PjsipSyncInput;
            const result = await pjsipSync.apply(input);
            pjsipApplied = result.applied;
            pjsipNote = result.note;
          } catch {
            pjsipNote = "تنظیمات SIP ذخیره شد اما reload امن PJSIP ناموفق بود؛ readiness سبز نمی‌شود.";
          }
        }
      }
      return {
        applied: configured && pjsipApplied,
        ...(configured && pjsipApplied
          ? { note: "تنظیمات providerهای تماس در runtime اعمال شد." }
          : {
              note:
                pjsipNote ??
                "تنظیمات ذخیره شد؛ برای آماده‌شدن ARI، فراتماس یا ثبت SIP باید وضعیت readiness بررسی شود.",
            }),
      };
    } catch {
      pbx.setDelegate(new UnconfiguredPbxAdapter());
      faratamas.setDelegate(undefined);
      return {
        applied: false,
        note: "تنظیمات ذخیره شد اما اعمال runtime ناموفق بود؛ readiness را بررسی کنید.",
      };
    }
  },
  ...(phoneHashSalt ? { phoneHashSalt } : {}),
  sites: Object.fromEntries(
    Object.entries(sites).map(([key, value]) => [
      key,
      {
        ...value,
        ...(value.callbackUrl ? {} : callbackUrl ? { callbackUrl } : {}),
      },
    ]),
  ),
  ...(faratamas ? { providers: { faratamas } } : {}),
});

const server = createServer(app);
server.listen(port, "127.0.0.1", () => {
  console.log(`voice-gateway listening on 127.0.0.1:${port}`);
});

const shutdown = async () => {
  server.close();
  await store.close?.();
  process.exit(0);
};
process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
