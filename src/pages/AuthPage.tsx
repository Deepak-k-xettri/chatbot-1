import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { NovaMark } from '../components/NovaMark';

interface AuthPageProps {
  isSupabaseConfigured: boolean;
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignUp: (
    email: string,
    password: string,
    fullName?: string
  ) => Promise<{ needsEmailConfirmation: boolean }>;
  onContinueAsGuest: () => void;
}

type AuthTab = 'login' | 'signup';

export const AuthPage: React.FC<AuthPageProps> = ({
  isSupabaseConfigured,
  onSignIn,
  onSignUp,
  onContinueAsGuest,
}) => {
  const [tab, setTab] = useState<AuthTab>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (tab === 'login') {
        await onSignIn(trimmedEmail, password);
        onContinueAsGuest();
      } else {
        const result = await onSignUp(trimmedEmail, password, fullName);
        if (result.needsEmailConfirmation) {
          setNotice('Account created. Check your inbox to confirm your email before signing in.');
          setTab('login');
        } else {
          onContinueAsGuest();
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-shell">
      <div className="auth-card">
        <div className="auth-header">
          <button
            type="button"
            className="auth-back-link"
            onClick={onContinueAsGuest}
          >
            <ArrowLeft size={15} />
            <span>Back to chat</span>
          </button>

          <div className="auth-brand">
            <div className="welcome-mark-frame" aria-hidden="true">
              <NovaMark size={22} />
            </div>
            <h1 className="auth-title">
              {tab === 'login' ? 'Sign in to NOVA AI' : 'Create your account'}
            </h1>
            <p className="auth-subtitle">
              Sync conversations securely across sessions with Supabase.
            </p>
          </div>
        </div>

        <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'login'}
            className={`auth-tab ${tab === 'login' ? 'is-active' : ''}`}
            onClick={() => {
              setTab('login');
              setError(null);
              setNotice(null);
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'signup'}
            className={`auth-tab ${tab === 'signup' ? 'is-active' : ''}`}
            onClick={() => {
              setTab('signup');
              setError(null);
              setNotice(null);
            }}
          >
            Create account
          </button>
        </div>

        {!isSupabaseConfigured && (
          <div className="auth-alert auth-alert-info" role="status">
            <AlertCircle size={16} aria-hidden="true" />
            <span>
              Supabase environment variables are not configured yet. You can continue using Guest mode with local browser history.
            </span>
          </div>
        )}

        {error && (
          <div className="auth-alert auth-alert-error" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="auth-alert auth-alert-success" role="status">
            <CheckCircle2 size={16} aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}

        <form className="auth-form" onSubmit={(e) => void handleSubmit(e)} noValidate>
          {tab === 'signup' && (
            <div className="form-field">
              <label htmlFor="auth-fullname" className="form-label">
                Full name
              </label>
              <input
                id="auth-fullname"
                type="text"
                className="form-input"
                placeholder="Alex Rivera"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                autoComplete="name"
              />
            </div>
          )}

          <div className="form-field">
            <label htmlFor="auth-email" className="form-label">
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              className="form-input"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="auth-password" className="form-label">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              className="form-input"
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
              required
            />
          </div>

          <button
            type="submit"
            className="auth-submit-btn"
            disabled={submitting}
          >
            {submitting
              ? tab === 'login'
                ? 'Signing in...'
                : 'Creating account...'
              : tab === 'login'
                ? 'Sign in'
                : 'Create account'}
          </button>
        </form>

        <div className="auth-footer">
          <button
            type="button"
            className="auth-guest-btn"
            onClick={onContinueAsGuest}
          >
            Continue as Guest
          </button>
        </div>
      </div>
    </main>
  );
};
