import { describe, expect, it } from 'vitest';
import {
  createOrganizationSchema,
  passwordSchema,
  registerRequestSchema,
  slugSchema,
} from './index';

describe('validation schemas', () => {
  it('enforces strong passwords', () => {
    expect(passwordSchema.safeParse('weak').success).toBe(false);
    expect(passwordSchema.safeParse('alllowercase123!').success).toBe(false);
    expect(passwordSchema.safeParse('StrongPass!2026').success).toBe(true);
  });

  it('normalizes email and validates register payload', () => {
    const parsed = registerRequestSchema.safeParse({
      email: '  Analyst@Acme.COM ',
      password: 'StrongPass!2026',
      fullName: 'Ada Lovelace',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.email).toBe('analyst@acme.com');
    }
  });

  it('validates organization slug and defaults', () => {
    expect(slugSchema.safeParse('acme-soc-1').success).toBe(true);
    expect(slugSchema.safeParse('Bad Slug!').success).toBe(false);

    const org = createOrganizationSchema.parse({ name: 'Acme Security' });
    expect(org.retentionDays).toBe(90);
    expect(org.dataRegion).toBe('us-east');
  });
});

