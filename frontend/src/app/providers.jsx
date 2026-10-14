import { AuthProvider } from '../features/auth/AuthContext';
import { ToastProvider } from '../components/feedback/ToastProvider';

export default function AppProviders({ children }) {
  return (
    <ToastProvider>
      <AuthProvider>{children}</AuthProvider>
    </ToastProvider>
  );
}
