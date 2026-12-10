export const AUTH_COOKIE_NAME = "mdm_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

export function getConfiguredPin(): string | null {
  const raw = process.env.MDM_ACCESS_PIN?.trim();
  return raw ? raw : null;
}

export function isPinAuthEnabled(): boolean {
  return getConfiguredPin() !== null;
}

function getSigningSecret(): string {
  return (
    process.env.MDM_AUTH_SECRET?.trim() ||
    getConfiguredPin() ||
    "mdm-local-dev-fallback"
  );
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function constantTimeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function signPayload(payload: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuffer = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return toBase64Url(new Uint8Array(sigBuffer));
}

export async function verifyPinInput(candidate: string): Promise<boolean> {
  const expectedPin = getConfiguredPin();
  if (!expectedPin) return true;
  const enc = new TextEncoder();
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(candidate.trim())),
    crypto.subtle.digest("SHA-256", enc.encode(expectedPin)),
  ]);
  return constantTimeEqualBytes(new Uint8Array(hashA), new Uint8Array(hashB));
}

export async function createSessionToken(): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = `v1.${exp}`;
  const sig = await signPayload(payload, getSigningSecret());
  return `${payload}.${sig}`;
}

export async function verifySessionToken(
  token: string | undefined
): Promise<boolean> {
  if (!isPinAuthEnabled()) return true;
  if (!token) return false;

  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return false;

  const exp = Number(parts[1]);
  if (!Number.isFinite(exp) || exp <= Math.floor(Date.now() / 1000)) {
    return false;
  }

  const expectedSig = await signPayload(
    `${parts[0]}.${parts[1]}`,
    getSigningSecret()
  );
  const enc = new TextEncoder();
  return constantTimeEqualBytes(enc.encode(parts[2]), enc.encode(expectedSig));
}
