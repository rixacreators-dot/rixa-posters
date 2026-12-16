'use client';

import { useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Eye, EyeOff, FileCheck2, Inbox, LogIn, ShieldCheck } from 'lucide-react';
import RixaLogo from '@/components/RixaLogo';
import styles from './login.module.css';

const ERROR_MESSAGES = {
  CredentialsSignin: 'Invalid username or password, or your account is inactive or temporarily locked.',
  AccessDenied: 'Access denied. Please sign in with an active RIXA Posters account.',
  AccountDisabled: 'Your account has been deactivated by an administrator. Please contact the RIXA team.',
  SessionExpired: 'Your session has expired. Please sign in again.',
};

export default function LoginClient({ errorCode = '', callbackUrl = '/dashboard' }) {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(
    errorCode ? ERROR_MESSAGES[errorCode] || 'Unable to sign in. Please check your credentials.' : ''
  );
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const cleanUsername = username.trim();
    if (!cleanUsername || !password) {
      setError('Please enter both your username and password.');
      return;
    }

    setLoading(true);
    try {
      const res = await signIn('credentials', {
        username: cleanUsername,
        password,
        redirect: false,
        callbackUrl,
      });

      if (!res || res.error) {
        setError(ERROR_MESSAGES.CredentialsSignin);
        setLoading(false);
        return;
      }

      router.push('/');
      router.refresh();
    } catch {
      setError('Unable to reach authentication service. Please try again.');
      setLoading(false);
    }
  }

  return (
    <div className={styles.page}>
      <section className={styles.brandPanel}>
        <div className={styles.brandGlowOne} />
        <div className={styles.brandGlowTwo} />

        <div className={styles.brandTop}>
          <RixaLogo size={42} dark subtitle="Poster Request & Delivery Portal" />
        </div>

        <div className={styles.brandHero}>
          <div className={styles.pill}>
            <ShieldCheck size={14} color="#5CD0FA" />
            Institutional Poster Request Desk
          </div>
          <h1 className={styles.heroTitle}>
            Simple, coordinated poster requests for every college department.
          </h1>
          <p className={styles.heroSubtitle}>
            Submit event, achievement, and announcement requirements directly to the RIXA design
            team. Track design progress, share assets securely, and download completed posters from
            one unified portal.
          </p>

          <div className={styles.featureList}>
            <div className={styles.featureItem}>
              <Inbox size={18} color="#5CD0FA" />
              <span>Direct submission for Staff, HODs, and Deans with zero approval bottlenecks</span>
            </div>
            <div className={styles.featureItem}>
              <CheckCircle2 size={18} color="#F36C21" />
              <span>Clear status tracking, designer communication, and revision history</span>
            </div>
            <div className={styles.featureItem}>
              <FileCheck2 size={18} color="#8DBB2B" />
              <span>Secure delivery of final PNG, JPG, and print-ready PDF posters</span>
            </div>
          </div>
        </div>

        <div className={styles.brandFooter}>
          RIXA Posters • Institutional Design Service Portal
        </div>
      </section>

      <section className={styles.formPanel}>
        <div className={styles.card}>
          <div className={styles.cardAccentBar} />
          <div className={styles.cardHeader}>
            <RixaLogo size={38} subtitle="Poster Request & Delivery Portal" />
            <h2 className={styles.cardTitle}>Sign in to RIXA Posters</h2>
            <p className={styles.cardSubtitle}>
              Enter the username and password provided by the RIXA Admin team.
            </p>
          </div>

          <form onSubmit={handleSubmit} className={styles.form}>
            {error && (
              <div className={styles.errorBox} role="alert">
                <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="username" className="rixa-label">
                Username
              </label>
              <input
                id="username"
                name="username"
                type="text"
                required
                autoComplete="username"
                className="rixa-input"
                placeholder="e.g. subi.staff01"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="password" className="rixa-label">
                Password
              </label>
              <div className={styles.inputWrap}>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  className="rixa-input"
                  style={{ paddingRight: 42 }}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className={styles.togglePassword}
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="rixa-btn rixa-btn-primary"
              style={{ width: '100%', padding: '12px 18px', fontSize: 15 }}
            >
              <LogIn size={17} />
              {loading ? 'Signing in...' : 'Sign In'}
            </button>

            <p className={styles.ssoNote}>
              Need an account or forgot your password? Contact the RIXA Admin team.
            </p>
          </form>

          <div className={styles.rolesNote}>
            <span>Supported roles:</span>
            <span className="rixa-badge rixa-badge-neutral">Staff</span>
            <span className="rixa-badge rixa-badge-neutral">HOD</span>
            <span className="rixa-badge rixa-badge-neutral">Dean</span>
            <span className="rixa-badge rixa-badge-blue">RIXA Admin</span>
          </div>
        </div>
      </section>
    </div>
  );
}
