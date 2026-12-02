import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { vi } from 'vitest';
import { externalNavigation } from '../auth/navigation';
import { server } from '../mocks/server';
import { createUser, field, fillCredentials, renderApp } from '../test/renderApp';

describe('扫码登录入口', () => {
  it('按配置展示两个扫码入口', async () => {
    renderApp('/login');
    expect(await screen.findByTestId('qr-wecom')).toHaveTextContent('企业微信扫码');
    expect(screen.getByTestId('qr-feishu')).toHaveTextContent('飞书扫码');
  });

  it('配置关闭时对应入口不渲染', async () => {
    server.use(
      http.get('/api/iam/auth/config', () =>
        HttpResponse.json({
          totp_required: true,
          password_min_length: 12,
          recovery_code_threshold: 3,
          qr_providers: [
            { id: 'wecom', label: '企业微信扫码', enabled: true },
            { id: 'feishu', label: '飞书扫码', enabled: false },
          ],
        }),
      ),
    );
    renderApp('/login');
    expect(await screen.findByTestId('qr-wecom')).toBeInTheDocument();
    expect(screen.queryByTestId('qr-feishu')).not.toBeInTheDocument();
  });

  it('点击扫码入口会请求授权地址并跳转', async () => {
    const goto = vi.spyOn(externalNavigation, 'goto').mockImplementation(() => undefined);
    const user = createUser();
    renderApp('/login');
    await user.click(await screen.findByTestId('qr-wecom'));
    await waitFor(() => expect(goto).toHaveBeenCalledTimes(1));
    expect(goto.mock.calls[0][0]).toContain('/qr/wecom/authorize');
  });
});

describe('扫码回调绑定', () => {
  it('bind_required 时引导用账号密码完成绑定', async () => {
    const user = createUser();
    renderApp('/login/qr-callback?code=qr_code_1&state=st_wecom_1&provider=wecom');

    expect(await screen.findByTestId('bind-required-note')).toHaveTextContent('未关联工作台账号');
    await user.type(field('集团代码'), 'NS-1008');
    await user.type(field('登录名'), 'demo.operator');
    await user.type(field('密码'), 'Initial#2026');
    await user.click(screen.getByTestId('bind-submit'));
    expect(await screen.findByTestId('workbench-session')).toHaveTextContent('示例运营专员');
  });

  it('缺少授权码时给出可返回的错误态', async () => {
    renderApp('/login/qr-callback');
    expect(await screen.findByTestId('qr-error')).toHaveTextContent('重新发起扫码');
  });
});

describe('激活页', () => {
  it('有效令牌进入设置密码表单并展示规则', async () => {
    const user = createUser();
    renderApp('/activate?token=act_demo_2026');
    await screen.findByTestId('activate-password');
    await user.type(field('设置密码'), 'abc');
    expect(await screen.findByTestId('rule-too_short')).toHaveAttribute('data-passed', 'false');
  });

  it('密码不合格时提交被拦下，合格后激活成功', async () => {
    const user = createUser();
    renderApp('/activate?token=act_demo_2026');
    await screen.findByTestId('activate-password');

    await user.type(field('设置密码'), 'abc');
    await user.type(field('确认密码'), 'abc');
    await user.click(screen.getByTestId('activate-submit'));
    expect(await screen.findByTestId('activate-form-error')).toHaveTextContent('密码规则未满足');

    await user.clear(field('设置密码'));
    await user.type(field('设置密码'), 'Member#Space2026');
    await user.clear(field('确认密码'));
    await user.type(field('确认密码'), 'Member#Space2026');
    await user.click(screen.getByTestId('activate-submit'));
    expect(await screen.findByTestId('activate-done')).toHaveTextContent('账号激活成功');
  });

  it('无效令牌显示失效提示', async () => {
    renderApp('/activate?token=act_expired');
    expect(await screen.findByTestId('activate-error')).toHaveTextContent('已失效');
  });
});

describe('登录后的工作台', () => {
  it('完整登录链路进入工作台并显示内存令牌状态', async () => {
    const user = createUser();
    renderApp('/login');
    await fillCredentials(user);
    await user.click(screen.getByTestId('login-submit'));
    await screen.findByTestId('code-input');
    await user.type(screen.getByTestId('code-digit-0'), '123456');
    expect(await screen.findByTestId('token-state')).toHaveTextContent('内存中存在');
  });
});
