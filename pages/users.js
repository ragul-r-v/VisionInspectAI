import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import {
  getAllUsers,
  createUserAccount,
  updateUserAccount,
  deleteUserAccount,
} from '../lib/api';

function RoleBadge({ role }) {
  const isAdmin = role === 'admin';
  return (
    <span
      className={`vi-badge font-mono text-[10px] ${
        isAdmin
          ? 'border-amber-warn/40 text-amber-warn bg-amber-warn/10'
          : 'border-emerald-ok/40 text-emerald-bright bg-emerald-ok/10'
      }`}
    >
      {isAdmin ? 'Admin · Supervisor' : 'Quality Engineer'}
    </span>
  );
}

function ModalShell({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="vi-card w-full max-w-md p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-ink">{title}</h2>
          <button onClick={onClose} className="text-muted hover:text-ink text-sm">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function Users() {
  const router = useRouter();
  const [role, setRole] = useState(null);
  const [currentEmail, setCurrentEmail] = useState('');
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [actionId, setActionId] = useState(null);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState('user');

  const [resetTarget, setResetTarget] = useState(null);
  const [resetPassword, setResetPassword] = useState('');

  const [toDelete, setToDelete] = useState(null);

  useEffect(() => {
    const storedRole = localStorage.getItem('vi_role');
    const storedEmail = localStorage.getItem('vi_username');
    setRole(storedRole);
    setCurrentEmail(storedEmail || '');
    if (storedRole !== 'factory_supervisor') {
      router.replace('/dashboard');
    }
  }, [router]);

  useEffect(() => {
    if (role === 'factory_supervisor') fetchUsers();
  }, [role]);

  function flash(msg) {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 4000);
  }

  async function fetchUsers() {
    setIsLoading(true);
    setError('');
    try {
      const data = await getAllUsers();
      setUsers(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleCreateUser(e) {
    e.preventDefault();
    setError('');
    try {
      const created = await createUserAccount({
        username: newEmail,
        password: newPassword,
        role: newRole,
      });
      setUsers((prev) => [...prev, created]);
      setShowAddModal(false);
      setNewEmail('');
      setNewPassword('');
      setNewRole('user');
      flash(`Created account for ${created.username}.`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    if (!resetTarget) return;
    setError('');
    setActionId(resetTarget.id);
    try {
      await updateUserAccount(resetTarget.id, { password: resetPassword });
      flash(`Password updated for ${resetTarget.username}.`);
      setResetTarget(null);
      setResetPassword('');
    } catch (err) {
      setError(err.message);
    } finally {
      setActionId(null);
    }
  }

  async function toggleRole(user) {
    const targetRole = user.role === 'admin' ? 'user' : 'admin';
    setActionId(user.id);
    setError('');
    try {
      const updated = await updateUserAccount(user.id, { role: targetRole });
      setUsers((prev) => prev.map((u) => (u.id === user.id ? updated : u)));
      flash(`${user.username} is now ${targetRole === 'admin' ? 'Admin' : 'Quality Engineer'}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setActionId(null);
    }
  }

  async function confirmDelete() {
    if (!toDelete) return;
    setActionId(toDelete.id);
    setError('');
    try {
      await deleteUserAccount(toDelete.id);
      setUsers((prev) => prev.filter((u) => u.id !== toDelete.id));
      flash(`${toDelete.username} was deleted.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setActionId(null);
      setToDelete(null);
    }
  }

  if (!role || role !== 'factory_supervisor') return null;

  const filtered = users.filter((u) =>
    u.username.toLowerCase().includes(search.toLowerCase())
  );
  const totalAdmins = users.filter((u) => u.role === 'admin').length;
  const totalEngineers = users.filter((u) => u.role !== 'admin').length;

  return (
    <main className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-6xl w-full mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.16em] text-cyan-bright">
            Admin Panel
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1">
            Users & Access Control
          </h1>
          <p className="text-sm text-subtle mt-1">
            Create accounts, reset passwords, promote admins, or remove unused logins.
          </p>
        </div>
        <button onClick={() => setShowAddModal(true)} className="vi-btn-primary text-xs px-4 py-2.5">
          + Add Account
        </button>
      </div>

      {successMsg && (
        <div className="rounded-xl border border-emerald-ok/40 bg-emerald-ok/10 px-4 py-3 text-sm text-emerald-bright">
          ✓ {successMsg}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-coral-alert/40 bg-coral-alert/10 px-4 py-3 text-sm text-coral-bright">
          {error}
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-3 gap-4">
        <div className="vi-card p-5">
          <p className="text-xs text-muted">Total Accounts</p>
          <p className="text-2xl sm:text-3xl font-semibold tabular-nums mt-1">{isLoading ? '…' : users.length}</p>
        </div>
        <div className="vi-card p-5">
          <p className="text-xs text-muted">Admins</p>
          <p className="text-2xl sm:text-3xl font-semibold tabular-nums mt-1 text-amber-warn">
            {isLoading ? '…' : totalAdmins}
          </p>
        </div>
        <div className="vi-card p-5">
          <p className="text-xs text-muted">Engineers</p>
          <p className="text-2xl sm:text-3xl font-semibold tabular-nums mt-1 text-emerald-bright">
            {isLoading ? '…' : totalEngineers}
          </p>
        </div>
      </div>

      <input
        type="text"
        placeholder="Search accounts by email…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="vi-input sm:max-w-sm"
      />

      {/* User Table */}
      <div className="vi-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[660px]">
            <thead>
              <tr className="border-b border-borderline bg-sidebar/70 text-[11px] font-mono uppercase tracking-wider text-muted">
                <th className="px-6 py-3.5">Account</th>
                <th className="px-4 py-3.5">Role</th>
                <th className="px-4 py-3.5">Joined</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-borderline text-sm">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="px-6 py-10 text-center text-muted font-mono text-xs animate-pulse">
                    Loading accounts…
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-10 text-center text-muted">
                    No matching accounts found.
                  </td>
                </tr>
              ) : (
                filtered.map((user) => {
                  const isMe = user.username === currentEmail;
                  const isWorking = actionId === user.id;
                  const joined = user.created_at
                    ? new Date(user.created_at).toLocaleDateString('en-IN', { dateStyle: 'medium' })
                    : '—';
                  return (
                    <tr key={user.id} className="hover:bg-elevated/40 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-ink">{user.username}</span>
                          {isMe && (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-accent/15 text-cyan-bright border border-cyan-accent/30">
                              you
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-mono text-muted mt-0.5">ID #{user.id}</p>
                      </td>
                      <td className="px-4 py-4">
                        <RoleBadge role={user.role} />
                      </td>
                      <td className="px-4 py-4 text-xs font-mono text-muted">{joined}</td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => {
                              setResetTarget(user);
                              setResetPassword('');
                            }}
                            disabled={isWorking}
                            className="vi-btn-secondary text-xs px-2.5 py-1.5"
                          >
                            Reset Password
                          </button>
                          {!isMe && (
                            <>
                              <button
                                onClick={() => toggleRole(user)}
                                disabled={isWorking}
                                className="vi-btn-secondary text-xs px-2.5 py-1.5"
                              >
                                {user.role === 'admin' ? 'Demote' : 'Promote'}
                              </button>
                              <button
                                onClick={() => setToDelete(user)}
                                disabled={isWorking}
                                className="rounded-lg border border-coral-alert/35 text-coral-bright text-xs px-2.5 py-1.5 hover:bg-coral-alert/10 transition-colors"
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Account Modal */}
      {showAddModal && (
        <ModalShell title="Create New Account" onClose={() => setShowAddModal(false)}>
          <form onSubmit={handleCreateUser} className="space-y-4">
            <div>
              <label className="vi-label">Email address</label>
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="user@company.com"
                className="vi-input"
              />
            </div>
            <div>
              <label className="vi-label">Initial password (min 6 chars)</label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="vi-input"
              />
            </div>
            <div>
              <label className="vi-label">Role</label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                className="vi-input"
              >
                <option value="user" className="bg-obsidian">Quality Engineer</option>
                <option value="admin" className="bg-obsidian">Admin · Factory Supervisor</option>
              </select>
            </div>
            <div className="flex gap-2.5 pt-2">
              <button type="submit" className="vi-btn-primary flex-1">Create Account</button>
              <button type="button" onClick={() => setShowAddModal(false)} className="vi-btn-secondary flex-1">
                Cancel
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <ModalShell title="Reset Account Password" onClose={() => setResetTarget(null)}>
          <form onSubmit={handleResetPassword} className="space-y-4">
            <p className="text-xs text-subtle">
              Set a new password for <span className="font-mono text-ink">{resetTarget.username}</span>.
            </p>
            <div>
              <label className="vi-label">New password (min 6 chars)</label>
              <input
                type="password"
                required
                minLength={6}
                value={resetPassword}
                onChange={(e) => setResetPassword(e.target.value)}
                placeholder="Enter new password"
                className="vi-input"
              />
            </div>
            <div className="flex gap-2.5 pt-2">
              <button type="submit" className="vi-btn-primary flex-1">Save Password</button>
              <button type="button" onClick={() => setResetTarget(null)} className="vi-btn-secondary flex-1">
                Cancel
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {/* Confirm Delete Modal */}
      {toDelete && (
        <ModalShell title="Delete Account?" onClose={() => setToDelete(null)}>
          <p className="text-sm text-subtle">
            Permanently remove <span className="font-mono text-coral-bright">{toDelete.username}</span>?
            Past inspection logs remain safely preserved.
          </p>
          <div className="flex gap-2.5 pt-2">
            <button
              onClick={confirmDelete}
              className="flex-1 rounded-lg bg-coral-alert text-white font-semibold text-sm py-2 hover:bg-coral-bright transition-colors"
            >
              Delete Account
            </button>
            <button onClick={() => setToDelete(null)} className="vi-btn-secondary flex-1">
              Cancel
            </button>
          </div>
        </ModalShell>
      )}
    </main>
  );
}
