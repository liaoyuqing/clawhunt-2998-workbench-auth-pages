import { PASSWORD_RULES } from '../auth/passwordPolicy';
import type { PasswordRuleResult } from '../api/types';

interface PasswordRulesProps {
  results: PasswordRuleResult[];
  visible: boolean;
}

export function PasswordRules({ results, visible }: PasswordRulesProps) {
  if (!visible) return null;
  return (
    <ul className="rule-list" data-testid="password-rules">
      {PASSWORD_RULES.map((rule) => {
        const result = results.find((item) => item.code === rule.code);
        const passed = result ? result.passed : false;
        return (
          <li
            key={rule.code}
            className={passed ? 'rule-list__item rule-list__item--pass' : 'rule-list__item'}
            data-testid={`rule-${rule.code}`}
            data-passed={passed ? 'true' : 'false'}
          >
            <span className="rule-list__dot" aria-hidden="true">
              {passed ? '✓' : '·'}
            </span>
            <span className="rule-list__label">{rule.label}</span>
            <code className="rule-list__code">{rule.code}</code>
          </li>
        );
      })}
    </ul>
  );
}
