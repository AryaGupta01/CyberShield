export interface TestUserFixture {
  email: string;
  password: string;
  fullName: string;
  organizationName: string;
}

export function createTestUserFixture(suffix: string): TestUserFixture {
  const safeSuffix = suffix.toLowerCase().replace(/[^a-z0-9-]/g, '');
  return {
    email: `test-${safeSuffix}@cybershield.test`,
    password: `CyberTest!${safeSuffix.slice(0, 6)}2026`,
    fullName: `Test User ${safeSuffix}`,
    organizationName: `Test Org ${safeSuffix}`,
  };
}

export function assertNoSensitiveFields(payload: unknown): void {
  const serialized = JSON.stringify(payload);
  const forbiddenKeys = [
    '"passwordHash"',
    '"refreshTokenHash"',
    '"keyHash"',
    '"tokenHash"',
    '"MONGODB_URI"',
    '"JWT_ACCESS_SECRET"',
    '"JWT_REFRESH_SECRET"',
  ];
  for (const forbidden of forbiddenKeys) {
    if (serialized.includes(forbidden)) {
      throw new Error(`Sensitive field ${forbidden} leaked in response payload`);
    }
  }
}

