'use client';

import { useEffect, useState } from 'react';
import { Activity, CheckCircle2, Database, RefreshCw, Sparkles, Cloud, AlertTriangle } from 'lucide-react';
import styles from '../../studioPages.module.css';

function StatusPill({ configured, connected, tested }) {
  if (!configured) {
    return <span className="rixa-badge rixa-badge-neutral">Not Configured</span>;
  }
  if (!tested) {
    return <span className="rixa-badge rixa-badge-blue">Credentials Configured (Untested)</span>;
  }
  return connected ? (
    <span className="rixa-badge rixa-badge-green">
      <CheckCircle2 size={12} /> Live Connected
    </span>
  ) : (
    <span className="rixa-badge rixa-badge-danger">
      <AlertTriangle size={12} /> Connection Failed
    </span>
  );
}

export default function AdminSystemPage() {
  const [statusData, setStatusData] = useState(null);
  const [liveData, setLiveData] = useState(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    fetch('/api/ai/status')
      .then((r) => r.json())
      .then((d) => setStatusData(d))
      .catch(() => {});
  }, []);

  async function runLiveDiagnostics() {
    setTesting(true);
    try {
      const res = await fetch('/api/ai/status?live=true');
      const data = await res.json();
      if (res.ok) setLiveData(data);
    } finally {
      setTesting(false);
    }
  }

  const env = statusData?.envStatus;

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>System Configuration &amp; Service Health</h1>
          <p className={styles.pageSubtitle}>
            Inspect environment configuration status and run live connectivity checks for PostgreSQL,
            Gemini, OpenAI, and Cloudinary.
          </p>
        </div>
        <button
          type="button"
          className="rixa-btn rixa-btn-primary"
          disabled={testing}
          onClick={runLiveDiagnostics}
        >
          <RefreshCw size={16} />
          {testing ? 'Testing Live Connections...' : 'Run Live Connection Tests'}
        </button>
      </div>

      <div className={styles.grid2}>
        <div className={styles.panel}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Database size={18} color="#159BD0" /> PostgreSQL Database
            </strong>
            <StatusPill
              configured={Boolean(env?.database?.configured)}
              connected={Boolean(liveData?.database?.connected)}
              tested={Boolean(liveData)}
            />
          </div>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
            {liveData?.database?.message ||
              'Managed via Prisma ORM using DATABASE_URL environment variable.'}
          </p>
        </div>

        <div className={styles.panel}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Cloud size={18} color="#159BD0" /> Cloudinary Media Storage
            </strong>
            <StatusPill
              configured={Boolean(env?.storage?.configured)}
              connected={Boolean(liveData?.cloudinary?.connected)}
              tested={Boolean(liveData)}
            />
          </div>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
            {liveData?.cloudinary?.message ||
              (env?.storage?.cloudName
                ? `Cloud name: ${env.storage.cloudName}`
                : 'Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.')}
          </p>
        </div>

        <div className={styles.panel}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={18} color="#F36C21" /> Google Gemini API
            </strong>
            <StatusPill
              configured={Boolean(env?.ai?.gemini?.configured)}
              connected={Boolean(liveData?.ai?.gemini?.connected)}
              tested={Boolean(liveData)}
            />
          </div>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
            Text Model: <code>{env?.ai?.gemini?.model || 'gemini-3-flash-preview'}</code> • Image:{' '}
            <code>{env?.ai?.gemini?.imageModel || 'gemini-2.5-flash-image'}</code>
            {liveData?.ai?.gemini?.message ? ` — ${liveData.ai.gemini.message}` : ''}
          </p>
        </div>

        <div className={styles.panel}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Activity size={18} color="#8DBB2B" /> OpenAI API (Primary)
            </strong>
            <StatusPill
              configured={Boolean(env?.ai?.openai?.configured)}
              connected={Boolean(liveData?.ai?.openai?.connected)}
              tested={Boolean(liveData)}
            />
          </div>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
            Text Model: <code>{env?.ai?.openai?.model || 'gpt-4.1-mini'}</code> • Image:{' '}
            <code>{env?.ai?.openai?.imageModel || 'gpt-image-2.5-flare'}</code>
            {liveData?.ai?.openai?.message ? ` — ${liveData.ai.openai.message}` : ''}
          </p>
        </div>
      </div>

      <div className={styles.panel} style={{ marginTop: 20 }}>
        <h2 className={styles.panelTitle}>AI Provider Routing &amp; Background Removal</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: 14 }}>
          <div>
            <strong>Provider Order:</strong>{' '}
            <code>{(env?.ai?.providerOrder || ['openai', 'gemini']).join(' → ')}</code>
          </div>
          <div>
            <strong>Automatic Fallback:</strong>{' '}
            <span className={`rixa-badge ${env?.ai?.autoFallback ? 'rixa-badge-green' : 'rixa-badge-neutral'}`}>
              {env?.ai?.autoFallback ? 'Enabled' : 'Disabled'}
            </span>
          </div>
          <div>
            <strong>Person BG Removal:</strong>{' '}
            <span className="rixa-badge rixa-badge-green">
              Neural Cutout Active
              {env?.bgRemoval?.serverApiConfigured ? ' + remove.bg' : ' (Browser ONNX)'}
            </span>
          </div>
          {liveData?.checkedAt && (
            <div style={{ color: 'var(--text-secondary)' }}>
              Last live check: {new Date(liveData.checkedAt).toLocaleString()}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
