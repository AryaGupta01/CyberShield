import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ApiEnv } from '@cybershield/config';
import type { Logger } from '@cybershield/logger';
import { createMailService } from './mailer';

function createMockLogger(): Logger {
  return {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    fatal: vi.fn(),
    trace: vi.fn(),
    child: vi.fn(),
  } as unknown as Logger;
}

function createEnv(overrides: Partial<ApiEnv> = {}): ApiEnv {
  return {
    NODE_ENV: 'production',
    FRONTEND_URL: 'https://cyber-shield-sooty-two.vercel.app',
    FEATURE_EMAIL_ENABLED: true,
    SMTP_HOST: 'smtp.resend.com',
    SMTP_PORT: 465,
    SMTP_SECURE: true,
    SMTP_USER: 'resend',
    SMTP_PASSWORD: 're_test_api_key_placeholder',
    EMAIL_FROM: 'noreply@cybershield.codes',
    ...overrides,
  } as ApiEnv;
}

describe('createMailService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses Resend HTTPS API when SMTP_HOST is smtp.resend.com', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ id: 'msg_123' }), { status: 200 }));
    const logger = createMockLogger();
    const mailer = createMailService(createEnv(), logger);

    await mailer.sendPasswordResetEmail('user@example.com', 'tok_abc');

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(url).toBe('https://api.resend.com/emails');
    expect(init?.method).toBe('POST');
    expect(init?.headers).toMatchObject({
      Authorization: 'Bearer re_test_api_key_placeholder',
      'Content-Type': 'application/json',
    });
    const body = JSON.parse(String(init?.body)) as {
      from: string;
      to: string[];
      subject: string;
      text: string;
    };
    expect(body.from).toBe('noreply@cybershield.codes');
    expect(body.to).toEqual(['user@example.com']);
    expect(body.text).toContain(
      'https://cyber-shield-sooty-two.vercel.app/reset-password?token=tok_abc',
    );
    expect(logger.info).toHaveBeenCalledWith(
      { messageId: 'msg_123', subject: 'Reset your CyberShield password' },
      'Email delivered via Resend HTTPS API',
    );
  });

  it('logs warning without throwing when Resend HTTPS API returns non-2xx', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('{"message":"domain not verified"}', { status: 403 }),
    );
    const logger = createMockLogger();
    const mailer = createMailService(createEnv(), logger);

    await expect(
      mailer.sendVerificationEmail('user@example.com', 'tok_verify'),
    ).resolves.toBeUndefined();
    expect(logger.warn).toHaveBeenCalledWith(
      expect.objectContaining({ status: 403 }),
      'Failed to deliver email via Resend HTTPS API',
    );
  });

  it('skips sending when FEATURE_EMAIL_ENABLED is false', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const logger = createMockLogger();
    const mailer = createMailService(createEnv({ FEATURE_EMAIL_ENABLED: false }), logger);

    await mailer.sendPasswordResetEmail('user@example.com', 'tok_abc');

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledWith(
      { subject: 'Reset your CyberShield password' },
      'Outbound email skipped because FEATURE_EMAIL_ENABLED=false',
    );
  });
});
