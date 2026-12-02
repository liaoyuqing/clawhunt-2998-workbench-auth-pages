import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Input } from 'tdesign-react';
import { ApiError } from '../api/client';
import { iamApi } from '../api/iam';
import type { LoginSuccess } from '../api/types';
import { AuthLayout } from '../components/AuthLayout';
import { CodeInput } from '../components/CodeInput';
import { sessionStore } from '../auth/session';
import { tokenStore } from '../auth/tokenStore';

type Mode = 'totp' | 'recovery';

export function TotpPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const challengeId = searchParams.get('challenge') ?? '';
  const [mode, setMode] = useState<Mode>('totp');
  const [code, setCode] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [remainingCodes, setRemainingCodes] = useState<number | null>(null);
  const [threshold, setThreshold] = useState(3);
  const submitted = useRef('');

  useEffect(() => {
    let cancelled = false;
    iamApi
      .remainingRecoveryCodes()
      .then((value) => {
        if (cancelled) return;
        setRemainingCodes(value.remaining);
        setThreshold(value.threshold);
      })
      .catch(() => {
        if (!cancelled) setRemainingCodes(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const acceptSession = useCallback(
    (result: LoginSuccess) => {
      if (result.access_token && typeof result.expires_in === 'number') {
        tokenStore.set(result.access_token, result.expires_in);
      }
      sessionStore.setUser(result.user);
      navigate('/workbench');
    },
    [navigate],
  );

  const submitCode = useCallback(
    async (value: string) => {
      if (value.length !== 6 || busy) return;
      setBusy(true);
      setError('');
      try {
        const result = await iamApi.verifyTotp(challengeId, value);
        acceptSession(result);
      } catch (caught) {
        setError(caught instanceof ApiError ? '验证码不正确或已过期' : '网络异常，请稍后重试');
        setCode('');
        submitted.current = '';
      } finally {
        setBusy(false);
      }
    },
    [acceptSession, busy, challengeId],
  );

  async function submitRecovery(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await iamApi.verifyRecoveryCode(challengeId, recoveryCode.trim().toUpperCase());
      acceptSession(result);
    } catch (caught) {
      setError(caught instanceof ApiError ? '恢复码无效或已被使用' : '网络异常，请稍后重试');
    } finally {
      setBusy(false);
    }
  }

  const lowRecoveryCodes = remainingCodes !== null && remainingCodes < threshold;

  return (
    <AuthLayout
      title="二次验证"
      subtitle="输入身份验证器中的 6 位验证码以完成登录"
      footer={<Link to="/login">返回重新登录</Link>}
    >
      {lowRecoveryCodes && (
        <div className="auth-note auth-note--warn" data-testid="recovery-warning">
          <span>
            剩余恢复码 {remainingCodes} 个，少于 {threshold} 个，建议立即重新生成
          </span>
          <Link to="/login/totp-setup?reason=low-recovery">重新生成</Link>
        </div>
      )}

      {mode === 'totp' ? (
        <div className="auth-form">
          <div className="field__label">6 位验证码</div>
          <CodeInput
            value={code}
            autoFocus
            disabled={busy}
            invalid={error.length > 0}
            onChange={(value) => {
              setCode(value);
              if (value.length < 6) submitted.current = '';
            }}
            onFilled={(value) => {
              if (submitted.current === value) return;
              submitted.current = value;
              void submitCode(value);
            }}
          />
          <div className="field__hint" data-testid="typed-code">
            已输入 {code.length} / 6 位，输入完成后自动提交
          </div>
          {error.length > 0 && (
            <div className="auth-alert" role="alert">
              {error}
            </div>
          )}
          <Button tag="button"
            theme="primary"
            size="large"
            block
            loading={busy}
            disabled={code.length !== 6}
            data-testid="totp-submit"
            onClick={() => void submitCode(code)}
          >
            验证
          </Button>
          <button
            type="button"
            className="text-button"
            data-testid="switch-to-recovery"
            onClick={() => {
              setMode('recovery');
              setError('');
            }}
          >
            使用恢复码
          </button>
        </div>
      ) : (
        <form className="auth-form" onSubmit={submitRecovery} noValidate>
          <label className="field">
            <span className="field__label">恢复码（10 位，可含连字符）</span>
            <Input
              size="large"
              value={recoveryCode}
              data-testid="recovery-code"
              onChange={(value) => setRecoveryCode(String(value).toUpperCase())}
            />
          </label>
          {error.length > 0 && (
            <div className="auth-alert" role="alert">
              {error}
            </div>
          )}
          <Button tag="button" theme="primary" size="large" type="submit" block loading={busy} data-testid="recovery-submit">
            使用恢复码登录
          </Button>
          <button
            type="button"
            className="text-button"
            data-testid="switch-to-totp"
            onClick={() => {
              setMode('totp');
              setError('');
            }}
          >
            返回验证码
          </button>
          <div className="field__hint">恢复码使用一次后立即失效，请妥善保管剩余恢复码</div>
        </form>
      )}
    </AuthLayout>
  );
}
