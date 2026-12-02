import type { PasswordRuleCode, PasswordRuleResult } from '../api/types';

/** Rule catalog. The codes mirror the backend policy engine one-for-one. */
export const PASSWORD_RULES: Array<{ code: PasswordRuleCode; label: string; hint: string }> = [
  { code: 'too_short', label: '长度不少于 12 位', hint: '至少 12 个字符' },
  { code: 'too_simple', label: '包含大写、小写、数字与符号', hint: '四类字符各至少一个' },
  { code: 'contains_identity', label: '不包含账号、工号或集团代码', hint: '不得拼入登录名与集团代码' },
  { code: 'weak_list', label: '不是常见弱口令', hint: '避开公开弱口令清单' },
  { code: 'reused', label: '与最近 3 次密码不同', hint: '不得复用历史密码' },
];

const WEAK_PASSWORDS = [
  'password1234',
  'passw0rd!234',
  'qwerty123456',
  'abcd1234!@#$',
  'admin123456!',
  'welcome12345!',
];

const MIN_LENGTH = 12;

export interface PasswordIdentity {
  loginName: string;
  orgCode: string;
  employeeNo?: string;
}

export interface PasswordHistoryEntry {
  password: string;
}

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

export function evaluatePassword(
  password: string,
  identity: PasswordIdentity,
  history: string[] = [],
): PasswordRuleResult[] {
  const value = password ?? '';
  const lower = normalize(value);
  const identityTokens = [identity.loginName, identity.orgCode, identity.employeeNo]
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 1)
    .map(normalize);

  const hasUpper = /[A-Z]/.test(value);
  const hasLower = /[a-z]/.test(value);
  const hasDigit = /[0-9]/.test(value);
  const hasSymbol = /[^A-Za-z0-9]/.test(value);

  return [
    { code: 'too_short', passed: value.length >= MIN_LENGTH },
    { code: 'too_simple', passed: hasUpper && hasLower && hasDigit && hasSymbol },
    {
      code: 'contains_identity',
      passed:
        value.length > 0 &&
        identityTokens.every((token) => token.length > 1 && !lower.includes(token)),
    },
    { code: 'weak_list', passed: value.length > 0 && !WEAK_PASSWORDS.includes(lower) },
    {
      code: 'reused',
      passed: value.length > 0 && history.every((previous) => previous !== value),
    },
  ];
}

export function failedRules(results: PasswordRuleResult[]): PasswordRuleCode[] {
  return results.filter((item) => !item.passed).map((item) => item.code);
}

export function isPasswordAcceptable(results: PasswordRuleResult[]): boolean {
  return results.every((item) => item.passed);
}

export function ruleLabel(code: PasswordRuleCode): string {
  const found = PASSWORD_RULES.find((item) => item.code === code);
  return found ? found.label : code;
}
