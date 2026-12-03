'use client';
import { useEffect, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { FieldError, FormAlert, ReqMark, formFieldClass } from './form-feedback';
import {
  isEmptyFieldValue,
  mapErrorMessageToFields,
  requiredFieldMessage,
  type FieldErrorMap,
} from '@/lib/form-field-errors';
import { classifyLoginError } from '@/lib/auth-login-errors';

function PasswordInput({
  id,
  name,
  minLength,
  maxLength = 500,
  autoComplete,
  onChange,
}: {
  id: string;
  name: string;
  minLength?: number;
  maxLength?: number;
  autoComplete?: string;
  onChange?: () => void;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="password-input-wrap">
      <input
        id={id}
        name={name}
        type={visible ? 'text' : 'password'}
        minLength={minLength}
        maxLength={maxLength}
        autoComplete={autoComplete}
        onChange={onChange}
      />
      <button
        type="button"
        className="password-visibility-toggle"
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        onClick={() => setVisible((v) => !v)}
      >
        {visible ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
      </button>
    </div>
  );
}

export default function AuthScreen({
  onLogin,
}: {
  onLogin: () => Promise<void>;
  /** Kept for callers; login UI no longer shows a synthetic banner. */
  synthetic?: boolean;
}) {
  const [mode, setMode] = useState<'login' | 'request' | 'reset' | 'code'>('login'),
    [token, setToken] = useState(''),
    [codes, setCodes] = useState<string[]>([]),
    [error, setError] = useState(''),
    [fieldErrors, setFieldErrors] = useState<FieldErrorMap>({}),
    [attempted, setAttempted] = useState(false),
    [message, setMessage] = useState(''),
    [qaResetUrl, setQaResetUrl] = useState(''),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    const read = () => {
      const fromHash = new URLSearchParams(window.location.hash.slice(1)).get('reset');
      const fromQuery = new URLSearchParams(window.location.search).get('recovery');
      const value = fromHash || fromQuery;
      if (value) {
        setToken(value);
        setMode('reset');
        setQaResetUrl('');
        setMessage('');
        window.history.replaceState(null, '', window.location.pathname);
      }
    };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  const clearField = (key: string) =>
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  const resetFeedback = () => {
    setError('');
    setFieldErrors({});
    setAttempted(false);
    setMessage('');
    setQaResetUrl('');
  };
  const openQaReset = () => {
    if (!qaResetUrl) return;
    try {
      const u = new URL(qaResetUrl, window.location.origin);
      const value =
        new URLSearchParams(u.hash.slice(1)).get('reset') || u.searchParams.get('recovery');
      if (value) {
        setToken(value);
        setMode('reset');
        setQaResetUrl('');
        setMessage('');
        setError('');
        setFieldErrors({});
        return;
      }
    } catch {
      /* fall through */
    }
    window.location.assign(qaResetUrl);
  };
  if (codes.length)
    return (
      <div className="login">
        <div className="login-card">
          <RecoveryCodes codes={codes} />
          <button
            className="btn primary"
            onClick={() => {
              setCodes([]);
              setMode('login');
            }}
          >
            I saved my codes. Continue to sign in
          </button>
        </div>
      </div>
    );
  return (
    <div className="login">
      <div className="login-card">
        <div className="eyebrow">PADOVA TRAVEL · INDIVIDUAL ACCESS</div>
        <h1>
          {mode === 'login'
            ? 'Welcome back.'
            : mode === 'request'
              ? 'Forgot your password?'
              : mode === 'code'
                ? 'Use a recovery code.'
                : 'Set your new password.'}
        </h1>
        <p className="subtitle">
          {mode === 'login'
            ? 'Sign in with your staff email and password.'
            : mode === 'request'
              ? 'Enter your staff email. We will send a single-use reset link if the account exists.'
              : mode === 'code'
                ? 'Enter your email, one unused personal recovery code, and a new password.'
                : 'Choose a new password. Previous sessions will be signed out.'}
        </p>
        <form
          key={mode}
          noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setAttempted(true);
            setError('');
            setMessage('');
            const f = new FormData(e.currentTarget);
            const email = String(f.get('email') ?? '');
            const password = String(f.get('password') ?? '');
            const confirm = String(f.get('confirm') ?? '');
            const code = String(f.get('code') ?? '');
            const next: FieldErrorMap = {};
            if (mode !== 'reset' && isEmptyFieldValue(email))
              next.email = requiredFieldMessage('Staff email');
            if (mode === 'code' && isEmptyFieldValue(code))
              next.code = requiredFieldMessage('Personal recovery code');
            if (mode !== 'request' && isEmptyFieldValue(password))
              next.password = requiredFieldMessage(
                mode === 'reset' || mode === 'code' ? 'New password' : 'Password',
              );
            else if (
              (mode === 'reset' || mode === 'code') &&
              password &&
              password.length < 14
            )
              next.password = 'Use at least 14 characters';
            if ((mode === 'reset' || mode === 'code') && isEmptyFieldValue(confirm))
              next.confirm = requiredFieldMessage('Confirm new password');
            else if ((mode === 'reset' || mode === 'code') && password !== confirm)
              next.confirm = 'Passwords do not match';
            if (Object.keys(next).length) {
              setFieldErrors(next);
              setBusy(false);
              return;
            }
            setFieldErrors({});
            try {
              const endpoint = mode === 'login' ? '/api/auth' : '/api/auth/recovery';
              const data =
                mode === 'login'
                  ? { email, password }
                  : mode === 'request'
                    ? { action: 'request', email }
                    : mode === 'code'
                      ? {
                          action: 'backup_code',
                          email,
                          code,
                          password,
                        }
                      : { action: 'reset', token, password };
              const r = await fetch(endpoint, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(data),
                  // Avoid an endless “Please wait…” if Auth/DB hangs on hosted QA.
                  signal: AbortSignal.timeout(25000),
                });
              const result = await r.json().catch(() => ({}));
              if (!r.ok) {
                const serverMsg =
                  typeof result.error === 'string' && result.error
                    ? result.error
                    : r.status === 429
                      ? 'Too many attempts; try again in 15 minutes'
                      : 'Unable to continue';
                const classified = classifyLoginError({
                  status: r.status,
                  message: serverMsg,
                });
                const fail = new Error(classified.message) as Error & {
                  loginKind?: string;
                  loginStatus?: number;
                };
                fail.loginKind = classified.kind;
                fail.loginStatus = r.status;
                throw fail;
              }
              if (mode === 'login') {
                // Clear the button before workspace /api/state so a slow snapshot
                // cannot leave Sign in stuck on “Please wait…”.
                setBusy(false);
                await onLogin();
                return;
              } else if (mode === 'request') {
                const qaUrl =
                  typeof result.qa_reset_url === 'string' ? result.qa_reset_url.trim() : '';
                setQaResetUrl(qaUrl);
                setMessage(
                  typeof result.message === 'string' && result.message
                    ? result.message
                    : 'If an account exists for that email, we sent a password reset link.',
                );
              }
              else {
                setToken('');
                setCodes(result.recovery_codes ?? []);
                setMode('login');
                setMessage(
                  'Password saved. All previous sessions have been signed out. Sign in with your new password.',
                );
              }
            } catch (err) {
              const timedOut =
                err instanceof Error &&
                (err.name === 'TimeoutError' || /timed out|aborted/i.test(err.message));
              const status =
                err && typeof err === 'object' && 'loginStatus' in err
                  ? Number((err as { loginStatus?: number }).loginStatus)
                  : null;
              if (mode === 'login' || timedOut) {
                const classified = classifyLoginError({
                  status,
                  message: err instanceof Error ? err.message : '',
                  timedOut,
                });
                setFieldErrors(
                  classified.passwordField ? { password: classified.passwordField } : {},
                );
                setError(classified.banner);
              } else {
                const msg = timedOut
                  ? 'Sign-in is taking too long. Check your connection and try again.'
                  : (err as Error).message || 'Unable to continue';
                // Used/expired reset tokens must not leave staff stuck on Save forever.
                if (
                  mode === 'reset' &&
                  /invalid or expired recovery|fresh link|provider reset failed/i.test(msg)
                ) {
                  setToken('');
                  setQaResetUrl('');
                  setFieldErrors({});
                  setError(
                    'This reset link is no longer valid (used or replaced). Request a new one.',
                  );
                  setMode('request');
                  setMessage('');
                } else {
                  const mapped = mapErrorMessageToFields(msg, [
                    'email',
                    'password',
                    'confirm',
                    'code',
                  ]);
                  if (/email|user|account/i.test(msg) && !Object.keys(mapped.fieldErrors).length)
                    mapped.fieldErrors.email = msg;
                  setFieldErrors(mapped.fieldErrors);
                  setError(
                    mapped.leftover || (Object.keys(mapped.fieldErrors).length ? '' : msg),
                  );
                }
              }
            } finally {
              setBusy(false);
            }
          }}
        >
          {mode !== 'reset' && (
            <div className={formFieldClass('form-field', attempted && !!fieldErrors.email)}>
              <label htmlFor="email">
                Staff email
                <ReqMark />
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                onChange={() => clearField('email')}
              />
              {attempted ? <FieldError>{fieldErrors.email}</FieldError> : null}
            </div>
          )}
          {mode === 'code' && (
            <div className={formFieldClass('form-field', attempted && !!fieldErrors.code)}>
              <label htmlFor="recovery-code">
                Personal single-use recovery code
                <ReqMark />
              </label>
              <PasswordInput
                id="recovery-code"
                name="code"
                maxLength={80}
                autoComplete="off"
                onChange={() => clearField('code')}
              />
              {attempted ? <FieldError>{fieldErrors.code}</FieldError> : null}
            </div>
          )}
          {mode !== 'request' && (
            <div className={formFieldClass('form-field', attempted && !!fieldErrors.password)}>
              <label htmlFor="password">
                {mode === 'reset' || mode === 'code' ? 'New password' : 'Password'}
                <ReqMark />
              </label>
              <PasswordInput
                id="password"
                name="password"
                minLength={mode === 'reset' || mode === 'code' ? 14 : undefined}
                autoComplete={
                  mode === 'reset' || mode === 'code' ? 'new-password' : 'current-password'
                }
                onChange={() => clearField('password')}
              />
              {(mode === 'reset' || mode === 'code') && !fieldErrors.password && (
                <small>Use at least 14 characters.</small>
              )}
              {attempted ? <FieldError>{fieldErrors.password}</FieldError> : null}
            </div>
          )}
          {(mode === 'reset' || mode === 'code') && (
            <div className={formFieldClass('form-field', attempted && !!fieldErrors.confirm)}>
              <label htmlFor="confirm">
                Confirm new password
                <ReqMark />
              </label>
              <PasswordInput
                id="confirm"
                name="confirm"
                minLength={14}
                autoComplete="new-password"
                onChange={() => clearField('confirm')}
              />
              {attempted ? <FieldError>{fieldErrors.confirm}</FieldError> : null}
            </div>
          )}
          <FormAlert onDismiss={() => setError('')}>{error}</FormAlert>
          {(message || qaResetUrl) && (
            <div className="note login-reset-note" role="status">
              {message ? <p className="login-reset-note__text">{message}</p> : null}
              {qaResetUrl ? (
                <button type="button" className="btn primary" onClick={openQaReset}>
                  Open reset link
                </button>
              ) : null}
            </div>
          )}
          <button className="btn primary" disabled={busy}>
            {busy
              ? mode === 'login'
                ? 'Signing in…'
                : mode === 'request'
                  ? 'Sending…'
                  : 'Saving…'
              : mode === 'login'
                ? 'Sign in'
                : mode === 'request'
                  ? 'Send reset link'
                  : 'Save new password'}
          </button>
        </form>
        <button
          className="btn ghost"
          style={{ marginTop: 18 }}
          onClick={() => {
            setMode(mode === 'login' ? 'request' : 'login');
            resetFeedback();
          }}
        >
          {mode === 'login' ? 'Forgot your password?' : 'Back to sign in'}
        </button>
        {(mode === 'request' || mode === 'login') && (
          <button
            className="btn ghost"
            style={{ marginTop: 10 }}
            onClick={() => {
              setMode('code');
              resetFeedback();
            }}
          >
            I have a personal recovery code
          </button>
        )}
      </div>
    </div>
  );
}

export function RecoveryCodes({ codes }: { codes: string[] }) {
  return (
    <div className="note">
      <h2>Save your personal recovery codes</h2>
      <p className="subtitle">
        Store these in your password manager or a protected offline location. Each code works once
        for your individual account. These replace your previous codes and are shown only now.
      </p>
      <textarea
        aria-label="Your private personal recovery codes"
        readOnly
        rows={8}
        value={codes.join('\n')}
        style={{ width: '100%', fontFamily: 'monospace', padding: 12, margin: '15px 0' }}
      />
      <button
        className="btn small"
        type="button"
        onClick={() => navigator.clipboard.writeText(codes.join('\n'))}
      >
        Copy my private recovery codes
      </button>
    </div>
  );
}
