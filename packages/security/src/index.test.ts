import { describe, expect, it } from 'vitest';
import {
  generateApiKey,
  generateCsrfToken,
  hashPassword,
  sanitizeNoSqlInput,
  sha256Hash,
  signWebhookPayload,
  validateOutboundUrl,
  verifyCsrfToken,
  verifyPassword,
  verifyWebhookSignature,
} from './index';

describe('security utilities', () => {
  it('hashes and verifies passwords with Argon2id', async () => {
    const hash = await hashPassword('StrongP@ssword!2026');
    expect(hash).toContain('$argon2id$');
    expect(await verifyPassword(hash, 'StrongP@ssword!2026')).toBe(true);
    expect(await verifyPassword(hash, 'WrongPassword')).toBe(false);
  });

  it('generates API keys and stores only SHA-256 hash', () => {
    const generated = generateApiKey('cs_test');
    expect(generated.rawKey.startsWith('cs_test_')).toBe(true);
    expect(generated.keyHash).toBe(sha256Hash(generated.rawKey));
    expect(generated.keyHash).not.toBe(generated.rawKey);
  });

  it('verifies valid webhook HMAC signatures and rejects stale/tampered ones', () => {
    const payload = JSON.stringify({ event: 'alert.created' });
    const secret = 'webhook-signing-secret-12345';
    const ts = String(Math.floor(Date.now() / 1000));
    const sig = signWebhookPayload(payload, secret, ts);
    expect(verifyWebhookSignature(payload, secret, ts, sig)).toBe(true);
    expect(verifyWebhookSignature(payload + 'x', secret, ts, sig)).toBe(false);
    expect(verifyWebhookSignature(payload, secret, String(Number(ts) - 1000), sig)).toBe(false);
  });

  it('validates CSRF token bound to session hint', () => {
    const secret = 'csrf-secret-key-minimum-length-check';
    const token = generateCsrfToken('session-1', secret);
    expect(verifyCsrfToken(token, 'session-1', secret)).toBe(true);
    expect(verifyCsrfToken(token, 'session-2', secret)).toBe(false);
  });

  it('strips NoSQL operator keys and prototype pollution keys', () => {
    const result = sanitizeNoSqlInput({
      email: 'user@example.com',
      $ne: '',
      nested: { $gt: 0, ok: true, 'a.b': 1 },
    });
    expect(result).toEqual({
      email: 'user@example.com',
      nested: { ok: true },
    });
  });

  it('blocks private/metadata/loopback URLs for SSRF protection', () => {
    expect(validateOutboundUrl('http://127.0.0.1:8080/admin').allowed).toBe(false);
    expect(validateOutboundUrl('http://169.254.169.254/latest/meta-data/').allowed).toBe(false);
    expect(validateOutboundUrl('http://10.0.0.5/internal').allowed).toBe(false);
    expect(validateOutboundUrl('ftp://example.com/file').allowed).toBe(false);
    expect(validateOutboundUrl('https://hooks.slack.com/services/T/B/X').allowed).toBe(true);
  });
});

