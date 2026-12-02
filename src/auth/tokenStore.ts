/**
 * Access-token holder.
 *
 * The token lives in this module-scoped variable only. It is never written to
 * localStorage, sessionStorage, IndexedDB or a readable cookie, so a page reload
 * cannot recover it; the session is refreshed through the HttpOnly cookie that
 * the browser attaches automatically (see api/client.ts, credentials: 'include').
 */
let accessToken: string | null = null;
let expiresAt = 0;

export const tokenStore = {
  set(token: string, expiresInSeconds: number): void {
    accessToken = token;
    expiresAt = Date.now() + expiresInSeconds * 1000;
  },
  get(): string | null {
    return accessToken;
  },
  clear(): void {
    accessToken = null;
    expiresAt = 0;
  },
  expiresAt(): number {
    return expiresAt;
  },
  isExpired(): boolean {
    return accessToken === null || Date.now() >= expiresAt;
  },
};
