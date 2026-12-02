import type { ReactNode } from 'react';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
}

export function AuthLayout({ title, subtitle, children, footer, width = 460 }: AuthLayoutProps) {
  return (
    <div className="auth-page">
      <div className="auth-brand">
        <div className="auth-brand__mark">NS</div>
        <div>
          <div className="auth-brand__name">会员空间平台</div>
          <div className="auth-brand__sub">产业资源连接 · 工作台</div>
        </div>
      </div>
      <div className="auth-card" style={{ width }}>
        <h1 className="auth-card__title">{title}</h1>
        <p className="auth-card__subtitle">{subtitle}</p>
        {children}
      </div>
      <div className="auth-footer">
        {footer ?? <span>仅限授权成员使用，操作全程留痕</span>}
      </div>
    </div>
  );
}
