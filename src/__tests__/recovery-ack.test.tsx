import { screen } from '@testing-library/react';
import { createUser, renderApp } from '../test/renderApp';

async function reachRecoveryCodes() {
  const user = createUser();
  renderApp('/login/totp-setup');
  await screen.findByTestId('setup-qr');
  await user.type(screen.getByTestId('code-digit-0'), '123456');
  await user.click(screen.getByTestId('setup-confirm'));
  await screen.findByTestId('recovery-codes');
  return user;
}

describe('AC3 恢复码页勾选门禁', () => {
  it('未勾选「我已保存」时继续按钮不可点，勾选后恢复可点', async () => {
    const user = await reachRecoveryCodes();
    const continueButton = screen.getByTestId('setup-continue');

    expect(continueButton).toBeDisabled();
    expect(screen.getByTestId('ack-hint')).toBeInTheDocument();

    await user.click(screen.getByRole('checkbox'));
    expect(screen.getByRole('checkbox')).toBeChecked();
    expect(continueButton).toBeEnabled();
    expect(screen.queryByTestId('ack-hint')).not.toBeInTheDocument();
  });

  it('一次性展示 10 个恢复码，并提供 txt 下载入口', async () => {
    await reachRecoveryCodes();
    const palette = screen.getByTestId('recovery-codes');
    expect(palette.querySelectorAll('code').length).toBe(10);
    expect(screen.getByTestId('download-codes')).toHaveTextContent('下载恢复码');
  });

  it('勾选后点击继续会离开恢复码页', async () => {
    const user = await reachRecoveryCodes();
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByTestId('setup-continue'));
    expect(await screen.findByTestId('session-empty')).toBeInTheDocument();
  });
});
