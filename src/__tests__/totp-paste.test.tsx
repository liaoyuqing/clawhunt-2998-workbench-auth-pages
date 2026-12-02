import { fireEvent, screen, waitFor } from '@testing-library/react';
import { createUser, renderApp } from '../test/renderApp';

function codeInput(): HTMLElement {
  return screen.getByTestId('code-input');
}

function digits(): string[] {
  return [0, 1, 2, 3, 4, 5].map(
    (index) => (screen.getByTestId(`code-digit-${index}`) as HTMLInputElement).value,
  );
}

describe('AC2 粘贴 6 位验证码自动拆分并提交', () => {
  it('粘贴 6 位数字后自动填满 6 个输入框并完成验证', async () => {
    renderApp('/login/totp?challenge=chal_1');
    await screen.findByTestId('code-input');

    fireEvent.paste(codeInput(), {
      clipboardData: { getData: () => '123456' },
    });

    expect(digits()).toEqual(['1', '2', '3', '4', '5', '6']);
    const done = await screen.findByTestId('workbench-session', {}, { timeout: 4000 });
    expect(done).toHaveTextContent('已登录');
  });

  it('粘贴内容带空格与连字符时只保留数字', async () => {
    renderApp('/login/totp?challenge=chal_2');
    await screen.findByTestId('code-input');
    fireEvent.paste(codeInput(), {
      clipboardData: { getData: () => ' 12 34-56 ' },
    });
    expect(digits()).toEqual(['1', '2', '3', '4', '5', '6']);
    await screen.findByTestId('workbench-session', {}, { timeout: 4000 });
  });

  it('逐位输入第 6 位后同样自动提交', async () => {
    const user = createUser();
    renderApp('/login/totp?challenge=chal_3');
    await screen.findByTestId('code-input');

    for (let index = 0; index < 5; index += 1) {
      await user.type(screen.getByTestId(`code-digit-${index}`), String(index + 1));
    }

    // 前 5 位只填格不提交，第 6 位落下才会自动验证
    expect(digits()).toEqual(['1', '2', '3', '4', '5', '']);
    expect(screen.queryByTestId('workbench-session')).not.toBeInTheDocument();

    await user.type(screen.getByTestId('code-digit-5'), '6');
    await screen.findByTestId('workbench-session', {}, { timeout: 4000 });
  });

  it('验证码错误时清空输入并提示，可重新输入', async () => {
    const user = createUser();
    renderApp('/login/totp?challenge=chal_4');
    await screen.findByTestId('code-input');

    fireEvent.paste(codeInput(), {
      clipboardData: { getData: () => '654321' },
    });
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('验证码不正确');
    await waitFor(() => expect(digits()).toEqual(['', '', '', '', '', '']));

    for (let index = 0; index < 6; index += 1) {
      await user.type(screen.getByTestId(`code-digit-${index}`), String(index + 1));
    }
    await screen.findByTestId('workbench-session', {}, { timeout: 4000 });
  });
});
