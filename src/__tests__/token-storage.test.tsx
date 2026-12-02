import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { sessionStore } from '../auth/session';
import { tokenStore } from '../auth/tokenStore';
import { createUser, fillCredentials, renderApp } from '../test/renderApp';

async function signInCompletely(): Promise<string> {
  const user = createUser();
  renderApp('/login');
  await fillCredentials(user);
  await user.click(screen.getByTestId('login-submit'));
  await screen.findByTestId('code-input');
  fireEvent.paste(screen.getByTestId('code-input'), {
    clipboardData: { getData: () => '123456' },
  });
  await screen.findByTestId('workbench-session', {}, { timeout: 4000 });
  const token = tokenStore.get();
  if (token === null) throw new Error('access token was not issued');
  return token;
}

function dumpStorage(storage: Storage): string {
  const parts: string[] = [];
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index) ?? '';
    parts.push(key + '=' + (storage.getItem(key) ?? ''));
  }
  return parts.join('&');
}

describe('AC4 访问令牌只存内存', () => {
  it('登录完成后 localStorage 与 sessionStorage 中都不存在访问令牌', async () => {
    const token = await signInCompletely();

    // 令牌确实存在且可从内存取回，避免出现「没登录成功所以没存」的假通过
    expect(token).toMatch(/^at_mock_\d+$/);
    expect(tokenStore.get()).toBe(token);

    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
    expect(dumpStorage(window.localStorage)).not.toContain(token);
    expect(dumpStorage(window.sessionStorage)).not.toContain(token);
    expect(JSON.stringify(Object.entries(window.localStorage))).not.toContain(token);
    expect(JSON.stringify(Object.entries(window.sessionStorage))).not.toContain(token);
    expect(document.cookie).not.toContain(token);
  });

  it('刷新后内存令牌清空，页面回到未登录状态', async () => {
    const token = await signInCompletely();
    expect(tokenStore.get()).toBe(token);
    // 模拟整页刷新：内存里的令牌与登录资料同时消失，页面重新挂载
    await act(async () => {
      tokenStore.clear();
      sessionStore.clear();
    });
    cleanup();
    renderApp('/workbench');
    expect(await screen.findByTestId('session-empty')).toBeInTheDocument();
    expect(window.localStorage.length).toBe(0);
  });
});
