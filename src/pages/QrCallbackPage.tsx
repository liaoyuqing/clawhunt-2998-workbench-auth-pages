import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Input } from 'tdesign-react';
import { ApiError } from '../api/client';
import { iamApi } from '../api/iam';
import type { QrCallbackPayload } from '../api/types';
import { AuthLayout } from '../components/AuthLayout';
import { sessionStore } from '../auth/session';
import { tokenStore } from '../auth/tokenStore';

type Phase = 'loading' | 'bind_required' | 'signed_in' | 'error';

export function QrCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const code = searchParams.get('code') ?? '';
  const state = searchParams.get('state') ?? '';
  const [phase, setPhase] = useState<Phase>('loading');
  const [payload, setPayload] = useState<QrCallbackPayload | null>(null);
  const [error, setError] = useState('');
  const [orgCode, setOrgCode] = useState('');
  const [loginName, setLoginName] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (code.length === 0) {
      setPhase('error');
      setError('缺少扫码授权码，请返回登录页重新发起扫码');
      return undefined;
    }
    iamApi
      .completeQrCallback(code, state)
      .then((value) => {
        if (cancelled) return;
        setPayload(value);
        setPhase(value.status === 'bind_required' ? 'bind_required' : 'signed_in');
      })
      .catch(() => {
        if (cancelled) return;
        setPhase('error');
        setError('扫码授权已过期，请返回登录页重新发起');
      });
    return () => {
      cancelled = true;
    };
  }, [code, state]);

  const acceptSession = useCallback(
    (token: string | undefined, expiresIn: number | undefined, user: Parameters<typeof sessionStore.setUser>[0]) => {
      if (token && typeof expiresIn === 'number') tokenStore.set(token, expiresIn);
      sessionStore.setUser(user);
      navigate('/workbench');
    },
    [navigate],
  );

  async function bind(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy || payload === null) return;
    setBusy(true);
    setError('');
    try {
      const result = await iamApi.bindQrIdentity({
        ticket: payload.ticket,
        org_code: orgCode.trim(),
        login_name: loginName.trim(),
        password,
      });
      acceptSession(result.access_token, result.expires_in, result.user);
    } catch (caught) {
      setError(caught instanceof ApiError ? '账号或密码错误' : '绑定失败，请稍后重试');
    } finally {
      setBusy(false);
    }
  }

  if (phase === 'loading') {
    return (
      <AuthLayout title="扫码登录" subtitle="正在校验扫码授权" footer={<Link to="/login">返回登录</Link>}>
        <div className="auth-note" data-testid="qr-loading">正在校验扫码授权，请稍候</div>
      </AuthLayout>
    );
  }

  if (phase === 'error') {
    return (
      <AuthLayout title="扫码登录未完成" subtitle="授权状态无效或已过期" footer={<Link to="/login">返回登录</Link>}>
        <div className="auth-alert" role="alert" data-testid="qr-error">
          {error}
        </div>
        <Button tag="button" theme="primary" size="large" block onClick={() => navigate('/login')}>
          返回登录
        </Button>
      </AuthLayout>
    );
  }

  if (phase === 'signed_in') {
    return (
      <AuthLayout title="已扫码登录" subtitle="正在进入工作台" footer={<span>可关闭此页面</span>}>
        <div className="auth-note auth-note--ok" data-testid="qr-signed-in">
          扫码身份已确认
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="需要绑定工作台账号"
      subtitle={`当前${payload?.provider === 'feishu' ? '飞书' : '企业微信'}身份尚未绑定，请使用集团账号完成绑定`}
      width={500}
      footer={<Link to="/login">返回登录</Link>}
    >
      <div className="auth-note auth-note--warn" data-testid="bind-required-note">
        扫码身份：{payload?.display_name ?? ''} · 未关联工作台账号。绑定后将自动登录，之后可直接扫码进入。
      </div>
      <form className="auth-form" onSubmit={bind} noValidate>
        <label className="field">
          <span className="field__label">集团代码</span>
          <Input size="large" value={orgCode} data-testid="bind-org-code" onChange={(value) => setOrgCode(String(value))} />
        </label>
        <label className="field">
          <span className="field__label">登录名</span>
          <Input size="large" value={loginName} data-testid="bind-login-name" onChange={(value) => setLoginName(String(value))} />
        </label>
        <label className="field">
          <span className="field__label">密码</span>
          <Input
            size="large"
            type="password"
            value={password}
            data-testid="bind-password"
            onChange={(value) => setPassword(String(value))}
          />
        </label>
        {error.length > 0 && (
          <div className="auth-alert" role="alert" data-testid="bind-error">
            {error}
          </div>
        )}
        <Button tag="button" theme="primary" size="large" type="submit" block loading={busy} data-testid="bind-submit">
          绑定并登录
        </Button>
      </form>
    </AuthLayout>
  );
}
