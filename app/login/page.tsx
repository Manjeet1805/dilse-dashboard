'use client';
import { useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/browser';

export default function Login() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    const { error } = await supabaseBrowser().auth.signInWithPassword({
      email: String(f.get('email') || '').trim(),
      password: String(f.get('password') || ''),
    });
    if (error) {
      setError(error.message === 'Invalid login credentials' ? 'Email or password is wrong.' : error.message);
      setBusy(false);
      return;
    }
    window.location.href = '/';
  }

  return (
    <main className="login">
      <form onSubmit={onSubmit}>
        <div>
          <img src="/icon.svg" alt="" width={36} height={36} />
          <h1>Dil Se dashboard</h1>
          <p>Sign in with the email and password you were sent.</p>
        </div>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        <div className="err" role="alert">{error}</div>
        <button className="btn primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  );
}
