import { describe, expect, it } from "vitest";

import {
  FaratamasVoiceAdapter,
  type FaratamasVoiceAdapterOptions,
} from "../src/providers.js";

function options(
  fetcher: NonNullable<FaratamasVoiceAdapterOptions["fetcher"]>,
  overrides: Partial<FaratamasVoiceAdapterOptions> = {},
): FaratamasVoiceAdapterOptions {
  return {
    apiKey: "test-api-key",
    baseUrl: "https://faratamas.example.test/developer/v1",
    fetcher,
    ...overrides,
  };
}

describe("Faratamas voice provider adapter", () => {
  it("originates with the documented payload and requires a provider identity", async () => {
    let request: { url: string; init: RequestInit | undefined } | undefined;
    const adapter = new FaratamasVoiceAdapter(
      options(async (url, init) => {
        request = { url: String(url), init };
        return new Response(JSON.stringify({ linkedId: "ft-call-1" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }),
    );

    const result = await adapter.originate({
      to: "09120000000",
      from: "line-1",
      reference: "op-1",
      retries: 1,
    });

    expect(result.provider).toBe("faratamas");
    expect(result.providerCallId).toBe("ft-call-1");
    expect(result.state).toBe("queued");
    expect(request?.url).toBe(
      "https://faratamas.example.test/developer/v1/voice-calls",
    );
    expect(request?.init?.method).toBe("POST");
    expect(new Headers(request?.init?.headers).get("x-api-key")).toBe(
      "test-api-key",
    );
    expect(JSON.parse(String(request?.init?.body))).toEqual({
      to: "09120000000",
      from: "line-1",
      reference: "op-1",
      retries: 1,
    });
  });

  it("maps timeout and malformed provider responses to safe retryable errors", async () => {
    const timeoutAdapter = new FaratamasVoiceAdapter(
      options(
        async () => {
          await new Promise<void>((_, reject) => {
            setTimeout(
              () => reject(new DOMException("aborted", "AbortError")),
              20,
            );
          });
          return new Response("", { status: 200 });
        },
        { timeoutMs: 10 },
      ),
    );

    await expect(
      timeoutAdapter.originate({ to: "09120000000", reference: "op-timeout" }),
    ).rejects.toMatchObject({
      code: "PROVIDER_TIMEOUT",
      retryable: true,
      status: 504,
    });

    const malformedAdapter = new FaratamasVoiceAdapter(
      options(
        async () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
      ),
    );
    await expect(
      malformedAdapter.originate({
        to: "09120000000",
        reference: "op-malformed",
      }),
    ).rejects.toMatchObject({
      code: "PROVIDER_RESPONSE_INVALID",
      retryable: false,
    });
  });

  it("does not pretend unsupported actions exist", async () => {
    const adapter = new FaratamasVoiceAdapter(
      options(async () => new Response("{}", { status: 200 })),
    );

    expect(adapter.getCapabilities()).not.toContain("hold");
    await expect(
      adapter.performAction("ft-call-1", "hold"),
    ).rejects.toMatchObject({
      code: "PROVIDER_UNSUPPORTED",
      status: 501,
    });
  });

  it("reads recording bytes and preserves an empty 204 response", async () => {
    const adapter = new FaratamasVoiceAdapter(
      options(async (url, init) => {
        expect(String(url)).toContain("/calls/ft-call-1/recording");
        expect(new Headers(init?.headers).get("accept")).toContain("audio");
        return new Response(new Uint8Array([1, 2, 3]), {
          status: 200,
          headers: { "content-type": "audio/mpeg" },
        });
      }),
    );
    const recording = await adapter.getRecording("ft-call-1");
    expect(recording.status).toBe(200);
    expect(recording.contentType).toBe("audio/mpeg");
    expect([...recording.body]).toEqual([1, 2, 3]);

    const emptyAdapter = new FaratamasVoiceAdapter(
      options(async () => new Response(null, { status: 204 })),
    );
    const empty = await emptyAdapter.getRecording("ft-call-1");
    expect(empty.status).toBe(204);
    expect(empty.body.byteLength).toBe(0);
  });

  it("exposes Retry-After for rate-limited provider responses", async () => {
    const adapter = new FaratamasVoiceAdapter(
      options(
        async () =>
          new Response(JSON.stringify({ error: "slow down" }), {
            status: 429,
            headers: { "retry-after": "7" },
          }),
      ),
    );

    await expect(
      adapter.originate({ to: "09120000000", reference: "op-rate-limit" }),
    ).rejects.toMatchObject({
      code: "PROVIDER_RATE_LIMIT",
      status: 429,
      retryable: true,
      retryAfterSeconds: 7,
    });
  });

  it("uses the documented multipart contract for voice messages", async () => {
    let request: { init: RequestInit | undefined } | undefined;
    const adapter = new FaratamasVoiceAdapter(
      options(async (_url, init) => {
        request = { init };
        return new Response(JSON.stringify({ id: "message-1" }), {
          status: 200,
        });
      }),
    );

    await adapter.createVoiceMessage({
      name: "سلام",
      description: "پیام آزمایشی",
      file: {
        bytes: new Uint8Array([4, 5, 6]),
        filename: "message.mp3",
        contentType: "audio/mpeg",
      },
    });

    expect(request?.init?.body).toBeInstanceOf(FormData);
    const form = request?.init?.body as FormData;
    expect(form.get("Name")).toBe("سلام");
    expect(form.get("Description")).toBe("پیام آزمایشی");
    const file = form.get("File");
    expect(file).toBeInstanceOf(File);
    expect((file as File).name).toBe("message.mp3");
    expect(new Uint8Array(await (file as File).arrayBuffer())).toEqual(
      new Uint8Array([4, 5, 6]),
    );
  });
});
