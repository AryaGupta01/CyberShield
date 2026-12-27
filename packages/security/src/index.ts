import crypto from 'crypto';
import argon2 from 'argon2';

/**
 * Argon2id hashing parameters aligned with OWASP Password Storage Cheat Sheet.
 */
const ARGON2_OPTIONS: argon2.Options = {
  type: argon2.argon2id,
  memoryCost: 65536, // 64 MiB
  timeCost: 3,
  parallelism: 1,
};

export async function hashPassword(plainPassword: string): Promise<string> {
  return argon2.hash(plainPassword, ARGON2_OPTIONS);
}

export async function verifyPassword(hash: string, plainPassword: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plainPassword);
  } catch {
    return false;
  }
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function sha256Hash(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) {
    return false;
  }
  try {
    const bufA = Buffer.from(a, 'hex');
    const bufB = Buffer.from(b, 'hex');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

export interface GeneratedApiKey {
  rawKey: string;
  prefix: string;
  keyHash: string;
}

export function generateApiKey(prefixLabel = 'cs_live'): GeneratedApiKey {
  const secret = crypto.randomBytes(24).toString('base64url');
  const rawKey = `${prefixLabel}_${secret}`;
  const prefix = rawKey.slice(0, prefixLabel.length + 8);
  const keyHash = sha256Hash(rawKey);
  return { rawKey, prefix, keyHash };
}

export function signWebhookPayload(payload: string, secret: string, timestamp: string): string {
  const signingInput = `${timestamp}.${payload}`;
  return crypto.createHmac('sha256', secret).update(signingInput, 'utf8').digest('hex');
}

export function verifyWebhookSignature(
  payload: string,
  secret: string,
  timestamp: string,
  providedSignature: string,
  toleranceSeconds = 300,
): boolean {
  const ts = Number(timestamp);
  if (!Number.isFinite(ts)) {
    return false;
  }
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSeconds - ts) > toleranceSeconds) {
    return false;
  }
  const expected = signWebhookPayload(payload, secret, timestamp);
  return timingSafeEqualHex(expected, providedSignature);
}

/**
 * Generates a double-submit CSRF token pair bound to a server secret via HMAC.
 */
export function generateCsrfToken(sessionHint: string, secret: string): string {
  const nonce = crypto.randomBytes(16).toString('hex');
  const hmac = crypto
    .createHmac('sha256', secret)
    .update(`${sessionHint}:${nonce}`, 'utf8')
    .digest('hex');
  return `${nonce}.${hmac}`;
}

export function verifyCsrfToken(token: string, sessionHint: string, secret: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [nonce, providedHmac] = parts;
  if (!nonce || !providedHmac) return false;
  const expectedHmac = crypto
    .createHmac('sha256', secret)
    .update(`${sessionHint}:${nonce}`, 'utf8')
    .digest('hex');
  return timingSafeEqualHex(expectedHmac, providedHmac);
}

/**
 * Recursively removes MongoDB operator keys ($..., dotted keys) to mitigate NoSQL injection.
 */
export function sanitizeNoSqlInput<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map((item) => sanitizeNoSqlInput(item)) as unknown as T;
  }
  if (input !== null && typeof input === 'object' && !(input instanceof Date)) {
    const cleaned: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
      if (key.startsWith('$') || key.includes('.')) {
        continue;
      }
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        continue;
      }
      cleaned[key] = sanitizeNoSqlInput(value);
    }
    return cleaned as T;
  }
  return input;
}

/**
 * Basic SSRF guard for validating user-supplied outbound HTTP targets.
 * Blocks loopback, link-local, RFC1918 private ranges, and non-HTTP(S) schemes.
 */
export function isPrivateOrBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().trim();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  // IPv4 private / link-local / metadata ranges
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  return false;
}

export function validateOutboundUrl(rawUrl: string): { allowed: boolean; reason?: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { allowed: false, reason: 'Invalid URL format' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { allowed: false, reason: 'Only HTTP and HTTPS protocols are permitted' };
  }
  if (isPrivateOrBlockedHostname(parsed.hostname)) {
    return {
      allowed: false,
      reason: 'Target host resolves to a restricted private or local network',
    };
  }
  return { allowed: true };
}
