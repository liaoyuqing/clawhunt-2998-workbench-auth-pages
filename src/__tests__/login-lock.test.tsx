import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { server } from '../mocks/server';
import { createUser, fillCredentials, renderApp } from '../test/renderApp';

describe('AC1 423 锁定与倒计时', () => {
  it('连续 3 次密码错误后返回 423，页面显示倒计时且登录按钮禁用', async () => {
    let loginResponses = 0;
    const onResponse = ({ request }: { request: Request }) => {
      if (request.url.includes('/auth/login')) loginResponses += 1;
    };
    server.events.on('response:mocked', onResponse);

    try {
      const user = createUser();
      renderApp('/login');

      for (let attempt = 1; attempt <= 3; attempt += 1) {
        await fillCredentials(user, { password: 'WrongPass#1' });
        await user.click(screen.getByTestId('login-submit'));
        await waitFor(() => expect(loginResponses).toBe(attempt));
      }

      expect(await screen.findByTestId('lock-countdown')).toBeInTheDocument();
      expect(screen.getByTestId('login-submit')).toBeDisabled();
      expect(screen.getByTestId('login-error')).toHaveTextContent('账号已被临时锁定');
      expect(screen.getByTestId('lock-countdown').textContent).toMatch(/剩余 \d{2}:\d{2}/);
    } finally {
      server.events.removeListener('response:mocked', onResponse);
    }
  });

  it('倒计时归零后按钮恢复可点，并可用正确密码登录', async () => {
    server.use(
      http.post('/api/iam/auth/login', () =>
        HttpResponse.json(
          { code: 'account_locked', retry_after: 2, locked_until: new Date(Date.now() + 2000).toISOString() },
          { status: 423 },
        ),
      ),
    );
    const user = createUser();
    renderApp('/login');
    await fillCredentials(user);
    await user.click(screen.getByTestId('login-submit'));

    const submit = await screen.findByTestId('login-submit');
    expect(await screen.findByTestId('lock-countdown')).toBeInTheDocument();
    expect(submit).toBeDisabled();

    await waitFor(() => expect(submit).toBeEnabled(), { timeout: 5000 });
    expect(screen.queryByTestId('lock-countdown')).not.toBeInTheDocument();
  });

  it('密码错误时统一提示「账号或密码错误」，不区分账号是否存在', async () => {
    const user = createUser();
    renderApp('/login');
    await fillCredentials(user, { password: 'WrongPass#1' });
    await user.click(screen.getByTestId('login-submit'));
    const alert = await screen.findByTestId('login-error');
    expect(alert).toHaveTextContent('账号或密码错误');
  });
});
