import { describe, expect, it } from "vitest";

import { AsteriskPbxAdapter } from "../src/asterisk.js";

describe("Asterisk ARI provider adapter", () => {
  it("checks private ARI readiness and originates without exposing credentials", async () => {
    const requests: Array<{ url: string; init: RequestInit | undefined }> = [];
    const adapter = new AsteriskPbxAdapter({
      baseUrl: "https://asterisk.example.test/ari",
      username: "ari-user",
      password: "ari-password",
      application: "voice-gateway",
      fetcher: async (url, init) => {
        requests.push({ url: String(url), init });
        if (String(url).includes("asterisk/info"))
          return new Response("{}", { status: 200 });
        return new Response(
          JSON.stringify({ id: "ari-channel-1", state: "Ringing" }),
          {
            status: 201,
            headers: { "content-type": "application/json" },
          },
        );
      },
    });

    expect(await adapter.isReady()).toBe(true);
    const result = await adapter.originate({
      customerNumber: "09120000000",
      agentDestination: "PJSIP/1001",
      recording: true,
    });

    expect(result.gatewayCallId).toBe("ari-channel-1");
    expect(result.state).toBe("customer_ringing");
    expect(
      requests.some((request) => request.url.includes("ari-password")),
    ).toBe(false);
    expect(
      new Headers(requests[1]?.init?.headers).get("authorization"),
    ).toContain("Basic ");
  });

  it("maps supported call actions to ARI and rejects unknown controls", async () => {
    const urls: string[] = [];
    const adapter = new AsteriskPbxAdapter({
      baseUrl: "https://asterisk.example.test/ari",
      username: "ari-user",
      password: "ari-password",
      application: "voice-gateway",
      fetcher: async (url) => {
        urls.push(String(url));
        return new Response(
          JSON.stringify({ id: "ari-channel-1", state: "Up" }),
          {
            status: 200,
          },
        );
      },
    });

    const held = await adapter.performAction("ari-channel-1", "hold");
    expect(held.state).toBe("connected");
    expect(
      urls.some((url) => url.endsWith("/channels/ari-channel-1/hold")),
    ).toBe(true);

    await expect(
      adapter.performAction("ari-channel-1", "dtmf", { digits: "12#" }),
    ).resolves.toMatchObject({
      gatewayCallId: "ari-channel-1",
    });
    await expect(
      adapter.performAction("ari-channel-1", "dtmf", { digits: "bad!" }),
    ).rejects.toMatchObject({
      code: "INVALID_REQUEST",
    });
  });

  it("requires the configured PJSIP endpoint and starts an ARI recording before accepting a call", async () => {
    const urls: string[] = [];
    const adapter = new AsteriskPbxAdapter({
      baseUrl: "https://asterisk.example.test/ari",
      username: "ari-user",
      password: "ari-password",
      application: "voice-gateway",
      sipEndpoint: "nexfon-outbound",
      requireSipEndpoint: true,
      fetcher: async (url) => {
        const value = String(url);
        urls.push(value);
        if (value.endsWith("/asterisk/info")) return new Response("{}", { status: 200 });
        if (value.includes("/endpoints/PJSIP/nexfon-outbound"))
          return new Response(JSON.stringify({ state: "online" }), { status: 200 });
        if (value.includes("/channels?") && !value.includes("/record?"))
          return new Response(JSON.stringify({ id: "ari-channel-2", state: "Ringing" }), {
            status: 201,
          });
        if (value.includes("/record?")) return new Response(null, { status: 204 });
        if (value.includes("/recordings/stored/") && !value.endsWith("/file"))
          return new Response("not found", { status: 404 });
        return new Response(new Uint8Array([1, 2, 3]), {
          status: 200,
          headers: { "content-type": "audio/wav" },
        });
      },
    });

    const readiness = await adapter.getReadiness();
    expect(readiness).toMatchObject({
      ready: true,
      details: { ari: "verified", sipEndpoint: "nexfon-outbound", sipEndpointState: "online" },
    });
    const result = await adapter.originate({
      customerNumber: "09120000000",
      agentDestination: "PJSIP/nexfon-outbound",
      recording: true,
    });
    expect(result).toMatchObject({
      gatewayCallId: "ari-channel-2",
      recording: "pending",
      recordingKey: expect.stringMatching(/^voice-[a-f0-9]{32}$/),
    });
    expect(urls.some((url) => url.includes("/channels/ari-channel-2/record?"))).toBe(true);

    const recording = await adapter.getRecording(result.recordingKey as string);
    expect(recording).toMatchObject({ status: 200, contentType: "audio/wav" });
    expect([...recording.body]).toEqual([1, 2, 3]);
  });

  it("does not report readiness when the configured PJSIP endpoint is offline", async () => {
    const adapter = new AsteriskPbxAdapter({
      baseUrl: "https://asterisk.example.test/ari",
      username: "ari-user",
      password: "ari-password",
      application: "voice-gateway",
      sipEndpoint: "nexfon-outbound",
      requireSipEndpoint: true,
      fetcher: async (url) =>
        String(url).endsWith("/asterisk/info")
          ? new Response("{}", { status: 200 })
          : new Response(JSON.stringify({ state: "offline" }), { status: 200 }),
    });

    await expect(adapter.isReady()).resolves.toBe(false);
    await expect(adapter.getReadiness()).resolves.toMatchObject({
      ready: false,
      code: "SIP_ENDPOINT_OFFLINE",
    });
  });

  it("distinguishes a healthy ARI from a missing PJSIP endpoint", async () => {
    const adapter = new AsteriskPbxAdapter({
      baseUrl: "https://asterisk.example.test/ari",
      username: "ari-user",
      password: "ari-password",
      application: "voice-gateway",
      sipEndpoint: "nexfon-outbound",
      requireSipEndpoint: true,
      fetcher: async (url) =>
        String(url).endsWith("/asterisk/info")
          ? new Response("{}", { status: 200 })
          : new Response(JSON.stringify({ message: "Endpoint not found" }), {
              status: 404,
              headers: { "content-type": "application/json" },
            }),
    });

    await expect(adapter.getReadiness()).resolves.toMatchObject({
      ready: false,
      code: "SIP_ENDPOINT_UNAVAILABLE",
      details: { ari: "verified", sipEndpoint: "nexfon-outbound" },
    });
  });

  it("reports ARI authentication separately from endpoint readiness", async () => {
    const adapter = new AsteriskPbxAdapter({
      baseUrl: "https://asterisk.example.test/ari",
      username: "ari-user",
      password: "ari-password",
      application: "voice-gateway",
      sipEndpoint: "nexfon-outbound",
      requireSipEndpoint: true,
      fetcher: async () => new Response("Authentication required", { status: 401 }),
    });

    await expect(adapter.getReadiness()).resolves.toMatchObject({
      ready: false,
      code: "ARI_AUTH_FAILED",
    });
  });
});
