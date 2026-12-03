'use client';
import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { LockKeyhole, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
function LoginForm() {
  const query = useSearchParams();
  const router = useRouter();
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [forgot, setForgot] = useState(false),
    [visible, setVisible] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState('');
  const reset = query.get('reset') === '1';
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          reset
            ? { action: 'password', password }
            : forgot
              ? { action: 'reset', email }
              : { email, password },
        ),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (forgot) {
        setMessage('If eligible, you will receive a password reset email.');
      } else if (reset) {
        setMessage('Password updated.');
        router.push('/dashboard');
        router.refresh();
      } else {
        router.push('/dashboard');
        router.refresh();
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="login-page">
      <div className="login-story">
        <img src="/brand/logo.png" alt="Affan Boutique" />
        <div>
          <p className="eyebrow">THE ART OF THOUGHTFUL COMMERCE</p>
          <h1>
            Behind every
            <br />
            beautiful collection,
            <br />
            <em>a considered detail.</em>
          </h1>
          <p>Your boutique. Your vision. One workspace.</p>
        </div>
        <small>A GROUP OF JUNAID FABRICS</small>
        <div className="login-arch" />
      </div>
      <main className="login-main">
        <div className="login-form">
          <span className="login-lock">
            <LockKeyhole size={24} />
          </span>
          <p className="eyebrow">AFFAN BOUTIQUE ADMINISTRATION</p>
          <h2>{reset ? 'Set a new password' : forgot ? 'A fresh start' : 'Welcome back'}</h2>
          <p>
            {reset
              ? 'Choose a strong password for your account.'
              : forgot
                ? 'Enter your email to request a secure reset link.'
                : 'Sign in to your boutique workspace.'}
          </p>
          <form onSubmit={submit}>
            {!reset && (
              <label>
                Email address
                <input
                  required
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@affanboutique.com"
                />
              </label>
            )}
            {!forgot && (
              <label>
                Password
                <div className="password-input">
                  <input
                    required
                    type={visible ? 'text' : 'password'}
                    minLength={reset ? 12 : 1}
                    autoComplete={reset ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setVisible(!visible)}
                    aria-label={visible ? 'Hide password' : 'Show password'}
                  >
                    {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </label>
            )}
            {!reset && (
              <button
                className="text-link forgot"
                type="button"
                onClick={() => {
                  setForgot(!forgot);
                  setMessage('');
                }}
              >
                {forgot ? 'Back to sign in' : 'Forgot password?'}
              </button>
            )}
            {message && (
              <p className="form-message" role="status">
                {message}
              </p>
            )}
            <Button type="submit" disabled={busy}>
              {busy
                ? 'Please wait…'
                : reset
                  ? 'Update password'
                  : forgot
                    ? 'Send reset link'
                    : 'Sign in to workspace'}
            </Button>
          </form>
          <p className="login-security">
            <LockKeyhole size={13} /> Authorized administrators only
          </p>
          <Link className="text-link" href="/setup">
            <ArrowLeft size={14} /> Connection & setup
          </Link>
        </div>
        <footer>Affan Boutique · Administration</footer>
      </main>
    </div>
  );
}
export default function Login() {
  return (
    <Suspense fallback={<div className="skeleton" />}>
      <LoginForm />
    </Suspense>
  );
}
