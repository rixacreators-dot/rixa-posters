'use client';

import { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Copy, Edit3, Trash2 } from 'lucide-react';
import PosterThumbnail from '@/components/PosterThumbnail';
import styles from './PosterCard.module.css';

function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function PosterCard({ poster, onDuplicated, onDeleted }) {
  const [busy, setBusy] = useState(false);

  async function handleDuplicate() {
    setBusy(true);
    try {
      const res = await fetch(`/api/posters/${poster.id}/duplicate`, { method: 'POST' });
      const data = await res.json();
      if (res.ok && onDuplicated) {
        onDuplicated(data.poster);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Delete "${poster.title}"? This action cannot be undone.`)) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/posters/${poster.id}`, { method: 'DELETE' });
      if (res.ok && onDeleted) {
        onDeleted(poster.id);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.article
      className={styles.card}
      whileHover={{ y: -4 }}
      transition={{ type: 'spring', stiffness: 320, damping: 24 }}
    >
      <Link href={`/editor/${poster.id}`} className={styles.previewWrap}>
        <span
          className={`rixa-badge ${
            poster.status === 'SAVED' ? 'rixa-badge-green' : 'rixa-badge-blue'
          } ${styles.statusBadge}`}
        >
          {poster.status === 'SAVED' ? 'Saved' : 'Draft'}
        </span>
        <PosterThumbnail
          canvasJson={poster.canvasJson}
          thumbnailUrl={poster.thumbnailUrl}
          dimensions={poster.dimensions}
          alt={poster.title}
        />
      </Link>

      <div className={styles.body}>
        <h3 className={styles.title}>{poster.title}</h3>
        <div className={styles.metaRow}>
          <span>{poster.school?.name || 'School'}</span>
          <span style={{ color: 'var(--rixa-blue)', fontWeight: 600 }}>
            {poster.department?.name || 'Department'}
          </span>
        </div>
        <div className={styles.dates}>
          <span>Created {formatDate(poster.createdAt)}</span>
          <span>Edited {formatDate(poster.updatedAt)}</span>
        </div>
      </div>

      <div className={styles.actions}>
        <Link
          href={`/editor/${poster.id}`}
          className="rixa-btn rixa-btn-primary rixa-btn-sm"
          style={{ flex: 1 }}
        >
          <Edit3 size={14} />
          Edit
        </Link>
        <button
          type="button"
          className={styles.iconBtn}
          onClick={handleDuplicate}
          disabled={busy}
          title="Duplicate poster"
          aria-label="Duplicate poster"
        >
          <Copy size={15} />
        </button>
        <button
          type="button"
          className={`${styles.iconBtn} ${styles.iconBtnDanger}`}
          onClick={handleDelete}
          disabled={busy}
          title="Delete poster"
          aria-label="Delete poster"
        >
          <Trash2 size={15} />
        </button>
      </div>
    </motion.article>
  );
}
