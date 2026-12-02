import { request } from './client';
import type {
  ActivationPayload,
  AuthConfig,
  LoginPayload,
  LoginSuccess,
  QrCallbackPayload,
  QrStartPayload,
  TotpSetupConfirmed,
  TotpSetupPayload,
} from './types';

export const iamApi = {
  async config(): Promise<AuthConfig> {
    return request<AuthConfig>('/iam/auth/config');
  },

  async login(payload: LoginPayload): Promise<LoginSuccess> {
    return request<LoginSuccess>('/iam/auth/login', { method: 'POST', body: payload });
  },

  async verifyTotp(challengeId: string, code: string): Promise<LoginSuccess> {
    return request<LoginSuccess>('/iam/auth/totp/verify', {
      method: 'POST',
      body: { challenge_id: challengeId, code },
    });
  },

  async verifyRecoveryCode(challengeId: string, recoveryCode: string): Promise<LoginSuccess> {
    return request<LoginSuccess>('/iam/auth/totp/verify-recovery', {
      method: 'POST',
      body: { challenge_id: challengeId, recovery_code: recoveryCode },
    });
  },

  async remainingRecoveryCodes(): Promise<{ remaining: number; threshold: number }> {
    return request<{ remaining: number; threshold: number }>('/iam/auth/recovery-codes/remaining');
  },

  async totpSetup(): Promise<TotpSetupPayload> {
    return request<TotpSetupPayload>('/iam/auth/totp/setup', { method: 'POST' });
  },

  async confirmTotpSetup(code: string): Promise<TotpSetupConfirmed> {
    return request<TotpSetupConfirmed>('/iam/auth/totp/setup/confirm', {
      method: 'POST',
      body: { code },
    });
  },

  async changePassword(payload: {
    current_password: string;
    new_password: string;
    confirm_password: string;
  }): Promise<{ changed: boolean }> {
    return request<{ changed: boolean }>('/iam/auth/password/change', {
      method: 'POST',
      body: payload,
    });
  },

  async startQrLogin(provider: string): Promise<QrStartPayload> {
    return request<QrStartPayload>(`/iam/auth/qr/${provider}/start`, { method: 'POST' });
  },

  async completeQrCallback(code: string, state: string): Promise<QrCallbackPayload> {
    return request<QrCallbackPayload>('/iam/auth/qr/callback', {
      method: 'GET',
      query: { code, state },
    });
  },

  async bindQrIdentity(payload: {
    ticket: string;
    org_code: string;
    login_name: string;
    password: string;
  }): Promise<LoginSuccess> {
    return request<LoginSuccess>('/iam/auth/qr/bind', { method: 'POST', body: payload });
  },

  async inspectActivation(token: string): Promise<ActivationPayload> {
    return request<ActivationPayload>('/iam/auth/activate', {
      method: 'GET',
      query: { token },
    });
  },

  async activateAccount(token: string, password: string): Promise<{ activated: boolean }> {
    return request<{ activated: boolean }>('/iam/auth/activate', {
      method: 'POST',
      body: { token, password },
    });
  },

  async refresh(): Promise<{ access_token: string; expires_in: number }> {
    return request<{ access_token: string; expires_in: number }>('/iam/auth/refresh', {
      method: 'POST',
    });
  },

  async logout(): Promise<{ signed_out: boolean }> {
    return request<{ signed_out: boolean }>('/iam/auth/logout', { method: 'POST' });
  },
};
