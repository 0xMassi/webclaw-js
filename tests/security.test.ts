import { describe, expect, it } from "vitest";
import { Webclaw, verifyWebhookSignature } from "../src/index.js";

async function sign(secret: string, ts: number, payload: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBytes = new Uint8Array(
    await globalThis.crypto.subtle.sign("HMAC", key, encoder.encode(`${ts}.${payload}`)),
  );
  const hex = Array.from(sigBytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `sha256=${hex}`;
}

describe("security hardening", () => {
  it("rejects non-loopback http baseUrl and allows https or loopback", () => {
    expect(() => new Webclaw({ apiKey: "wc_test", baseUrl: "http://api.example.com" })).toThrow(
      /https/,
    );
    expect(() => new Webclaw({ apiKey: "wc_test", baseUrl: "http://localhost:3000" })).not.toThrow();
    expect(() => new Webclaw({ apiKey: "wc_test", baseUrl: "http://127.0.0.1:3000" })).not.toThrow();
    expect(() => new Webclaw({ apiKey: "wc_test", baseUrl: "http://[::1]:3000" })).not.toThrow();
    expect(() => new Webclaw({ apiKey: "wc_test", baseUrl: "https://api.webclaw.io" })).not.toThrow();
  });

  it("verifies webhook HMAC-SHA256 signatures with timestamp tolerance", async () => {
    const secret = "whsec_test_secret";
    const ts = Math.floor(Date.now() / 1000);
    const payload = JSON.stringify({ event: "crawl.completed", id: "123" });
    const sig = await sign(secret, ts, payload);

    expect(
      await verifyWebhookSignature({ secret, timestamp: String(ts), signature: sig, payload }),
    ).toBe(true);
    expect(
      await verifyWebhookSignature({
        secret,
        timestamp: ts,
        signature: sig,
        payload: new TextEncoder().encode(payload),
      }),
    ).toBe(true);
    expect(
      await verifyWebhookSignature({
        secret,
        timestamp: String(ts),
        signature: sig,
        payload: '{"tampered":true}',
      }),
    ).toBe(false);
    expect(
      await verifyWebhookSignature({
        secret: "wrong",
        timestamp: String(ts),
        signature: sig,
        payload,
      }),
    ).toBe(false);

    const oldTs = ts - 600;
    const oldSig = await sign(secret, oldTs, payload);
    expect(
      await verifyWebhookSignature({
        secret,
        timestamp: String(oldTs),
        signature: oldSig,
        payload,
      }),
    ).toBe(false);
  });
});
