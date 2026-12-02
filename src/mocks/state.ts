/** In-memory backend state for the mock API. Tests reset it in beforeEach. */
export interface MockAccount {
  id: string;
  loginName: string;
  orgCode: string;
  displayName: string;
  password: string;
  mustChangePassword: boolean;
  totpEnabled: boolean;
  employeeNo: string;
}

export interface MockState {
  accounts: MockAccount[];
  failedAttempts: Record<string, number>;
  lockUntil: Record<string, number>;
  issuedTokens: string[];
  challengeCounter: number;
  remainingRecoveryCodes: number;
  recoveryThreshold: number;
  passwordHistory: string[];
  qrProviders: Array<{ id: string; label: string; enabled: boolean }>;
  totpSecret: string;
  lockSeconds: number;
}

export const MAX_FAILED_ATTEMPTS = 3;
export const DEFAULT_PASSWORD = 'Initial#2026';
export const DEFAULT_TOTP_CODE = '123456';
export const DEFAULT_RECOVERY_CODE = 'ABCD-EFGH';
export const DEFAULT_ACTIVATION_TOKEN = 'act_demo_2026';

function initialState(): MockState {
  return {
    accounts: [
      {
        id: 'usr_1001',
        loginName: 'demo.operator',
        orgCode: 'NS-1008',
        displayName: '示例运营专员',
        password: DEFAULT_PASSWORD,
        mustChangePassword: false,
        totpEnabled: true,
        employeeNo: 'E-20481',
      },
      {
        id: 'usr_1002',
        loginName: 'first.login',
        orgCode: 'NS-1008',
        displayName: '首次登录成员',
        password: DEFAULT_PASSWORD,
        mustChangePassword: true,
        totpEnabled: false,
        employeeNo: 'E-20482',
      },
    ],
    failedAttempts: {},
    lockUntil: {},
    issuedTokens: [],
    challengeCounter: 0,
    remainingRecoveryCodes: 2,
    recoveryThreshold: 3,
    passwordHistory: [DEFAULT_PASSWORD],
    qrProviders: [
      { id: 'wecom', label: '企业微信扫码', enabled: true },
      { id: 'feishu', label: '飞书扫码', enabled: true },
    ],
    totpSecret: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP',
    lockSeconds: 30,
  };
}

let state: MockState = initialState();

export function getMockState(): MockState {
  return state;
}

export function resetMockState(): void {
  state = initialState();
}

export function issueToken(): string {
  const token = `at_mock_${state.issuedTokens.length + 1}`;
  state.issuedTokens.push(token);
  return token;
}

export function issueChallenge(): string {
  state.challengeCounter += 1;
  return `chal_${state.challengeCounter}`;
}
