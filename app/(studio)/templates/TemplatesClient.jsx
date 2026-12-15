'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { LayoutTemplate, Sparkles } from 'lucide-react';
import PosterThumbnail from '@/components/PosterThumbnail';
import styles from '../studioPages.module.css';

export default function TemplatesClient({ initialTemplates = [], audiences = [] }) {
  const [selectedAudience, setSelectedAudience] = useState('');

  const templates = useMemo(() => {
    if (!selectedAudience) return initialTemplates;
    return initialTemplates.filter((t) => t.audienceCategoryId === selectedAudience);
  }, [initialTemplates, selectedAudience]);

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Poster Templates</h1>
          <p className={styles.pageSubtitle}>
            Start from reusable institutional templates or generate a fresh AI layout.
          </p>
        </div>
        <Link href="/create" className="rixa-btn rixa-btn-creative">
          <Sparkles size={16} />
          Generate Fresh AI Design
        </Link>
      </div>

      <div className={styles.toolbar}>
        <select
          className="rixa-select"
          style={{ maxWidth: 280 }}
          value={selectedAudience}
          onChange={(e) => setSelectedAudience(e.target.value)}
        >
          <option value="">All Audience Categories</option>
          {audiences.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>

      {templates.length === 0 ? (
        <div className={styles.emptyBox}>
          <LayoutTemplate size={32} style={{ marginBottom: 10, color: 'var(--text-muted)' }} />
          <p style={{ margin: 0 }}>No active templates match your filter.</p>
        </div>
      ) : (
        <div className={styles.grid4}>
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className="rixa-card"
              style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
            >
              <div
                style={{
                  height: 220,
                  background: 'var(--bg-subtle)',
                  padding: 10,
                  borderBottom: '1px solid var(--border-color)',
                }}
              >
                <PosterThumbnail
                  canvasJson={tpl.canvasJson}
                  thumbnailUrl={tpl.previewUrl}
                  dimensions={tpl.dimensions}
                  alt={tpl.name}
                />
              </div>
              <div style={{ padding: 16, flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="rixa-badge rixa-badge-blue">{tpl.category}</span>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Used {tpl.usageCount}×
                  </span>
                </div>
                <strong style={{ fontSize: 15 }}>{tpl.name}</strong>
                {tpl.description && (
                  <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
                    {tpl.description}
                  </p>
                )}
                <div style={{ marginTop: 'auto', paddingTop: 10 }}>
                  <Link
                    href={`/create?templateId=${tpl.id}`}
                    className="rixa-btn rixa-btn-primary rixa-btn-sm"
                    style={{ width: '100%' }}
                  >
                    Use This Template
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
