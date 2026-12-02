import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Input } from 'tdesign-react';
import { ApiError } from '../api/client';
import { iamApi } from '../api/iam';
import type { AuthConfig, LoginSuccess } from '../api/types';
import { AuthLayout } from '../components/AuthLayout';
import { externalNavigation } from '../auth/navigation';
import { sessionStore } from '../auth/session';
import { tokenStore } from '../auth/tokenStore';

function formatRemaining(totalSeconds: number): string {
  const seconds = Math.max(0, totalSeconds);
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes.toString().padStart(2, '0')}:${rest.toString().padStart(2, '0')}`;
}

export function LoginPage() {
  const navigate = useNavigate();
  const [config, setConfig] = useState<AuthConfig | null>(null);
  const [orgCode, setOrgCode] = useState('');
  const [loginName, setLoginName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [lockUntil, setLockUntil] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [qrBusy, setQrBusy] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    iamApi
      .config()
      .then((value) => {
        if (!cancelled) setConfig(value);
      })
      .catch(() => {
        if (!cancelled) setConfig(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (lockUntil === null) return undefined;
    setRemaining(Math.max(0, Math.ceil((lockUntil - Date.now()) / 1000)));
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((lockUntil - Date.now()) / 1000));
      setRemaining(left);
      if (left <= 0) {
        setLockUntil(null);
        setError('');
      }
    }, 250);
    return () => clearInterval(timer);
  }, [lockUntil]);

  const locked = lockUntil !== null && remaining > 0;

  function acceptSession(result: LoginSuccess): void {
    if (result.access_token && typeof result.expires_in === 'number') {
      tokenStore.set(result.access_token, result.expires_in);
    }
    sessionStore.setUser(result.user);
    if (result.next_step === 'totp') {
      navigate(`/login/totp?challenge=${encodeURIComponent(result.challenge_id ?? '')}`);
      return;
    }
    if (result.next_step === 'change_password') {
      navigate('/login/change-password?first=1');
      return;
    }
    navigate('/workbench');
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (locked || busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await iamApi.login({
        org_code: orgCode.trim(),
        login_name: loginName.trim(),
        password,
      });
      acceptSession(result);
    } catch (caught) {
      if (caught instanceof ApiError) {
        if (caught.status === 423) {
          const retryAfter = Number(caught.payload.retry_after ?? 30);
          setLockUntil(Date.now() + retryAfter * 1000);
          setError('登录失败次数过多，账号已被临时锁定');
        } else if (caught.status === 401) {
          setError('账号或密码错误');
        } else {
          setError('登录服务暂不可用，请稍后重试');
        }
      } else {
        setError('网络异常，请稍后重试');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleQr(provider: string): Promise<void> {
    setQrBusy(provider);
    try {
      const result = await iamApi.startQrLogin(provider);
      externalNavigation.goto(result.authorize_url);
    } catch {
      setError('扫码登录暂不可用');
    } finally {
      setQrBusy(null);
    }
  }

  const providers = (config?.qr_providers ?? []).filter((item) => item.enabled);

  return (
    <AuthLayout title="登录工作台" subtitle="使用集团账号登录，首次登录需完成二次验证">
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <label className="field">
          <span className="field__label">集团代码</span>
          <Input
            size="large"
            value={orgCode}
            data-testid="org-code"
            onChange={(value) => setOrgCode(String(value))}
          />
        </label>
        <label className="field">
          <span className="field__label">登录名</span>
          <Input
            size="large"
            value={loginName}
            data-testid="login-name"
            onChange={(value) => setLoginName(String(value))}
          />
        </label>
        <label className="field">
          <span className="field__label">密码</span>
          <Input
            size="large"
            type="password"
            value={password}
            data-testid="password"
            onChange={(value) => setPassword(String(value))}
          />
        </label>

        {error.length > 0 && (
          <div className="auth-alert" role="alert" data-testid="login-error">
            <span>{error}</span>
            {locked && (
              <span className="auth-alert__countdown" data-testid="lock-countdown">
                剩余 {formatRemaining(remaining)}
              </span>
            )}
          </div>
        )}

        <Button tag="button"
          theme="primary"
          size="large"
          type="submit"
          block
          loading={busy}
          disabled={locked}
          data-testid="login-submit"
        >
          {locked ? `账号已锁定（${formatRemaining(remaining)}）` : '登录'}
        </Button>

        <div className="auth-links">
          <Link to="/login/totp-setup">尚未绑定二次验证？</Link>
          <span className="auth-links__hint">忘记密码请联系集团管理员重置</span>
        </div>
      </form>

      {providers.length > 0 && (
        <div className="qr-entries" data-testid="qr-entries">
          <div className="qr-entries__divider"><span>或使用扫码登录</span></div>
          <div className="qr-entries__row">
            {providers.map((provider) => (
              <Button tag="button"
                key={provider.id}
                variant="outline"
                size="large"
                loading={qrBusy === provider.id}
                data-testid={`qr-${provider.id}`}
                onClick={() => void handleQr(provider.id)}
              >
                {provider.label}
              </Button>
            ))}
          </div>
        </div>
      )}
    </AuthLayout>
  );
}
