export interface RuleConditionInput {
  conditionField: string;
  conditionOperator: 'EQUALS' | 'CONTAINS' | 'GREATER_THAN' | 'EXISTS';
  conditionValue: string;
}

/**
 * Pure, deterministic typed rule evaluator shared by live ingestion and
 * Detection Replay Lab sandbox. Never executes arbitrary user code.
 */
export function ruleMatchesEvent(
  rule: RuleConditionInput,
  event: Record<string, unknown>,
): boolean {
  const fieldVal = event[rule.conditionField];
  const raw = fieldVal === undefined || fieldVal === null ? '' : String(fieldVal);
  switch (rule.conditionOperator) {
    case 'EQUALS':
      return raw.toLowerCase() === rule.conditionValue.toLowerCase();
    case 'CONTAINS':
      return raw.toLowerCase().includes(rule.conditionValue.toLowerCase());
    case 'EXISTS':
      return fieldVal !== undefined && fieldVal !== null && raw !== '';
    case 'GREATER_THAN': {
      const numericVal = Number(raw);
      const numericThreshold = Number(rule.conditionValue);
      if (!Number.isFinite(numericVal) || !Number.isFinite(numericThreshold)) {
        return false;
      }
      return numericVal > numericThreshold;
    }
    default:
      return false;
  }
}
