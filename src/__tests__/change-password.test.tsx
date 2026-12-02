import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { server } from '../mocks/server';
import { createUser, field, renderApp, seedSession } from '../test/renderApp';

function ruleState(code: string): string | null {
  return screen.getByTestId(`rule-${code}`).getAttribute('data-passed');
}

async function typeNewPassword(user: ReturnType<typeof createUser>, value: string) {
  await user.clear(field('新密码'));
  if (value.length > 0) await user.type(field('新密码'), value);
}

describe('首次改密页的 5 条实时规则', () => {
  it('输入过程中实时展示 5 条规则，且规则代码与后端一一对应', async () => {
    const user = createUser();
    seedSession();
    renderApp('/login/change-password?first=1');
    await typeNewPassword(user, 'abc');

    const codes = ['too_short', 'too_simple', 'contains_identity', 'weak_list', 'reused'];
    for (const code of codes) {
      expect(screen.getByTestId(`rule-${code}`)).toBeInTheDocument();
    }
    expect(ruleState('too_short')).toBe('false');
    expect(ruleState('too_simple')).toBe('false');
  });

  it('逐条规则在密码满足时翻绿', async () => {
    const user = createUser();
    seedSession();
    renderApp('/login/change-password?first=1');

    await typeNewPassword(user, 'Member#Space2026');
    await waitFor(() => expect(ruleState('too_short')).toBe('true'));
    expect(ruleState('too_simple')).toBe('true');
    expect(ruleState('contains_identity')).toBe('true');
    expect(ruleState('weak_list')).toBe('true');
    expect(ruleState('reused')).toBe('true');
  });

  it('命中弱口令清单时 weak_list 判定为不通过', async () => {
    const user = createUser();
    seedSession();
    renderApp('/login/change-password?first=1');
    await typeNewPassword(user, 'Admin123456!');
    await waitFor(() => expect(ruleState('weak_list')).toBe('false'));
    expect(ruleState('too_simple')).toBe('true');
    expect(ruleState('too_short')).toBe('true');
  });

  it('包含集团代码时 contains_identity 判定为不通过', async () => {
    const user = createUser();
    seedSession();
    renderApp('/login/change-password?first=1');
    await typeNewPassword(user, 'NS-1008#Abcde');
    await waitFor(() => expect(ruleState('contains_identity')).toBe('false'));
  });

  it('复用初始密码时 reused 判定为不通过', async () => {
    const user = createUser();
    seedSession();
    renderApp('/login/change-password?first=1');
    await typeNewPassword(user, 'Initial#2026');
    await waitFor(() => expect(ruleState('reused')).toBe('false'));
  });

  it('规则未满足时提交被前端拦下并给出原因', async () => {
    const user = createUser();
    seedSession();
    renderApp('/login/change-password?first=1');
    await user.type(field('当前密码'), 'Initial#2026');
    await typeNewPassword(user, 'abc');
    await user.type(field('确认新密码'), 'abc');
    await user.click(screen.getByTestId('change-submit'));
    expect(await screen.findByTestId('change-error')).toHaveTextContent('密码规则未满足');
  });

  it('服务端 422 返回的失败规则代码会被回显', async () => {
    server.use(
      http.post('/api/iam/auth/password/change', () =>
        HttpResponse.json(
          { code: 'password_policy_violation', failed_rules: ['reused'] },
          { status: 422 },
        ),
      ),
    );
    const user = createUser();
    seedSession();
    renderApp('/login/change-password?first=1');
    await user.type(field('当前密码'), 'Initial#2026');
    await typeNewPassword(user, 'Member#Space2026');
    await user.type(field('确认新密码'), 'Member#Space2026');
    await user.click(screen.getByTestId('change-submit'));

    expect(await screen.findByTestId('server-failed')).toHaveTextContent('reused');
    expect(screen.getByTestId('change-error')).toHaveTextContent('服务端校验未通过');
  });

  it('提交成功后进入完成态', async () => {
    const user = createUser();
    seedSession();
    renderApp('/login/change-password?first=1');
    await user.type(field('当前密码'), 'Initial#2026');
    await typeNewPassword(user, 'Member#Space2026');
    await user.type(field('确认新密码'), 'Member#Space2026');
    await user.click(screen.getByTestId('change-submit'));
    expect(await screen.findByTestId('change-done')).toHaveTextContent('新密码已生效');
  });
});
