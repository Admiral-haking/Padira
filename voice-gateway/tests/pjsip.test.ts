import { describe, expect, it } from "vitest";

import { buildNexfonPjsipConfig } from "../src/pjsip.js";

describe("Nexfon PJSIP configuration", () => {
  it("renders a safe managed endpoint and registration without invalid port binding", () => {
    const config = buildNexfonPjsipConfig({
      endpointName: "nexfon-outbound",
      sipDomain: "78.110.121.130",
      transport: "udp",
      port: 5060,
      localPort: 5062,
      username: "564811",
      password: "rotated-test-password",
      callerId: "02100000000",
      codecs: "alaw,ulaw",
      dtmfMode: "rfc4733",
    });

    expect(config).toContain("[nexfon-outbound-transport]");
    expect(config).toContain("bind=0.0.0.0:5062");
    expect(config).toContain("server_uri=sip:78.110.121.130:5060");
    expect(config).toContain('username="564811"');
    expect(config).toContain('from_user="02100000000"');
    expect(config).not.toContain("bind=0.0.0.0:0");
  });

  it("keeps the remote SIP port separate from the local PJSIP bind port", () => {
    const config = buildNexfonPjsipConfig({
      endpointName: "nexfon-outbound",
      sipDomain: "sip.example.test",
      port: 5060,
      username: "extension-1",
      password: "rotated-test-password",
    });

    expect(config).toContain("bind=0.0.0.0:5062");
    expect(config).toContain("server_uri=sip:sip.example.test:5060");
  });

  it("rejects endpoint and domain values that could inject configuration", () => {
    expect(() =>
      buildNexfonPjsipConfig({
        endpointName: "bad endpoint",
        sipDomain: "sip.example.test",
        username: "user",
        password: "rotated-test-password",
      }),
    ).toThrow(/endpointName/);

    expect(() =>
      buildNexfonPjsipConfig({
        endpointName: "nexfon-outbound",
        sipDomain: "sip.example.test\n[evil]",
        username: "user",
        password: "rotated-test-password",
      }),
    ).toThrow(/sipDomain/);
  });
});
