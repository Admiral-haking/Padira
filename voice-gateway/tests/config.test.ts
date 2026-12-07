import { describe, expect, it } from "vitest";

import {
  maskVoiceConfig,
  parseVoiceConfigPatch,
  type VoiceConfigPatch,
} from "../src/config.js";

describe("voice gateway configuration contract", () => {
  it("accepts structured ARI and SIP settings and never returns secrets", () => {
    const input: VoiceConfigPatch = {
      asterisk: {
        baseUrl: "http://127.0.0.1:8088/ari",
        username: "voice-gateway",
        password: "new-ari-password",
        application: "voice-gateway",
        allowInsecureLocal: true,
      },
      nexfon: {
        sipDomain: "sip.example.test",
        transport: "tls",
        port: 5061,
        localPort: 5062,
        username: "extension-1",
        password: "new-sip-password",
      },
    };

    const parsed = parseVoiceConfigPatch(input);

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value.asterisk?.password).toBe("new-ari-password");
    expect(parsed.value.nexfon?.password).toBe("new-sip-password");
    expect(parsed.value.nexfon?.localPort).toBe(5062);

    const safe = maskVoiceConfig(parsed.value);
    expect(JSON.stringify(safe)).not.toContain("new-ari-password");
    expect(JSON.stringify(safe)).not.toContain("new-sip-password");
    expect(safe.asterisk).toMatchObject({ passwordConfigured: true });
    expect(safe.nexfon).toMatchObject({ passwordConfigured: true });
  });

  it("rejects insecure remote ARI URLs and unknown configuration fields", () => {
    const parsed = parseVoiceConfigPatch({
      asterisk: {
        baseUrl: "http://10.0.0.4:8088/ari",
        username: "voice-gateway",
        application: "voice-gateway",
        unknown: "must-not-be-accepted",
      },
    });

    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.issues.join(" ")).toMatch(/HTTPS|local|unknown|ناشناخته/i);
  });

  it("rejects invalid SIP transport and ports", () => {
    const parsed = parseVoiceConfigPatch({
      nexfon: {
        sipDomain: "sip.example.test",
        transport: "udp-without-validation",
        port: 99999,
        localPort: 0,
        username: "extension-1",
      },
    });

    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.issues.join(" ")).toMatch(/transport|پورت/i);
  });
});
