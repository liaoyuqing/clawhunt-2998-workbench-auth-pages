import { Navigate, Route, Routes } from 'react-router-dom';
import { ActivatePage } from './pages/ActivatePage';
import { ChangePasswordPage } from './pages/ChangePasswordPage';
import { LoginPage } from './pages/LoginPage';
import { QrCallbackPage } from './pages/QrCallbackPage';
import { TotpPage } from './pages/TotpPage';
import { TotpSetupPage } from './pages/TotpSetupPage';
import { WorkbenchPage } from './pages/WorkbenchPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/login/totp" element={<TotpPage />} />
      <Route path="/login/totp-setup" element={<TotpSetupPage />} />
      <Route path="/login/change-password" element={<ChangePasswordPage />} />
      <Route path="/login/qr-callback" element={<QrCallbackPage />} />
      <Route path="/activate" element={<ActivatePage />} />
      <Route path="/workbench" element={<WorkbenchPage />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
