import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/Toast';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { LoginCredentials, AdminRole, ROLE_THEMES, LoginTheme } from '../../types/auth';
import './LoginForm.css';

interface LoginFormProps {
  role: AdminRole;
  title?: string;
  subtitle?: string;
  logoSvg?: React.ReactNode;
  onSuccess?: () => void;
}

export function LoginForm({
  role,
  title,
  subtitle,
  logoSvg,
  onSuccess,
}: LoginFormProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, isLoading: authLoading } = useAuth();
  const { showToast } = useToast();

  const theme = ROLE_THEMES[role];
  const from = (location.state as { from?: string })?.from;

  const [credentials, setCredentials] = useState<LoginCredentials>({
    emailOrPhone: '',
    password: '',
  });
  const [errors, setErrors] = useState<Partial<LoginCredentials>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    emailRef.current?.focus();
  }, []);

  const validate = (): boolean => {
    const newErrors: Partial<LoginCredentials> = {};

    if (!credentials.emailOrPhone.trim()) {
      newErrors.emailOrPhone = 'Email or phone is required';
    } else if (credentials.emailOrPhone.includes('@') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(credentials.emailOrPhone)) {
      newErrors.emailOrPhone = 'Please enter a valid email address';
    }

    if (!credentials.password) {
      newErrors.password = 'Password is required';
    } else if (credentials.password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) return;

    setIsSubmitting(true);

    try {
      await login(credentials, role);

      showToast({
        type: 'success',
        title: 'Welcome back!',
        message: `Signed in as ${ROLE_THEMES[role].primaryColor}`,
      });

      onSuccess?.();

      const redirectPath = from || `/dashboard/${role.toLowerCase().replace('admin', '-admin')}`;
      navigate(redirectPath, { replace: true });
    } catch {
      // Error handled by auth context
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (field: keyof LoginCredentials, value: string) => {
    setCredentials(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  const iconStyle: React.CSSProperties = {
    '--input-focus-color': theme.primaryColor,
    '--input-focus-shadow': `${theme.primaryColor}33`,
  };

  return (
    <div className="login-page" style={{ '--theme-color': theme.primaryColor } as React.CSSProperties}>
      <div className="login-container">
        <div className="login-card">
          <div className="card-header">
            <div className="logo" style={{ backgroundColor: theme.logoBg }}>
              {logoSvg || (
                <svg width="56" height="56" viewBox="0 0 56 56" fill="none" style={{ stroke: theme.logoStroke }}>
                  {theme.iconPaths.map((path, i) => (
                    <path key={i} d={path} strokeWidth="2.67" strokeLinecap="round" strokeLinejoin="round" />
                  ))}
                </svg>
              )}
            </div>
            <h1 className="card-title">{title || 'Farm Operations Platform'}</h1>
            <p className="card-subtitle">{subtitle || `Sign in as ${role.replace(/([A-Z])/g, ' $1').trim()}`}</p>
          </div>

          <div className="card-content">
            <form className="login-form" onSubmit={handleSubmit} noValidate>
              <Input
                ref={emailRef}
                type="text"
                label="Email or Phone"
                placeholder="Enter your email or phone"
                value={credentials.emailOrPhone}
                onChange={(e) => handleChange('emailOrPhone', e.target.value)}
                error={errors.emailOrPhone}
                size="lg"
                fullWidth
                autoComplete="email"
                autoFocus
                disabled={isSubmitting || authLoading}
                style={iconStyle}
              />

              <div className="password-field">
                <Input
                  ref={passwordRef}
                  type={showPassword ? 'text' : 'password'}
                  label="Password"
                  placeholder="Enter your password"
                  value={credentials.password}
                  onChange={(e) => handleChange('password', e.target.value)}
                  error={errors.password}
                  size="lg"
                  fullWidth
                  autoComplete="current-password"
                  disabled={isSubmitting || authLoading}
                  rightIcon={
                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        {showPassword ? (
                          <>
                            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 7.47-6.42" />
                            <path d="M1 1l22 22" />
                          </>
                        ) : (
                          <>
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8" />
                            <circle cx="12" cy="12" r="3" />
                          </>
                        )}
                      </svg>
                    </button>
                  }
                  style={iconStyle}
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                isLoading={isSubmitting || authLoading}
                className="login-button"
                style={{
                  backgroundColor: theme.primaryColor,
                  '--btn-primary-bg': theme.primaryColor,
                  '--btn-primary-hover': theme.primaryDark,
                } as React.CSSProperties}
              >
                Sign In
              </Button>
            </form>

            <div className="form-footer">
              <span className="footer-text">Go back to</span>
              <a href="/" className="footer-link" style={{ color: theme.primaryColor }}>
                Home
              </a>
            </div>
          </div>
        </div>
      </div>

      <style jsx global>{`
        .login-page {
          --theme-color: ${theme.primaryColor};
        }
      `}</style>
    </div>
  );
}