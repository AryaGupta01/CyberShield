import nodemailer, { type Transporter } from 'nodemailer';
import type { ApiEnv } from '@cybershield/config';
import type { Logger } from '@cybershield/logger';

export interface MailService {
  sendVerificationEmail(to: string, token: string): Promise<void>;
  sendPasswordResetEmail(to: string, token: string): Promise<void>;
}

export function createMailService(env: ApiEnv, logger: Logger): MailService {
  // Render free tier blocks outbound SMTP ports (25/465/587), so use Resend's HTTPS API (443).
  const useResendHttpsApi =
    env.FEATURE_EMAIL_ENABLED &&
    env.SMTP_HOST.trim().toLowerCase() === 'smtp.resend.com' &&
    Boolean(env.SMTP_PASSWORD);

  const transporter: Transporter | null =
    env.FEATURE_EMAIL_ENABLED && !useResendHttpsApi
      ? nodemailer.createTransport({
          host: env.SMTP_HOST,
          port: env.SMTP_PORT,
          secure: env.SMTP_SECURE,
          auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined,
          connectionTimeout: 10000,
          greetingTimeout: 10000,
          socketTimeout: 10000,
        })
      : null;

  async function safeSend(to: string, subject: string, text: string): Promise<void> {
    if (env.NODE_ENV === 'test') {
      logger.debug({ to, subject }, 'Skipping outbound SMTP in test mode');
      return;
    }
    if (!env.FEATURE_EMAIL_ENABLED) {
      logger.warn({ subject }, 'Outbound email skipped because FEATURE_EMAIL_ENABLED=false');
      return;
    }
    if (useResendHttpsApi) {
      try {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${env.SMTP_PASSWORD}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: env.EMAIL_FROM,
            to: [to],
            subject,
            text,
          }),
          signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) {
          const errorBody = await response.text().catch(() => '');
          logger.warn(
            { status: response.status, errorBody: errorBody.slice(0, 300), subject },
            'Failed to deliver email via Resend HTTPS API',
          );
          return;
        }
        const data = (await response.json().catch(() => null)) as { id?: string } | null;
        logger.info({ messageId: data?.id, subject }, 'Email delivered via Resend HTTPS API');
      } catch (error) {
        logger.warn({ err: error, subject }, 'Failed to deliver email via Resend HTTPS API');
      }
      return;
    }
    if (!transporter) {
      logger.warn({ subject }, 'Outbound email skipped because SMTP transporter is unavailable');
      return;
    }
    try {
      await transporter.sendMail({
        from: env.EMAIL_FROM,
        to,
        subject,
        text,
      });
    } catch (error) {
      logger.warn({ err: error, subject }, 'Failed to deliver email via SMTP');
    }
  }

  return {
    async sendVerificationEmail(to, token) {
      const verifyUrl = `${env.FRONTEND_URL}/verify-email?token=${encodeURIComponent(token)}`;
      await safeSend(
        to,
        'Verify your CyberShield email',
        `Verify your CyberShield account by visiting:\n\n${verifyUrl}\n\nThis link expires in 24 hours.`,
      );
    },
    async sendPasswordResetEmail(to, token) {
      const resetUrl = `${env.FRONTEND_URL}/reset-password?token=${encodeURIComponent(token)}`;
      await safeSend(
        to,
        'Reset your CyberShield password',
        `Reset your CyberShield password by visiting:\n\n${resetUrl}\n\nIf you did not request this, you can safely ignore this message.`,
      );
    },
  };
}
