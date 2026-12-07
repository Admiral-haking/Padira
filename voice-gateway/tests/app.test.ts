import { createServer, type Server } from "node:http";

import { afterEach, describe, expect, it } from "vitest";

import { createGatewayApp } from "../src/app.js";
import { MemoryCallStore } from "../src/store.js";
import type { PbxAdapter } from "../src/pbx.js";
import type { RecordingStore } from "../src/recordings.js";
import { buildSignature } from "../src/security.js";
import type {
  ProviderReadiness,
  VoiceCallAction,
  VoiceCapability,
  VoiceProviderAdapter,
} from "../src/providers.js";

const now = 1_700_000_000_000;
const siteSecret = "site-secret";

class FakePbx implements PbxAdapter {
  calls = 0;
  failWith: Error | undefined;

  async originate(): Promise<{
    gatewayCallId: string;
    state: "agent_ringing";
    recording: "pending";
  }> {
    this.calls += 1;
    if (this.failWith) throw this.failWith;
    return {
      gatewayCallId: `gw-${this.calls}`,
      state: "agent_ringing",
      recording: "pending",
    };
  }

  async getCall() {
    return {
      gatewayCallId: "gw-reconcile",
      state: "connected" as const,
      recording: "pending" as const,
    };
  }
}

class NotReadyPbx extends FakePbx {
  async isReady(): Promise<boolean> {
    return false;
  }
}

class FakeVoiceProvider implements VoiceProviderAdapter {
  readonly provider = "faratamas" as const;
  calls = 0;

  getCapabilities(): Set<VoiceCapability> {
    return new Set(["originate", "cancel", "history", "live_calls"]);
  }

  async isReady(): Promise<boolean> {
    return true;
  }

  async getReadiness(): Promise<ProviderReadiness> {
    return {
      provider: this.provider,
      ready: true,
      capabilities: [...this.getCapabilities()],
    };
  }

  async originate() {
    this.calls += 1;
    return {
      provider: this.provider,
      providerCallId: `ft-${this.calls}`,
      state: "queued" as const,
      recording: "pending" as const,
    };
  }

  async getCall(providerCallId: string) {
    return {
      provider: this.provider,
      providerCallId,
      state: "connected" as const,
      recording: "pending" as const,
    };
  }

  async cancel(providerCallId: string) {
    return {
      provider: this.provider,
      providerCallId,
      state: "canceled" as const,
      recording: "pending" as const,
    };
  }

  async listLiveCalls() {
    return [];
  }

  async getRecording() {
    return {
      status: 200,
      contentType: "audio/mpeg",
      body: new Uint8Array([7, 8, 9]),
    };
  }

  async performAction(_providerCallId: string, _action: VoiceCallAction) {
    return this.getCall(_providerCallId);
  }
}

class NotReadyVoiceProvider extends FakeVoiceProvider {
  async isReady(): Promise<boolean> {
    return false;
  }

  async getReadiness(): Promise<ProviderReadiness> {
    return {
      provider: this.provider,
      ready: false,
      code: "PROVIDER_UNAVAILABLE",
      capabilities: [...this.getCapabilities()],
    };
  }
}

const recordings: RecordingStore = {
  async getSignedUrl() {
    return {
      url: "https://recordings.example.test/signed",
      expiresAt: new Date(now + 60_000).toISOString(),
    };
  },
};

let server: Server | undefined;

afterEach(async () => {
  if (!server) return;
  await new Promise<void>((resolve, reject) =>
    server?.close((error) => (error ? reject(error) : resolve())),
  );
  server = undefined;
});

async function start(
  pbx: PbxAdapter = new FakePbx(),
  providers: Record<string, VoiceProviderAdapter> = {},
) {
  const store = new MemoryCallStore();
  await store.createAgent({
    siteKey: "padira",
    agentId: "agent-1",
    label: "اپراتور",
    destination: "09121234567",
    encryptionKey: "0123456789abcdef0123456789abcdef",
  });
  const app = createGatewayApp({
    store,
    pbx,
    recordings,
    encryptionKey: "0123456789abcdef0123456789abcdef",
    configStore: store,
    now: () => now,
    sites: { padira: { secret: siteSecret } },
    providers,
  });
  server = createServer(app);
  await new Promise<void>((resolve) =>
    server?.listen(0, "127.0.0.1", () => resolve()),
  );
  const address = server.address();
  if (!address || typeof address === "string")
    throw new Error("server did not start");
  return { baseUrl: `http://127.0.0.1:${address.port}`, store, pbx };
}

function signedHeaders(body: string, idempotencyKey?: string, admin = false) {
  const timestamp = String(Math.floor(now / 1000));
  return {
    "content-type": "application/json",
    "x-voice-site": "padira",
    "x-voice-timestamp": timestamp,
    "x-voice-signature": buildSignature(siteSecret, timestamp, body),
    ...(admin ? { "x-voice-admin": "config" } : {}),
    ...(idempotencyKey ? { "idempotency-key": idempotencyKey } : {}),
  };
}

describe("voice gateway HTTP boundary", () => {
  it("returns process health but refuses readiness without a configured PBX", async () => {
    const { baseUrl } = await start();
    const health = await fetch(`${baseUrl}/healthz`);
    const readiness = await fetch(`${baseUrl}/readyz`);
    expect(health.status).toBe(200);
    expect(await health.json()).toMatchObject({ ok: true });
    expect(readiness.status).toBe(503);
    expect(await readiness.json()).toMatchObject({
      ok: false,
      code: "NOT_READY",
    });
  });

  it("stores voice configuration through the signed admin boundary without exposing secrets", async () => {
    const { baseUrl } = await start();
    const patch = JSON.stringify({
      asterisk: {
        baseUrl: "http://127.0.0.1:8088/ari",
        username: "voice-gateway",
        password: "test-ari-password",
        application: "voice-gateway",
        allowInsecureLocal: true,
        timeoutMs: 10_000,
      },
      nexfon: {
        enabled: true,
        sipDomain: "sip.example.test",
        transport: "tls",
        port: 5061,
        username: "extension-1",
        password: "test-sip-password",
        extension: "1001",
      },
    });
    const updated = await fetch(`${baseUrl}/v1/admin/config`, {
      method: "PATCH",
      headers: signedHeaders(patch, undefined, true),
      body: patch,
    });
    const updatedPayload = await updated.json();
    expect(updated.status).toBe(200);
    expect(JSON.stringify(updatedPayload)).not.toContain("test-ari-password");
    expect(JSON.stringify(updatedPayload)).not.toContain("test-sip-password");
    expect(updatedPayload.config).toMatchObject({
      asterisk: { baseUrl: "http://127.0.0.1:8088/ari", passwordConfigured: true },
      nexfon: { enabled: true, port: 5061, passwordConfigured: true },
    });

    const read = await fetch(`${baseUrl}/v1/admin/config`, {
      headers: signedHeaders("", undefined, true),
    });
    expect(read.status).toBe(200);
    const readPayload = await read.json();
    expect(readPayload.config).toMatchObject({
      asterisk: { passwordConfigured: true },
      nexfon: { passwordConfigured: true },
    });
    expect(JSON.stringify(readPayload)).not.toContain("test-ari-password");

    const unauthorized = await fetch(`${baseUrl}/v1/admin/config`, {
      headers: signedHeaders(""),
    });
    expect(unauthorized.status).toBe(401);
  });

  it("protects endpoints and does not originate a duplicate idempotent call", async () => {
    const pbx = new FakePbx();
    const { baseUrl, store } = await start(pbx);
    const body = JSON.stringify({
      agentId: "agent-1",
      customerNumber: "09121234567",
      operationId: "op-1",
      record: true,
    });
    const first = await fetch(`${baseUrl}/v1/calls`, {
      method: "POST",
      headers: signedHeaders(body, "idem-1"),
      body,
    });
    const second = await fetch(`${baseUrl}/v1/calls`, {
      method: "POST",
      headers: signedHeaders(body, "idem-1"),
      body,
    });
    const unauthenticated = await fetch(`${baseUrl}/v1/calls`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
    });

    expect(first.status).toBe(202);
    expect(second.status).toBe(200);
    expect(unauthenticated.status).toBe(401);
    expect(pbx.calls).toBe(1);
    const agents = await store.listAgents("padira");
    expect(JSON.stringify(agents)).not.toContain("09121234567");
  });

  it("rejects invalid customer numbers without calling the PBX", async () => {
    const pbx = new FakePbx();
    const { baseUrl } = await start(pbx);
    const body = JSON.stringify({
      agentId: "agent-1",
      customerNumber: "02112345678",
      operationId: "op-2",
      record: true,
    });
    const response = await fetch(`${baseUrl}/v1/calls`, {
      method: "POST",
      headers: signedHeaders(body, "idem-2"),
      body,
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      ok: false,
      code: "INVALID_PHONE",
    });
    expect(pbx.calls).toBe(0);
  });

  it("keeps a PBX failure reconcilable and does not auto-retry", async () => {
    const pbx = new FakePbx();
    pbx.failWith = new Error("PBX unavailable");
    const { baseUrl } = await start(pbx);
    const body = JSON.stringify({
      agentId: "agent-1",
      customerNumber: "09121234567",
      operationId: "op-3",
      record: true,
    });
    const response = await fetch(`${baseUrl}/v1/calls`, {
      method: "POST",
      headers: signedHeaders(body, "idem-3"),
      body,
    });
    const payload = await response.json();

    expect(response.status).toBe(502);
    expect(payload).toMatchObject({
      ok: false,
      code: "PBX_UNAVAILABLE",
      retryable: true,
    });
    expect(pbx.calls).toBe(1);
  });

  it("returns a signed recording URL only for an available recording", async () => {
    const { baseUrl } = await start();
    const body = JSON.stringify({
      agentId: "agent-1",
      customerNumber: "09121234567",
      operationId: "op-4",
      record: true,
    });
    const created = await fetch(`${baseUrl}/v1/calls`, {
      method: "POST",
      headers: signedHeaders(body, "idem-4"),
      body,
    });
    const createdPayload = await created.json();
    const recording = await fetch(
      `${baseUrl}/v1/calls/${createdPayload.callId}/recording`,
      {
        headers: signedHeaders("", undefined),
      },
    );

    expect(recording.status).toBe(409);
  });

  it("routes a provider-neutral originate without requiring a PBX agent and exposes capabilities", async () => {
    const provider = new FakeVoiceProvider();
    const { baseUrl } = await start(new FakePbx(), { faratamas: provider });
    const body = JSON.stringify({
      provider: "faratamas",
      customerNumber: "09121234567",
      operationId: "op-provider-1",
      record: true,
      from: "line-1",
    });
    const response = await fetch(`${baseUrl}/v1/calls`, {
      method: "POST",
      headers: signedHeaders(body, "idem-provider-1"),
      body,
    });
    const payload = await response.json();

    expect(response.status).toBe(202);
    expect(payload).toMatchObject({
      provider: "faratamas",
      providerCallId: "ft-1",
      state: "queued",
      capabilities: ["originate", "cancel", "history", "live_calls"],
    });
    expect(provider.calls).toBe(1);
  });

  it("fails closed before provider originate when the gateway is not ready", async () => {
    const provider = new NotReadyVoiceProvider();
    const { baseUrl } = await start(new NotReadyPbx(), { faratamas: provider });
    const body = JSON.stringify({
      provider: "faratamas",
      customerNumber: "09121234567",
      operationId: "op-not-ready",
      record: true,
    });
    const response = await fetch(`${baseUrl}/v1/calls`, {
      method: "POST",
      headers: signedHeaders(body, "idem-not-ready"),
      body,
    });

    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      ok: false,
      code: "NOT_READY",
      retryable: true,
    });
    expect(provider.calls).toBe(0);
  });

  it("streams a Faratamas recording through the gateway without exposing its URL", async () => {
    const provider = new FakeVoiceProvider();
    const { baseUrl, store } = await start(new FakePbx(), {
      faratamas: provider,
    });
    const created = await store.createCall({
      siteKey: "padira",
      provider: "faratamas",
      operationId: "op-recording",
      idempotencyKey: "idem-recording",
      agentId: "faratamas-provider",
      customerPhoneMasked: "0912******67",
      recordingState: "pending",
    });
    await store.updateCall("padira", created.id, {
      gatewayCallId: "ft-recording",
      providerCallId: "ft-recording",
    });
    const recording = await fetch(
      `${baseUrl}/v1/calls/${created.id}/recording`,
      {
        headers: signedHeaders(""),
      },
    );

    expect(recording.status).toBe(200);
    expect(recording.headers.get("content-type")).toBe("audio/mpeg");
    expect([...new Uint8Array(await recording.arrayBuffer())]).toEqual([
      7, 8, 9,
    ]);
  });
});
