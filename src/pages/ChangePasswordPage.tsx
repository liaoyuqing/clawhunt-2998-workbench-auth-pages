import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Input } from 'tdesign-react';
import { ApiError } from '../api/client';
import { iamApi } from '../api/iam';
import type { PasswordRuleCode } from '../api/types';
import { AuthLayout } from '../components/AuthLayout';
import { PasswordRules } from '../components/PasswordRules';
import { evaluatePassword, failedRules, ruleLabel } from '../auth/passwordPolicy';
import { sessionStore, useSession } from '../auth/session';

export function ChangePasswordPage() {
  const navigate = useNavigate();
  const session = useSession();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [serverFailed, setServerFailed] = useState<PasswordRuleCode[]>([]);
  const [done, setDone] = useState(false);

  const identity = useMemo(
    () => ({
      loginName: session?.loginName ?? '',
      orgCode: session?.orgCode ?? '',
    }),
    [session],
  );

  const results = useMemo(
    () => evaluatePassword(newPassword, identity, ["Initial#2026"]),
    [identity, newPassword],
  );

  const rulesPassed = results.every((item) => item.passed);
  const confirmMatches = confirmPassword.length > 0 && confirmPassword === newPassword;

  async function submit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setTouched(true);
    setError('');
    setServerFailed([]);
    if (currentPassword.length === 0) {
      setError('请输入当前密码');
      return;
    }
    if (!rulesPassed) {
      setError(`密码规则未满足：${failedRules(results).map(ruleLabel).join('；')}`);
      return;
    }
    if (!confirmMatches) {
      setError('两次输入的新密码不一致');
      return;
    }
    setBusy(true);
    try {
      await iamApi.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      sessionStore.patch({ mustChangePassword: false });
      setDone(true);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 422) {
        const codes = Array.isArray(caught.payload.failed_rules)
          ? (caught.payload.failed_rules as PasswordRuleCode[])
          : [];
        setServerFailed(codes);
        setError(
          codes.length > 0
            ? `服务端校验未通过：${codes.map(ruleLabel).join('；')}`
            : '服务端校验未通过，请调整密码',
        );
        return;
      }
      if (caught instanceof ApiError && caught.status === 400) {
        setError('当前密码不正确');
        return;
      }
      setError('修改失败，请稍后重试');
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <AuthLayout title="密码已更新" subtitle="请使用新密码重新登录工作台" footer={<span>修改已记录在安全审计日志</span>}>
        <div className="auth-note auth-note--ok" data-testid="change-done">
          新密码已生效，旧密码立即失效
        </div>
        <Button tag="button" theme="primary" size="large" block onClick={() => navigate('/login')} data-testid="back-to-login">
          返回登录
        </Button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="设置新密码"
      subtitle="首次登录或被管理员重置后必须修改密码"
      width={540}
      footer={<Link to="/workbench">稍后再说</Link>}
    >
      <form className="auth-form" onSubmit={submit} noValidate>
        <label className="field">
          <span className="field__label">当前密码</span>
          <Input
            size="large"
            type="password"
            value={currentPassword}
            data-testid="current-password"
            onChange={(value) => setCurrentPassword(String(value))}
          />
        </label>
        <label className="field">
          <span className="field__label">新密码</span>
          <Input
            size="large"
            type="password"
            value={newPassword}
            data-testid="new-password"
            onChange={(value) => setNewPassword(String(value))}
          />
        </label>
        <PasswordRules results={results} visible={touched || newPassword.length > 0} />
        <label className="field">
          <span className="field__label">确认新密码</span>
          <Input
            size="large"
            type="password"
            value={confirmPassword}
            data-testid="confirm-password"
            onChange={(value) => setConfirmPassword(String(value))}
          />
        </label>
        {touched && confirmPassword.length > 0 && !confirmMatches && (
          <div className="field__hint field__hint--warn" data-testid="confirm-mismatch">
            两次输入的新密码不一致
          </div>
        )}
        {serverFailed.length > 0 && (
          <div className="field__hint field__hint--warn" data-testid="server-failed">
            服务端拒绝的规则：{serverFailed.join('、')}
          </div>
        )}
        {error.length > 0 && (
          <div className="auth-alert" role="alert" data-testid="change-error">
            {error}
          </div>
        )}
        <Button tag="button" theme="primary" size="large" type="submit" block loading={busy} data-testid="change-submit">
          确认修改
        </Button>
      </form>
    </AuthLayout>
  );
}
