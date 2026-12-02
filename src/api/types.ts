export type PasswordRuleCode =
  | 'too_short'
  | 'too_simple'
  | 'contains_identity'
  | 'weak_list'
  | 'reused';

export interface PasswordRuleResult {
  code: PasswordRuleCode;
  passed: boolean;
}

export interface AuthConfig {
  totp_required: boolean;
  qr_providers: Array<{ id: string; label: string; enabled: boolean }>;
  password_min_length: number;
  recovery_code_threshold: number;
}

export interface LoginPayload {
  org_code: string;
  login_name: string;
  password: string;
}

export interface SessionUserPayload {
  id: string;
  display_name: string;
  org_code: string;
  login_name: string;
  must_change_password: boolean;
  totp_enabled: boolean;
}

/**
 * A successful authentication step. `access_token` is present only once the
 * full factor chain has been satisfied; the TOTP challenge step returns no token.
 */
export interface LoginSuccess {
  next_step: 'totp' | 'change_password' | 'home';
  user: SessionUserPayload;
  access_token?: string;
  expires_in?: number;
  challenge_id?: string;
}

export interface LockedPayload {
  code: 'account_locked';
  retry_after: number;
  locked_until: string;
}

export interface TotpSetupPayload {
  secret: string;
  otpauth_uri: string;
  account_label: string;
}

export interface TotpSetupConfirmed {
  recovery_codes: string[];
}

export interface QrStartPayload {
  provider: string;
  authorize_url: string;
  state: string;
}

export interface QrCallbackPayload {
  status: 'bind_required' | 'signed_in';
  provider: string;
  ticket: string;
  display_name?: string;
  access_token?: string;
  expires_in?: number;
}

export interface ActivationPayload {
  status: 'valid';
  org_code: string;
  login_name: string;
}
