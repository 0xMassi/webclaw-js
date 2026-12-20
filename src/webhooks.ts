export interface VerifyWebhookSignatureOptions {
  secret: string;
  timestamp: string | number;
  signature: string;
  payload: string | Uint8Array;
  toleranceSeconds?: number;
  nowSeconds?: number;
}

export function validateBaseUrl(raw: string): string {
  const cleaned = raw.replace(/\/+$/, "");
  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    throw new Error(`Invalid baseUrl: ${raw}`);
  }
  const protocol = parsed.protocol.toLowerCase();
  if (protocol === "https:") {
    return cleaned;
  }
  const host = parsed.hostname.toLowerCase();
  if (
    protocol === "http:" &&
    (host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host === "::1")
  ) {
    return cleaned;
  }
  throw new Error(`baseUrl must use https (got ${raw})`);
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function hexToBytes(hex: string): Uint8Array | null {
  if (hex.length !== 64 || !/^[0-9a-fA-F]+$/.test(hex)) {
    return null;
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i += 1) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export async function verifyWebhookSignature(
  options: VerifyWebhookSignatureOptions,
): Promise<boolean> {
  const { secret, timestamp, signature, payload } = options;
  if (!secret || !signature) return false;
  const ts =
    typeof timestamp === "number"
      ? Math.trunc(timestamp)
      : Number.parseInt(String(timestamp).trim(), 10);
  if (!Number.isFinite(ts) || String(ts) !== String(timestamp).trim()) {
    return false;
  }
  const tolerance = options.toleranceSeconds ?? 300;
  if (tolerance > 0) {
    const now = options.nowSeconds ?? Math.floor(Date.now() / 1000);
    if (Math.abs(now - ts) > tolerance) {
      return false;
    }
  }
  const providedHex = signature.trim().replace(/^sha256=/, "");
  const provided = hexToBytes(providedHex);
  if (!provided) return false;

  const encoder = new TextEncoder();
  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const prefix = encoder.encode(`${ts}.`);
  const body = typeof payload === "string" ? encoder.encode(payload) : payload;
  const message = new Uint8Array(prefix.length + body.length);
  message.set(prefix, 0);
  message.set(body, prefix.length);
  const expected = new Uint8Array(await globalThis.crypto.subtle.sign("HMAC", key, message));
  return constantTimeEqual(provided, expected);
}
