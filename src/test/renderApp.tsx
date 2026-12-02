import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { SessionUserPayload } from '../api/types';
import { App } from '../App';
import { sessionStore } from '../auth/session';

export function renderApp(route = '/login') {
  return render(
    <MemoryRouter initialEntries={[route]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <App />
    </MemoryRouter>,
  );
}

export function createUser(): UserEvent {
  return userEvent.setup();
}

export function field(label: string): HTMLInputElement {
  return screen.getByLabelText(label) as HTMLInputElement;
}

/**
 * Seeds the in-memory profile exactly like a completed login step would, so
 * pages that are reached right after login can be rendered directly in tests.
 */
export function seedSession(overrides: Partial<SessionUserPayload> = {}): void {
  sessionStore.setUser({
    id: 'usr_1001',
    display_name: '示例运营专员',
    org_code: 'NS-1008',
    login_name: 'demo.operator',
    must_change_password: true,
    totp_enabled: true,
    ...overrides,
  });
}

export interface CredentialValues {
  org?: string;
  name?: string;
  password?: string;
}

export async function fillCredentials(
  user: UserEvent,
  values: CredentialValues = {},
): Promise<void> {
  const form = [
    ['集团代码', values.org ?? 'NS-1008'],
    ['登录名', values.name ?? 'demo.operator'],
    ['密码', values.password ?? 'Initial#2026'],
  ] as const;
  for (const [label, value] of form) {
    const input = field(label);
    await user.clear(input);
    await user.type(input, value);
  }
}
