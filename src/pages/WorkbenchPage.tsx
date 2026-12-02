import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from 'tdesign-react';
import { iamApi } from '../api/iam';
import { AuthLayout } from '../components/AuthLayout';
import { sessionStore, useSession } from '../auth/session';
import { tokenStore } from '../auth/tokenStore';

export function WorkbenchPage() {
  const session = useSession();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const tokenLoaded = tokenStore.get() !== null;

  async function signOut(): Promise<void> {
    setBusy(true);
    try {
      await iamApi.logout();
    } catch {
      // Signing out locally must succeed even when the network call fails.
    } finally {
      tokenStore.clear();
      sessionStore.clear();
      setBusy(false);
      navigate('/login');
    }
  }

  if (session === null) {
    return (
      <AuthLayout title="会话已失效" subtitle="访问令牌只保存在内存中，刷新页面后需要重新登录" footer={<span>安全策略</span>}>
        <div className="auth-note auth-note--warn" data-testid="session-empty">
          未检测到有效会话，请重新登录
        </div>
        <Link to="/login">
          <Button tag="button" theme="primary" size="large" block data-testid="to-login">
            前往登录
          </Button>
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="工作台"
      subtitle={`${session.displayName} · ${session.orgCode}`}
      width={520}
      footer={<span>访问令牌仅驻留内存，刷新即失效并由 HttpOnly Cookie 续期</span>}
    >
      <div className="auth-note auth-note--ok" data-testid="workbench-session">
        已登录：{session.displayName}（{session.loginName}）
      </div>
      <div className="kv">
        <span>访问令牌</span>
        <strong data-testid="token-state">{tokenLoaded ? '内存中存在（未落盘）' : '不存在'}</strong>
      </div>
      <div className="kv">
        <span>二次验证</span>
        <strong>{session.totpEnabled ? '已绑定' : '未绑定'}</strong>
      </div>
      <div className="kv">
        <span>改密状态</span>
        <strong>{session.mustChangePassword ? '需要修改' : '已符合策略'}</strong>
      </div>
      <Button tag="button" theme="danger" variant="outline" size="large" block loading={busy} data-testid="sign-out" onClick={() => void signOut()}>
        退出登录
      </Button>
    </AuthLayout>
  );
}
