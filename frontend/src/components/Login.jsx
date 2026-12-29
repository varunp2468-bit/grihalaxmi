import { useState } from 'react';
import { Sprout } from 'lucide-react';
import { api } from '../api.js';

export default function Login({ isSetup, onDone }) {
  const [form, setForm] = useState({ name: '', username: '', password: '', sample: true });
  const [error, setError] = useState('');
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function submit(event) {
    event.preventDefault();
    setError('');
    try {
      const payload = { username: form.username, password: form.password };
      if (isSetup) Object.assign(payload, { name: form.name, sample: form.sample ? '1' : '' });
      await api(isSetup ? 'setup' : 'login', payload);
      setForm({ name: '', username: '', password: '', sample: true });
      await onDone();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="login-screen" id="loginScreen">
      <form className="panel login-card" id="loginForm" onSubmit={submit}>
        <div className="brand">
          <div className="brand-mark"><Sprout /></div>
          <div><strong>GRIHALAXMI</strong><span>AGRO CENTER</span></div>
        </div>
        {isSetup && <p className="setup-only">First time here: create your Owner account. Choose any password and remember it.</p>}
        {isSetup && (
          <div className="field setup-only">
            <label htmlFor="f-fullName">Your name</label>
            <input id="f-fullName" name="name" autoComplete="name" required value={form.name} onChange={set('name')} />
          </div>
        )}
        <div className="field">
          <label htmlFor="username">Username</label>
          <input id="username" name="username" autoComplete="username" required value={form.username} onChange={set('username')} />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required minLength={isSetup ? 8 : 0}
            value={form.password} onChange={set('password')} />
        </div>
        <p className="form-error" id="loginError" role="alert">{error}</p>
        {isSetup && (
          <label className="setup-only">
            <input type="checkbox" name="sample" checked={form.sample} onChange={(e) => setForm({ ...form, sample: e.target.checked })} /> Load the sample data
          </label>
        )}
        <button className="btn btn-primary" type="submit" id="loginButton">{isSetup ? 'Create account' : 'Sign in'}</button>
      </form>
    </div>
  );
}
