import { screen } from '@testing-library/react';
import { createUser, renderApp } from '../test/renderApp';

describe('二次验证绑定页', () => {
  it('展示二维码，手动密钥默认隐藏，点击后显示', async () => {
    const user = createUser();
    renderApp('/login/totp-setup');

    const qr = await screen.findByTestId('setup-qr');
    expect(qr.tagName).toBe('IMG');
    expect(qr.getAttribute('src')).toMatch(/^data:image\/png/);

    expect(screen.getByTestId('secret-masked')).toBeInTheDocument();
    expect(screen.queryByTestId('secret-value')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('toggle-secret'));
    expect(screen.getByTestId('secret-value').textContent).toContain('JBSW Y3DP');

    await user.click(screen.getByTestId('toggle-secret'));
    expect(screen.getByTestId('secret-masked')).toBeInTheDocument();
  });

  it('确认码不足 6 位时确认按钮不可点', async () => {
    const user = createUser();
    renderApp('/login/totp-setup');
    await screen.findByTestId('setup-qr');
    expect(screen.getByTestId('setup-confirm')).toBeDisabled();
    await user.type(screen.getByTestId('code-digit-0'), '12345');
    expect(screen.getByTestId('setup-confirm')).toBeDisabled();
    await user.type(screen.getByTestId('code-digit-5'), '6');
    expect(screen.getByTestId('setup-confirm')).toBeEnabled();
  });
});
