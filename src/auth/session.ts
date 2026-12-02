import { useSyncExternalStore } from 'react';
import type { SessionUserPayload } from '../api/types';

export interface SessionUser {
  id: string;
  displayName: string;
  orgCode: string;
  loginName: string;
  mustChangePassword: boolean;
  totpEnabled: boolean;
}

/**
 * Profile of the signed-in operator. It carries display data only; the access
 * token deliberately stays in tokenStore so the profile can be rendered without
 * ever touching the credential.
 */
let current: SessionUser | null = null;
const listeners = new Set<() => void>();

function toSessionUser(payload: SessionUserPayload): SessionUser {
  return {
    id: payload.id,
    displayName: payload.display_name,
    orgCode: payload.org_code,
    loginName: payload.login_name,
    mustChangePassword: payload.must_change_password,
    totpEnabled: payload.totp_enabled,
  };
}

export const sessionStore = {
  get: (): SessionUser | null => current,
  setUser(payload: SessionUserPayload): void {
    current = toSessionUser(payload);
    listeners.forEach((listener) => listener());
  },
  patch(partial: Partial<SessionUser>): void {
    if (current === null) return;
    current = { ...current, ...partial };
    listeners.forEach((listener) => listener());
  },
  clear(): void {
    current = null;
    listeners.forEach((listener) => listener());
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

export function useSession(): SessionUser | null {
  return useSyncExternalStore(sessionStore.subscribe, sessionStore.get, sessionStore.get);
}
