import { AuthProvider } from '../features/auth/AuthContext';
import { ToastProvider } from '../components/feedback/ToastProvider';
import ToastHost from '../components/feedback/Toast';

export default function AppProviders({ children }) {
  return (
    <ToastProvider>
      <ToastHost />
      <AuthProvider>{children}</AuthProvider>
    </ToastProvider>
  );
}
