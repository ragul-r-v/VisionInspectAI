import { useEffect, useState } from 'react';
import {
  API_URL,
  checkBackendHealth,
  updateOwnCredentials,
} from '../lib/api';

export default function Settings() {
  const [currentEmail, setCurrentEmail] = useState('');
  const [role, setRole] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [apiStatus, setApiStatus] = useState(null);

  useEffect(() => {
    const email = localStorage.getItem('vi_username') || '';
    setCurrentEmail(email);
    setNewEmail(email);
    setRole(localStorage.getItem('vi_role') || 'quality_engineer');
    checkBackendHealth().then(setApiStatus);
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    setMsg('');
    setError('');

    if (!currentPassword) {
      setError('Enter your current password to confirm changes.');
      return;
    }

    const emailChanged = newEmail.trim().toLowerCase() !== currentEmail.toLowerCase();
    if (!emailChanged && !newPassword) {
      setError('Change your email or enter a new password to update.');
      return;
    }

    if (newPassword && newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSaving(true);
    try {
      const res = await updateOwnCredentials({
        currentPassword,
        newEmail: emailChanged ? newEmail : undefined,
        newPassword: newPassword || undefined,
      });

      localStorage.setItem('vi_token', res.access_token);
      localStorage.setItem('vi_username', res.email);
      localStorage.setItem('vi_role', res.role);
      setCurrentEmail(res.email);
      setNewEmail(res.email);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setMsg('Your credentials have been updated and your session token was refreshed.');
    } catch (err) {
      setError(err.message || 'Could not update credentials.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-4xl w-full mx-auto space-y-6">
      <div>
        <p className="text-xs font-mono uppercase tracking-[0.16em] text-cyan-bright">
          Account & System
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">Settings</h1>
        <p className="text-sm text-subtle mt-1">
          Update your personal login email or password and verify your live backend connection.
        </p>
      </div>

      {/* Credentials form */}
      <form onSubmit={handleSave} className="vi-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-borderline">
          <div>
            <h2 className="text-base font-semibold text-ink">Login Credentials</h2>
            <p className="text-xs text-muted mt-0.5">
              Signed in as <span className="font-mono text-ink">{currentEmail || '—'}</span>
            </p>
          </div>
          <span
            className={`vi-badge font-mono text-[10px] ${
              role === 'factory_supervisor'
                ? 'border-amber-warn/40 text-amber-warn bg-amber-warn/10'
                : 'border-emerald-ok/40 text-emerald-bright bg-emerald-ok/10'
            }`}
          >
            {role === 'factory_supervisor' ? 'Admin · Supervisor' : 'Quality Engineer'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="vi-label">Login email</label>
            <input
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="vi-input"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="vi-label">Current password (required to save)</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
              className="vi-input"
            />
          </div>

          <div>
            <label className="vi-label">New password (optional)</label>
            <input
              type="password"
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Leave blank to keep current"
              className="vi-input"
            />
          </div>

          <div>
            <label className="vi-label">Confirm new password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat new password"
              className="vi-input"
            />
          </div>
        </div>

        {msg && (
          <div className="rounded-lg border border-emerald-ok/40 bg-emerald-ok/10 px-4 py-2.5 text-sm text-emerald-bright">
            ✓ {msg}
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-coral-alert/40 bg-coral-alert/10 px-4 py-2.5 text-sm text-coral-bright">
            {error}
          </div>
        )}

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="vi-btn-primary px-6 py-2.5">
            {saving ? 'Saving…' : 'Save Credentials'}
          </button>
        </div>
      </form>

      {/* Backend connection info */}
      <div className="vi-card p-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-ink">Backend API Connection</h2>
          <span
            className={`vi-badge font-mono text-[10px] ${
              apiStatus === null
                ? 'border-borderhi text-muted'
                : apiStatus
                ? 'border-emerald-ok/40 text-emerald-bright bg-emerald-ok/10'
                : 'border-coral-alert/40 text-coral-bright bg-coral-alert/10'
            }`}
          >
            {apiStatus === null ? 'Checking…' : apiStatus ? 'Connected' : 'Offline'}
          </span>
        </div>
        <div className="rounded-lg bg-obsidian border border-borderline p-3.5 text-xs font-mono text-subtle break-all">
          NEXT_PUBLIC_API_URL = <span className="text-cyan-bright">{API_URL}</span>
        </div>
        <p className="text-xs text-muted leading-relaxed">
          When deploying publicly, set <span className="font-mono text-subtle">NEXT_PUBLIC_API_URL</span> in Vercel
          to your deployed FastAPI backend URL so anyone uploading images gets real AI predictions.
        </p>
      </div>
    </main>
  );
}
