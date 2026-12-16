'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, LogOut } from 'lucide-react';
import RixaLogo from '@/components/RixaLogo';
import styles from '../login/login.module.css';

export default function ChangePasswordClient({ user }) {
  const router = useRouter();
  const { update } = useSession();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  const homePath = user?.role === 'ADMIN' ? '/admin' : '/dashboard';

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/user/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to update password.');
        setSaving(false);
        return;
      }

      if (typeof update === 'function') {
        await update().catch(() => {});
      }

      setSuccess('Password updated successfully. Redirecting...');
      router.push(homePath);
      router.refresh();
    } catch {
      setError('Network error while updating password.');
      setSaving(false);
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px 16px',
      }}
    >
      <div className={styles.card} style={{ maxWidth: 480 }}>
        <div className={styles.cardAccentBar} />
        <div className={styles.cardHeader} style={{ marginBottom: 20 }}>
          <RixaLogo size={36} subtitle="Account Security" />
          <h1 className={styles.cardTitle} style={{ fontSize: 22 }}>
            {user?.mustChangePassword ? 'Create Your New Password' : 'Change Password'}
          </h1>
          <p className={styles.cardSubtitle}>
            {user?.mustChangePassword
              ? 'This is your first sign-in with a temporary password. Please set a personal password before accessing RIXA Posters.'
              : 'Update your RIXA Posters account password.'}
          </p>
        </div>

        <div
          style={{
            padding: '10px 14px',
            borderRadius: 'var(--radius-sm)',
            background: '#F8FAFC',
            border: '1px solid var(--border-color)',
            marginBottom: 18,
            fontSize: 13.5,
          }}
        >
          <strong>{user?.name}</strong>
          {user?.username && (
            <span style={{ color: 'var(--text-secondary)', marginLeft: 8 }}>
              ({user.username})
            </span>
          )}
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          {error && (
            <div className={styles.errorBox} role="alert">
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '12px 14px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--rixa-green-soft)',
                border: '1px solid #C5E08B',
                color: '#4A680D',
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              <CheckCircle2 size={17} />
              <span>{success}</span>
            </div>
          )}

          <div>
            <label htmlFor="currentPassword" className="rixa-label">
              {user?.mustChangePassword ? 'Temporary Password' : 'Current Password'}
            </label>
            <div className={styles.inputWrap}>
              <input
                id="currentPassword"
                type={showCurrent ? 'text' : 'password'}
                required
                autoComplete="current-password"
                className="rixa-input"
                style={{ paddingRight: 42 }}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
              <button
                type="button"
                className={styles.togglePassword}
                onClick={() => setShowCurrent((v) => !v)}
                aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
              >
                {showCurrent ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="newPassword" className="rixa-label">
              New Password
            </label>
            <div className={styles.inputWrap}>
              <input
                id="newPassword"
                type={showNew ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                className="rixa-input"
                style={{ paddingRight: 42 }}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <button
                type="button"
                className={styles.togglePassword}
                onClick={() => setShowNew((v) => !v)}
                aria-label={showNew ? 'Hide new password' : 'Show new password'}
              >
                {showNew ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 5 }}>
              Minimum 8 characters, including uppercase, lowercase, and a number.
            </div>
          </div>

          <div>
            <label htmlFor="confirmPassword" className="rixa-label">
              Confirm New Password
            </label>
            <div className={styles.inputWrap}>
              <input
                id="confirmPassword"
                type={showConfirm ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                className="rixa-input"
                style={{ paddingRight: 42 }}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
              <button
                type="button"
                className={styles.togglePassword}
                onClick={() => setShowConfirm((v) => !v)}
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
              >
                {showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rixa-btn rixa-btn-primary"
            style={{ width: '100%', padding: '12px 18px' }}
          >
            <KeyRound size={16} />
            {saving ? 'Updating Password...' : 'Save New Password'}
          </button>
        </form>

        <div
          style={{
            marginTop: 20,
            paddingTop: 16,
            borderTop: '1px solid var(--border-color)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
          }}
        >
          {!user?.mustChangePassword ? (
            <Link
              href={homePath}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 13,
                fontWeight: 600,
                color: 'var(--rixa-blue)',
              }}
            >
              <ArrowLeft size={14} />
              Back to Dashboard
            </Link>
          ) : (
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Required on first login
            </span>
          )}

          <button
            type="button"
            onClick={() => signOut({ callbackUrl: '/login' })}
            className="rixa-btn rixa-btn-secondary rixa-btn-sm"
          >
            <LogOut size={14} />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
