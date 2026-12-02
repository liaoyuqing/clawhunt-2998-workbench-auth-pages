import { http, HttpResponse } from 'msw';
import {
  DEFAULT_ACTIVATION_TOKEN,
  DEFAULT_PASSWORD,
  DEFAULT_RECOVERY_CODE,
  DEFAULT_TOTP_CODE,
  getMockState,
  issueChallenge,
  issueToken,
  MAX_FAILED_ATTEMPTS,
  type MockAccount,
} from './state';

const JSON_HEADERS = { 'Content-Type': 'application/json' };

const SERVER_WEAK_LIST = [
  'password1234',
  'passw0rd!234',
  'qwerty123456',
  'abcd1234!@#$',
  'admin123456!',
  'welcome12345!',
];

/** Server-side policy mirror: returns the rule codes that the password violates. */
function serverRuleViolations(password: string, account: MockAccount): string[] {
  const violations: string[] = [];
  const lower = password.toLowerCase();
  if (password.length < 12) violations.push('too_short');
  const classes = [
    /[A-Z]/.test(password),
    /[a-z]/.test(password),
    /[0-9]/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ];
  if (classes.some((hit) => !hit)) violations.push('too_simple');
  const identityTokens = [account.loginName, account.orgCode, account.employeeNo];
  if (identityTokens.some((token) => lower.includes(token.toLowerCase()))) {
    violations.push('contains_identity');
  }
  if (SERVER_WEAK_LIST.includes(lower)) violations.push('weak_list');
  if (getMockState().passwordHistory.includes(password)) violations.push('reused');
  return violations;
}

function userPayload(account: MockAccount) {
  return {
    id: account.id,
    display_name: account.displayName,
    org_code: account.orgCode,
    login_name: account.loginName,
    must_change_password: account.mustChangePassword,
    totp_enabled: account.totpEnabled,
  };
}

function issueSession(account: MockAccount, nextStep: 'totp' | 'change_password' | 'home') {
  if (nextStep !== 'home') {
    return HttpResponse.json(
      { next_step: nextStep, user: userPayload(account), challenge_id: issueChallenge() },
      { status: 200, headers: JSON_HEADERS },
    );
  }
  const token = issueToken();
  // 生产的续期凭据由服务端以 HttpOnly Cookie 下发；Mock 层不做浏览器 Cookie 罐，
  // 以免测试与截图中出现与令牌无关的存储键。
  return HttpResponse.json(
    {
      next_step: 'home',
      user: userPayload(account),
      access_token: token,
      expires_in: 1800,
      challenge_id: issueChallenge(),
    },
    { status: 200, headers: JSON_HEADERS },
  );
}

function lockedResponse(seconds: number, until: number) {
  return HttpResponse.json(
    {
      code: 'account_locked',
      retry_after: seconds,
      locked_until: new Date(until).toISOString(),
    },
    { status: 423, headers: JSON_HEADERS },
  );
}

function findAccount(loginName: string, orgCode: string): MockAccount | undefined {
  return getMockState().accounts.find(
    (item) =>
      item.loginName === loginName.trim().toLowerCase() &&
      item.orgCode.toUpperCase() === orgCode.trim().toUpperCase(),
  );
}

export const handlers = [
  http.get('/api/iam/auth/config', () => {
    const state = getMockState();
    return HttpResponse.json(
      {
        totp_required: true,
        qr_providers: state.qrProviders,
        password_min_length: 12,
        recovery_code_threshold: state.recoveryThreshold,
      },
      { headers: JSON_HEADERS },
    );
  }),

  http.post('/api/iam/auth/login', async ({ request }) => {
    const body = (await request.json()) as {
      org_code: string;
      login_name: string;
      password: string;
    };
    const state = getMockState();
    const key = `${body.org_code.trim().toUpperCase()}::${body.login_name.trim().toLowerCase()}`;
    const now = Date.now();
    const until = state.lockUntil[key] ?? 0;
    if (until > now) {
      return lockedResponse(Math.ceil((until - now) / 1000), until);
    }
    const account = findAccount(body.login_name, body.org_code);
    if (!account || account.password !== body.password) {
      const attempts = (state.failedAttempts[key] ?? 0) + 1;
      state.failedAttempts[key] = attempts;
      if (attempts >= MAX_FAILED_ATTEMPTS) {
        const lockedUntil = now + state.lockSeconds * 1000;
        state.lockUntil[key] = lockedUntil;
        state.failedAttempts[key] = 0;
        return lockedResponse(state.lockSeconds, lockedUntil);
      }
      return HttpResponse.json(
        { code: 'invalid_credentials', message: '账号或密码错误' },
        { status: 401, headers: JSON_HEADERS },
      );
    }
    state.failedAttempts[key] = 0;
    if (account.totpEnabled) return issueSession(account, 'totp');
    if (account.mustChangePassword) return issueSession(account, 'change_password');
    return issueSession(account, 'home');
  }),

  http.post('/api/iam/auth/totp/verify', async ({ request }) => {
    const body = (await request.json()) as { challenge_id: string; code: string };
    if (!body.challenge_id) {
      return HttpResponse.json({ code: 'challenge_missing' }, { status: 400 });
    }
    if (body.code !== DEFAULT_TOTP_CODE) {
      return HttpResponse.json(
        { code: 'invalid_totp', message: '验证码不正确' },
        { status: 401, headers: JSON_HEADERS },
      );
    }
    const account = getMockState().accounts[0];
    return issueSession(account, 'home');
  }),

  http.post('/api/iam/auth/totp/verify-recovery', async ({ request }) => {
    const body = (await request.json()) as { challenge_id: string; recovery_code: string };
    if (body.recovery_code.trim().toUpperCase() !== DEFAULT_RECOVERY_CODE) {
      return HttpResponse.json(
        { code: 'invalid_recovery_code', message: '恢复码无效' },
        { status: 401, headers: JSON_HEADERS },
      );
    }
    const state = getMockState();
    state.remainingRecoveryCodes = Math.max(0, state.remainingRecoveryCodes - 1);
    return issueSession(state.accounts[0], 'home');
  }),

  http.get('/api/iam/auth/recovery-codes/remaining', () => {
    const state = getMockState();
    return HttpResponse.json(
      { remaining: state.remainingRecoveryCodes, threshold: state.recoveryThreshold },
      { headers: JSON_HEADERS },
    );
  }),

  http.post('/api/iam/auth/totp/setup', () => {
    const state = getMockState();
    const account = state.accounts[0];
    const label = `${account.orgCode}:${account.loginName}`;
    return HttpResponse.json(
      {
        secret: state.totpSecret,
        account_label: label,
        otpauth_uri: `otpauth://totp/${encodeURIComponent(label)}?secret=${state.totpSecret}&issuer=Workbench`,
      },
      { headers: JSON_HEADERS },
    );
  }),

  http.post('/api/iam/auth/totp/setup/confirm', async ({ request }) => {
    const body = (await request.json()) as { code: string };
    if (body.code !== DEFAULT_TOTP_CODE) {
      return HttpResponse.json(
        { code: 'invalid_totp', message: '验证码不正确' },
        { status: 401, headers: JSON_HEADERS },
      );
    }
    const codes = Array.from({ length: 10 }, (_, index) => {
      const block = (index + 11).toString(36).toUpperCase().padStart(4, '0');
      return `${block.slice(0, 2)}${(index + 1).toString().padStart(2, '0')}-${block}`;
    });
    getMockState().remainingRecoveryCodes = 10;
    return HttpResponse.json({ recovery_codes: codes }, { headers: JSON_HEADERS });
  }),

  http.post('/api/iam/auth/password/change', async ({ request }) => {
    const body = (await request.json()) as {
      current_password: string;
      new_password: string;
      confirm_password: string;
    };
    const state = getMockState();
    const account = state.accounts[0];
    if (body.current_password !== DEFAULT_PASSWORD && body.current_password !== account.password) {
      return HttpResponse.json(
        { code: 'invalid_current_password', failed_rules: [] },
        { status: 400, headers: JSON_HEADERS },
      );
    }
    if (body.new_password !== body.confirm_password) {
      return HttpResponse.json(
        { code: 'confirm_mismatch', failed_rules: [] },
        { status: 400, headers: JSON_HEADERS },
      );
    }
    const failed = serverRuleViolations(body.new_password, account);
    if (failed.length > 0) {
      return HttpResponse.json(
        { code: 'password_policy_violation', failed_rules: failed },
        { status: 422, headers: JSON_HEADERS },
      );
    }
    account.password = body.new_password;
    account.mustChangePassword = false;
    state.passwordHistory = [body.new_password, ...state.passwordHistory].slice(0, 3);
    return HttpResponse.json({ changed: true }, { headers: JSON_HEADERS });
  }),

  http.post('/api/iam/auth/qr/:provider/start', ({ params }) => {
    const provider = String(params.provider);
    const state = getMockState();
    const entry = state.qrProviders.find((item) => item.id === provider);
    if (!entry || !entry.enabled) {
      return HttpResponse.json(
        { code: 'provider_disabled' },
        { status: 404, headers: JSON_HEADERS },
      );
    }
    const qrState = `st_${provider}_${Math.random().toString(36).slice(2, 10)}`;
    return HttpResponse.json(
      {
        provider,
        state: qrState,
        authorize_url: `https://sso.workbench-mock.test/qr/${provider}/authorize?state=${qrState}`,
      },
      { headers: JSON_HEADERS },
    );
  }),

  http.get('/api/iam/auth/qr/callback', ({ request }) => {
    const url = new URL(request.url);
    const provider = url.searchParams.get('provider') ?? 'wecom';
    const code = url.searchParams.get('code') ?? '';
    if (code.length === 0) {
      return HttpResponse.json(
        { code: 'missing_code' },
        { status: 400, headers: JSON_HEADERS },
      );
    }
    return HttpResponse.json(
      {
        status: 'bind_required',
        provider,
        ticket: 'tk_bind_01',
        display_name: '示例团长',
      },
      { headers: JSON_HEADERS },
    );
  }),

  http.post('/api/iam/auth/qr/bind', async ({ request }) => {
    const body = (await request.json()) as {
      ticket: string;
      org_code: string;
      login_name: string;
      password: string;
    };
    const account = findAccount(body.login_name, body.org_code);
    if (!account || account.password !== body.password) {
      return HttpResponse.json(
        { code: 'invalid_credentials', message: '账号或密码错误' },
        { status: 401, headers: JSON_HEADERS },
      );
    }
    return issueSession(account, 'home');
  }),

  http.get('/api/iam/auth/activate', ({ request }) => {
    const url = new URL(request.url);
    const token = url.searchParams.get('token') ?? '';
    if (token !== DEFAULT_ACTIVATION_TOKEN) {
      return HttpResponse.json(
        { code: 'invalid_activation_token' },
        { status: 410, headers: JSON_HEADERS },
      );
    }
    return HttpResponse.json(
      { status: 'valid', org_code: 'NS-1008', login_name: 'new.member' },
      { headers: JSON_HEADERS },
    );
  }),

  http.post('/api/iam/auth/activate', async ({ request }) => {
    const body = (await request.json()) as { token: string; password: string };
    if (body.token !== DEFAULT_ACTIVATION_TOKEN) {
      return HttpResponse.json(
        { code: 'invalid_activation_token' },
        { status: 410, headers: JSON_HEADERS },
      );
    }
    const account: MockAccount = {
      id: 'usr_2001',
      loginName: 'new.member',
      orgCode: 'NS-1008',
      displayName: '待激活成员',
      password: body.password,
      mustChangePassword: false,
      totpEnabled: false,
      employeeNo: 'E-20999',
    };
    const failed = serverRuleViolations(body.password, account);
    if (failed.length > 0) {
      return HttpResponse.json(
        { code: 'password_policy_violation', failed_rules: failed },
        { status: 422, headers: JSON_HEADERS },
      );
    }
    return HttpResponse.json({ activated: true }, { headers: JSON_HEADERS });
  }),

  http.post('/api/iam/auth/refresh', () => {
    const token = issueToken();
    return HttpResponse.json(
      { access_token: token, expires_in: 1800 },
      { headers: JSON_HEADERS },
    );
  }),

  http.post('/api/iam/auth/logout', () =>
    HttpResponse.json({ signed_out: true }, { headers: JSON_HEADERS }),
  ),
];
