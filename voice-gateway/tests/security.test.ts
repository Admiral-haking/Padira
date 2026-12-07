import { describe, expect, it } from "vitest";

import { buildSignature, verifySignature } from "../src/security.js";

describe("voice gateway request signatures", () => {
  it("accepts an exact body and current timestamp", () => {
    const body = JSON.stringify({ invoiceId: "invoice-1" });
    const timestamp = "1700000000";
    const signature = buildSignature("site-secret", timestamp, body);

    expect(
      verifySignature(
        "site-secret",
        timestamp,
        body,
        signature,
        1700000000,
        300,
      ),
    ).toBe(true);
  });

  it("rejects a changed body, bad signature, and stale timestamp", () => {
    const signature = buildSignature(
      "site-secret",
      "1700000000",
      '{"ok":true}',
    );

    expect(
      verifySignature(
        "site-secret",
        "1700000000",
        '{"ok":false}',
        signature,
        1700000000,
        300,
      ),
    ).toBe(false);
    expect(
      verifySignature(
        "wrong-secret",
        "1700000000",
        '{"ok":true}',
        signature,
        1700000000,
        300,
      ),
    ).toBe(false);
    expect(
      verifySignature(
        "site-secret",
        "1699990000",
        '{"ok":true}',
        signature,
        1700000000,
        300,
      ),
    ).toBe(false);
  });
});
