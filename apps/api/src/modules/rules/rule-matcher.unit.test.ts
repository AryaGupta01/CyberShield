import { describe, expect, it } from 'vitest';
import { ruleMatchesEvent } from './rule-matcher';

describe('ruleMatchesEvent (shared deterministic evaluator)', () => {
  it('matches EQUALS case-insensitively', () => {
    expect(
      ruleMatchesEvent(
        { conditionField: 'action', conditionOperator: 'EQUALS', conditionValue: 'login_failed' },
        { action: 'LOGIN_FAILED' },
      ),
    ).toBe(true);
    expect(
      ruleMatchesEvent(
        { conditionField: 'action', conditionOperator: 'EQUALS', conditionValue: 'login_failed' },
        { action: 'login_succeeded' },
      ),
    ).toBe(false);
  });

  it('matches CONTAINS substrings', () => {
    expect(
      ruleMatchesEvent(
        { conditionField: 'message', conditionOperator: 'CONTAINS', conditionValue: 'sudo' },
        { message: 'User executed sudo rm' },
      ),
    ).toBe(true);
  });

  it('matches EXISTS only for non-empty values', () => {
    expect(
      ruleMatchesEvent(
        { conditionField: 'sourceIp', conditionOperator: 'EXISTS', conditionValue: 'true' },
        { sourceIp: '198.51.100.10' },
      ),
    ).toBe(true);
    expect(
      ruleMatchesEvent(
        { conditionField: 'sourceIp', conditionOperator: 'EXISTS', conditionValue: 'true' },
        { sourceIp: '' },
      ),
    ).toBe(false);
  });

  it('handles GREATER_THAN safely for non-numeric inputs', () => {
    expect(
      ruleMatchesEvent(
        { conditionField: 'score', conditionOperator: 'GREATER_THAN', conditionValue: '50' },
        { score: '75' },
      ),
    ).toBe(true);
    expect(
      ruleMatchesEvent(
        { conditionField: 'score', conditionOperator: 'GREATER_THAN', conditionValue: '50' },
        { score: 'not-a-number' },
      ),
    ).toBe(false);
  });
});
