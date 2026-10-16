import { AuthProvider } from '../features/auth/AuthContext';
import { ToastProvider } from '../components/feedback/ToastProvider';
import ToastHost from '../components/feedback/Toast';
import DialogHost from '../components/feedback/Dialog';

export default function AppProviders({ children }) {
  return (
    <ToastProvider>
      <ToastHost />
      {/* Required for dialog.error/success/confirm used by login pages and admin screens */}
      <DialogHost />
      <AuthProvider>{children}</AuthProvider>
    </ToastProvider>
  );
}
