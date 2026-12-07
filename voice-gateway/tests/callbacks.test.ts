import { describe, expect, it } from "vitest";

import { deliverCallback } from "../src/callbacks.js";
import type { CallRecord } from "../src/contracts.js";
import { verifySignature } from "../src/security.js";

describe("signed site callbacks", () => {
  it("sends a signed redacted state change with recording metadata", async () => {
    let request:
      { body: string; timestamp: string; signature: string } | undefined;
    const call: CallRecord = {
      id: "internal-1",
      siteKey: "padira",
      operationId: "op-1",
      idempotencyKey: "idem-1",
      agentId: "agent-1",
      customerPhoneMasked: "0912******67",
      state: "ended",
      recordingState: "available",
      recordingKey: "recording-key-1",
      gatewayCallId: "gateway-1",
      attempts: 1,
      createdAt: new Date(1_700_000_000_000),
      updatedAt: new Date(1_700_000_001_000),
      durationSeconds: 12,
    };
    await deliverCallback(
      {
        secret: "callback-secret",
        callbackUrl: "https://site.example.test/api/voice/callback",
      },
      call,
      async (_input, init) => {
        request = {
          body: String(init?.body),
          timestamp: String(
            init?.headers && new Headers(init.headers).get("x-voice-timestamp"),
          ),
          signature: String(
            init?.headers && new Headers(init.headers).get("x-voice-signature"),
          ),
        };
        return new Response("{}", { status: 200 });
      },
    );

    expect(request).toBeDefined();
    expect(request?.body).toContain("recording-key-1");
    expect(request?.body).not.toContain("0912");
    expect(
      verifySignature(
        "callback-secret",
        request?.timestamp ?? "",
        request?.body ?? "",
        request?.signature ?? "",
        Math.floor(Date.now() / 1000),
        300,
      ),
    ).toBe(true);
  });
});
