import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Checkbox } from 'tdesign-react';
import QRCode from 'qrcode';
import { ApiError } from '../api/client';
import { iamApi } from '../api/iam';
import type { TotpSetupPayload } from '../api/types';
import { AuthLayout } from '../components/AuthLayout';
import { CodeInput } from '../components/CodeInput';

function formatSecret(secret: string): string {
  return secret.replace(/(.{4})/g, '$1 ').trim();
}

export function TotpSetupPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const reason = searchParams.get('reason');
  const [setup, setSetup] = useState<TotpSetupPayload | null>(null);
  const [qrImage, setQrImage] = useState('');
  const [secretVisible, setSecretVisible] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);

  useEffect(() => {
    let cancelled = false;
    iamApi
      .totpSetup()
      .then(async (value) => {
        if (cancelled) return;
        setSetup(value);
        const dataUrl = await QRCode.toDataURL(value.otpauth_uri, {
          margin: 1,
          width: 220,
          color: { dark: '#15213a', light: '#ffffff' },
        });
        if (!cancelled) setQrImage(dataUrl);
      })
      .catch(() => {
        if (!cancelled) setError('无法获取绑定信息，请稍后重试');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function confirm(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await iamApi.confirmTotpSetup(code);
      setRecoveryCodes(result.recovery_codes);
    } catch (caught) {
      setError(caught instanceof ApiError ? '验证码不正确，请重试' : '网络异常，请稍后重试');
    } finally {
      setBusy(false);
    }
  }

  function downloadRecoveryCodes(): void {
    if (recoveryCodes === null) return;
    if (typeof URL.createObjectURL !== 'function') return;
    const header = ['会员空间平台 · 工作台账号恢复码', `账号：${setup?.account_label ?? ''}`, ''];
    const rows = recoveryCodes.map(
      (item, index) => `${(index + 1).toString().padStart(2, '0')}. ${item}`,
    );
    const body = [...header, ...rows, '', '每个恢复码仅可使用一次，请离线保存。'].join('\n');
    const blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'workbench-recovery-codes.txt';
    anchor.click();
    URL.revokeObjectURL(url);
  }

  if (recoveryCodes !== null) {
    return (
      <AuthLayout
        title="保存恢复码"
        subtitle="以下 10 个恢复码只展示这一次，请立即保存"
        width={520}
        footer={<span>恢复码页关闭后无法再次查看</span>}
      >
        <div className="recovery-grid" data-testid="recovery-codes">
          {recoveryCodes.map((item) => (
            <code key={item} className="recovery-grid__item">
              {item}
            </code>
          ))}
        </div>
        <Button tag="button" variant="outline" size="large" block onClick={downloadRecoveryCodes} data-testid="download-codes">
          下载恢复码（txt）
        </Button>
        <Checkbox
          className="ack-box"
          checked={acknowledged}
          data-testid="ack-saved"
          onChange={(checked) => setAcknowledged(checked === true)}
        >
          我已保存以上恢复码
        </Checkbox>
        <Button tag="button"
          theme="primary"
          size="large"
          block
          disabled={!acknowledged}
          data-testid="setup-continue"
          onClick={() => navigate('/workbench')}
        >
          继续
        </Button>
        {!acknowledged && (
          <div className="field__hint" data-testid="ack-hint">
            勾选「我已保存以上恢复码」后才能继续
          </div>
        )}
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="绑定身份验证器"
      subtitle="首次登录必须绑定，绑定后方可进入工作台"
      width={520}
      footer={<Link to="/login">返回登录</Link>}
    >
      {reason === 'low-recovery' && (
        <div className="auth-note auth-note--warn" data-testid="reason-note">
          剩余恢复码不足，请重新绑定以生成新的恢复码
        </div>
      )}
      <div className="setup-block">
        <div className="setup-block__title">1. 扫码添加</div>
        {qrImage.length > 0 ? (
          <img className="setup-qr" src={qrImage} alt="身份验证器绑定二维码" data-testid="setup-qr" />
        ) : (
          <div className="setup-qr setup-qr--loading" data-testid="setup-qr-loading">二维码生成中</div>
        )}
        <div className="setup-secret">
          <span className="field__label">手动输入密钥</span>
          {secretVisible ? (
            <code data-testid="secret-value">{formatSecret(setup?.secret ?? '')}</code>
          ) : (
            <code data-testid="secret-masked">•••• •••• •••• ••••</code>
          )}
          <button
            type="button"
            className="text-button"
            data-testid="toggle-secret"
            onClick={() => setSecretVisible((value) => !value)}
          >
            {secretVisible ? '隐藏' : '显示'}
          </button>
        </div>
      </div>

      <form className="setup-block" onSubmit={confirm} noValidate>
        <div className="setup-block__title">2. 输入验证器生成的 6 位码</div>
        <CodeInput value={code} disabled={busy} onChange={setCode} />
        {error.length > 0 && (
          <div className="auth-alert" role="alert">
            {error}
          </div>
        )}
        <Button tag="button"
          theme="primary"
          size="large"
          type="submit"
          block
          loading={busy}
          disabled={code.length !== 6}
          data-testid="setup-confirm"
        >
          确认绑定
        </Button>
      </form>
    </AuthLayout>
  );
}
