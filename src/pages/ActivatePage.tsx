import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Input } from 'tdesign-react';
import { ApiError } from '../api/client';
import { iamApi } from '../api/iam';
import type { ActivationPayload } from '../api/types';
import { AuthLayout } from '../components/AuthLayout';
import { PasswordRules } from '../components/PasswordRules';
import { evaluatePassword, failedRules, ruleLabel } from '../auth/passwordPolicy';

type Phase = 'loading' | 'valid' | 'invalid' | 'done';

export function ActivatePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') ?? '';
  const [phase, setPhase] = useState<Phase>('loading');
  const [info, setInfo] = useState<ActivationPayload | null>(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (token.length === 0) {
      setPhase('invalid');
      setError('激活链接缺少令牌，请联系管理员重新发送邀请');
      return undefined;
    }
    iamApi
      .inspectActivation(token)
      .then((value) => {
        if (cancelled) return;
        setInfo(value);
        setPhase('valid');
      })
      .catch((caught) => {
        if (cancelled) return;
        setPhase('invalid');
        setError(
          caught instanceof ApiError && caught.status === 410
            ? '激活链接已失效或已被使用，请联系管理员重新发送'
            : '无法校验激活链接，请稍后重试',
        );
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const identity = useMemo(
    () => ({ loginName: info?.login_name ?? '', orgCode: info?.org_code ?? '' }),
    [info],
  );
  const results = useMemo(() => evaluatePassword(password, identity, []), [identity, password]);

  async function submit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setTouched(true);
    setError('');
    if (!results.every((item) => item.passed)) {
      setError(`密码规则未满足：${failedRules(results).map(ruleLabel).join('；')}`);
      return;
    }
    if (password !== confirmPassword) {
      setError('两次输入的密码不一致');
      return;
    }
    setBusy(true);
    try {
      await iamApi.activateAccount(token, password);
      setPhase('done');
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 422) {
        setError('服务端校验未通过，请调整密码');
        return;
      }
      setError('激活失败，链接可能已过期');
    } finally {
      setBusy(false);
    }
  }

  if (phase === 'loading') {
    return (
      <AuthLayout title="激活账号" subtitle="正在校验激活链接" footer={<Link to="/login">返回登录</Link>}>
        <div className="auth-note" data-testid="activate-loading">正在校验激活链接</div>
      </AuthLayout>
    );
  }

  if (phase === 'invalid') {
    return (
      <AuthLayout title="激活链接不可用" subtitle="链接可能已过期或已被使用" footer={<Link to="/login">返回登录</Link>}>
        <div className="auth-alert" role="alert" data-testid="activate-error">
          {error}
        </div>
      </AuthLayout>
    );
  }

  if (phase === 'done') {
    return (
      <AuthLayout title="账号已激活" subtitle="请使用刚设置的密码登录工作台" footer={<span>激活后首次进入需绑定二次验证</span>}>
        <div className="auth-note auth-note--ok" data-testid="activate-done">账号激活成功</div>
        <Button tag="button" theme="primary" size="large" block onClick={() => navigate('/login')} data-testid="activate-to-login">
          前往登录
        </Button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="激活账号并设置密码"
      subtitle={`账号 ${info?.login_name ?? ''} · 集团代码 ${info?.org_code ?? ''}`}
      width={540}
      footer={<Link to="/login">返回登录</Link>}
    >
      <form className="auth-form" onSubmit={submit} noValidate>
        <label className="field">
          <span className="field__label">设置密码</span>
          <Input
            size="large"
            type="password"
            value={password}
            data-testid="activate-password"
            onChange={(value) => setPassword(String(value))}
          />
        </label>
        <PasswordRules results={results} visible={touched || password.length > 0} />
        <label className="field">
          <span className="field__label">确认密码</span>
          <Input
            size="large"
            type="password"
            value={confirmPassword}
            data-testid="activate-confirm"
            onChange={(value) => setConfirmPassword(String(value))}
          />
        </label>
        {error.length > 0 && (
          <div className="auth-alert" role="alert" data-testid="activate-form-error">
            {error}
          </div>
        )}
        <Button tag="button" theme="primary" size="large" type="submit" block loading={busy} data-testid="activate-submit">
          激活并进入工作台
        </Button>
      </form>
    </AuthLayout>
  );
}
