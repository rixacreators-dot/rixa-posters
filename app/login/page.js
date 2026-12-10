'use client';

import { useState } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { AlertCircle, Eye, EyeOff, LogIn, Sparkles } from 'lucide-react';
import RixaLogo from '@/components/RixaLogo';
import styles from './login.module.css';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await signIn('credentials', {
        email: email.trim(),
        password,
        redirect: false,
      });

      if (!res || res.error) {
        setError('Invalid email or password, or your account is inactive.');
        setLoading(false);
        return;
      }

      router.push('/dashboard');
      router.refresh();
    } catch {
      setError('Unable to reach authentication service. Please verify database connectivity.');
      setLoading(false);
    }
  }

  return (
    <div className={styles.page}>
      <section className={styles.brandPanel}>
        <div className={styles.brandGlowOne} />
        <div className={styles.brandGlowTwo} />

        <div className={styles.brandTop}>
          <RixaLogo size={42} dark subtitle="Institutional Creative Platform" />
        </div>

        <motion.div
          className={styles.brandHero}
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
        >
          <div className={styles.pill}>
            <Sparkles size={14} color="#F36C21" />
            AI-Powered Campus Design Studio
          </div>
          <h1 className={styles.heroTitle}>
            Consistent, publication-ready college posters in minutes.
          </h1>
          <p className={styles.heroSubtitle}>
            Centralize placement highlights, faculty honors, hackathon wins, and institutional
            events with Rixa Posters branding, Gemini &amp; OpenAI layout intelligence, and a full
            interactive canvas studio.
          </p>

          <div className={styles.featureList}>
            <div className={styles.featureItem}>
              <span className={styles.featureDot} style={{ background: '#159BD0', color: '#159BD0' }} />
              Dynamic school, department &amp; purpose workflows
            </div>
            <div className={styles.featureItem}>
              <span className={styles.featureDot} style={{ background: '#F36C21', color: '#F36C21' }} />
              Structured editable AI layouts with automatic provider fallback
            </div>
            <div className={styles.featureItem}>
              <span className={styles.featureDot} style={{ background: '#8DBB2B', color: '#8DBB2B' }} />
              Print-ready PNG, JPEG &amp; PDF exports with version history
            </div>
          </div>
        </motion.div>

        <div className={styles.brandFooter}>
          Rixa Posters • Authorized Institutional Access Only
        </div>
      </section>

      <section className={styles.formPanel}>
        <motion.div
          className={styles.card}
          initial={{ opacity: 0, y: 16, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className={styles.cardAccentBar} />
          <div className={styles.cardHeader}>
            <RixaLogo size={38} />
            <h2 className={styles.cardTitle}>Sign in to Rixa Posters</h2>
            <p className={styles.cardSubtitle}>
              Use your institutional RIXA credentials to access the studio.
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
              <label htmlFor="email" className="rixa-label">
                Institutional Email
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                className="rixa-input"
                placeholder="name@rixa.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="password" className="rixa-label">
                Password
              </label>
              <div className={styles.inputWrap}>
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  className="rixa-input"
                  style={{ paddingRight: 40 }}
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
          </form>

          <div className={styles.rolesNote}>
            <span>Supported roles:</span>
            <span className="rixa-badge rixa-badge-neutral">Staff</span>
            <span className="rixa-badge rixa-badge-neutral">HOD</span>
            <span className="rixa-badge rixa-badge-neutral">Dean</span>
            <span className="rixa-badge rixa-badge-blue">Admin (RIXA)</span>
          </div>
        </motion.div>
      </section>
    </div>
  );
}
