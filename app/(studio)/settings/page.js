'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import styles from '../studioPages.module.css';

export default function SettingsPage() {
  const { data: session } = useSession();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [status, setStatus] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);

  async function handleChangePassword(e) {
    e.preventDefault();
    setStatus({ type: '', text: '' });

    if (newPassword !== confirmPassword) {
      setStatus({ type: 'error', text: 'New password and confirmation do not match.' });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/user/password', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: 'error', text: data.error || 'Failed to update password.' });
      } else {
        setStatus({ type: 'success', text: 'Password updated successfully.' });
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Account Settings</h1>
          <p className={styles.pageSubtitle}>
            View your institutional profile and manage account security.
          </p>
        </div>
      </div>

      <div className={styles.grid2}>
        <div className={styles.panel}>
          <h2 className={styles.panelTitle}>
            <ShieldCheck size={18} style={{ verticalAlign: 'text-bottom', marginRight: 8, color: 'var(--rixa-blue)' }} />
            Profile Identification
          </h2>
          <div className={styles.formStack}>
            <div>
              <div className="rixa-label">Full Name</div>
              <div style={{ fontSize: 15, fontWeight: 600 }}>{session?.user?.name || '—'}</div>
            </div>
            <div>
              <div className="rixa-label">Institutional Email</div>
              <div style={{ fontSize: 15 }}>{session?.user?.email || '—'}</div>
            </div>
            <div>
              <div className="rixa-label">Login Role</div>
              <span className="rixa-badge rixa-badge-blue">{session?.user?.role || 'STAFF'}</span>
            </div>
            {session?.user?.schoolName && (
              <div>
                <div className="rixa-label">Assigned School / Department</div>
                <div style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
                  {session.user.schoolName}
                  {session.user.departmentName ? ` • ${session.user.departmentName}` : ''}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className={styles.panel}>
          <h2 className={styles.panelTitle}>
            <KeyRound size={18} style={{ verticalAlign: 'text-bottom', marginRight: 8, color: 'var(--rixa-orange)' }} />
            Change Password
          </h2>

          {status.text && (
            <div className={status.type === 'error' ? styles.alertError : styles.alertSuccess}>
              {status.text}
            </div>
          )}

          <form onSubmit={handleChangePassword} className={styles.formStack}>
            <div>
              <label className="rixa-label" htmlFor="curPass">
                Current Password
              </label>
              <input
                id="curPass"
                type="password"
                required
                className="rixa-input"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>

            <div>
              <label className="rixa-label" htmlFor="newPass">
                New Password (min 8 characters)
              </label>
              <input
                id="newPass"
                type="password"
                required
                minLength={8}
                className="rixa-input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>

            <div>
              <label className="rixa-label" htmlFor="confPass">
                Confirm New Password
              </label>
              <input
                id="confPass"
                type="password"
                required
                minLength={8}
                className="rixa-input"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>

            <button type="submit" disabled={saving} className="rixa-btn rixa-btn-primary">
              {saving ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
