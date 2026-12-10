'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Building2,
  FileCheck2,
  FileClock,
  FileImage,
  GraduationCap,
  LayoutTemplate,
  Plus,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import PosterCard from '@/components/PosterCard';
import PosterThumbnail from '@/components/PosterThumbnail';
import styles from './dashboard.module.css';

const AUDIENCE_ICONS = {
  GraduationCap,
  UserCheck,
  Users,
  Building2,
};

const CATEGORY_GRADIENTS = [
  'linear-gradient(135deg, #159BD0, #0EA5E9)',
  'linear-gradient(135deg, #F36C21, #FB923C)',
  'linear-gradient(135deg, #8DBB2B, #65A30D)',
  'linear-gradient(135deg, #0E4D7B, #159BD0)',
];

export default function DashboardClient({
  user,
  stats,
  recentCreated,
  recentEdited,
  savedDrafts,
  audiences,
  templates,
}) {
  const router = useRouter();
  const [createdList, setCreatedList] = useState(recentCreated);
  const [editedList, setEditedList] = useState(recentEdited);
  const [draftList, setDraftList] = useState(savedDrafts);

  function handleDuplicated(newPoster) {
    router.push(`/editor/${newPoster.id}`);
  }

  function handleDeleted(deletedId) {
    setCreatedList((prev) => prev.filter((p) => p.id !== deletedId));
    setEditedList((prev) => prev.filter((p) => p.id !== deletedId));
    setDraftList((prev) => prev.filter((p) => p.id !== deletedId));
    router.refresh();
  }

  const statItems = [
    {
      label: 'Total Posters Created',
      value: stats.totalPosters,
      icon: FileImage,
      bg: 'linear-gradient(135deg, #159BD0, #0EA5E9)',
      color: '#FFFFFF',
    },
    {
      label: 'Saved Posters',
      value: stats.savedPosters,
      icon: FileCheck2,
      bg: 'linear-gradient(135deg, #8DBB2B, #65A30D)',
      color: '#FFFFFF',
    },
    {
      label: 'Saved Drafts',
      value: stats.draftPosters,
      icon: FileClock,
      bg: 'linear-gradient(135deg, #F36C21, #FB923C)',
      color: '#FFFFFF',
    },
    {
      label: 'Active Templates',
      value: stats.activeTemplates,
      icon: LayoutTemplate,
      bg: 'linear-gradient(135deg, #0D3559, #1E5B94)',
      color: '#FFFFFF',
    },
  ];

  return (
    <div>
      <motion.section
        className={styles.headerBanner}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
      >
        <motion.div
          className={styles.bannerOrbOne}
          animate={{ scale: [1, 1.12, 1], opacity: [0.65, 0.9, 0.65] }}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className={styles.bannerOrbTwo}
          animate={{ x: [0, 18, 0], y: [0, -12, 0] }}
          transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
        />

        <div>
          <h1 className={styles.welcomeTitle}>Welcome back, {user.name}</h1>
          <p className={styles.welcomeSubtitle}>
            Create institutional posters with verified Rixa Posters branding, AI layout design,
            and full manual control.
          </p>
        </div>

        <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} style={{ zIndex: 1 }}>
          <Link href="/create" className="rixa-btn rixa-btn-creative">
            <Sparkles size={17} />
            Create New Poster
          </Link>
        </motion.div>
      </motion.section>

      <section className={styles.statsGrid}>
        {statItems.map((item, idx) => {
          const Icon = item.icon;
          return (
            <motion.div
              key={item.label}
              className={styles.statCard}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05, duration: 0.3 }}
              whileHover={{ y: -3 }}
            >
              <div>
                <div className={styles.statLabel}>{item.label}</div>
                <div className={styles.statValue}>{item.value}</div>
              </div>
              <div
                className={styles.statIcon}
                style={{ background: item.bg, color: item.color }}
              >
                <Icon size={22} />
              </div>
            </motion.div>
          );
        })}
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Quick Access to Poster Categories</h2>
          <Link href="/create" className={styles.sectionLink}>
            Start Full Workflow <ArrowRight size={14} />
          </Link>
        </div>
        <div className={styles.categoryGrid}>
          {audiences.map((aud, idx) => {
            const Icon = AUDIENCE_ICONS[aud.icon] || Users;
            const iconBg = CATEGORY_GRADIENTS[idx % CATEGORY_GRADIENTS.length];
            return (
              <motion.div
                key={aud.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + idx * 0.05, duration: 0.28 }}
                whileHover={{ y: -4, scale: 1.01 }}
                whileTap={{ scale: 0.985 }}
              >
                <Link
                  href={`/create?audience=${aud.slug}`}
                  className={styles.categoryCard}
                  style={{ height: '100%' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 11,
                        background: iconBg,
                        color: '#FFFFFF',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxShadow: '0 4px 12px rgba(21, 155, 208, 0.2)',
                      }}
                    >
                      <Icon size={20} />
                    </div>
                    <span className="rixa-badge rixa-badge-blue">
                      {aud._count?.purposes || 0} purposes
                    </span>
                  </div>
                  <strong style={{ fontSize: 15, marginTop: 4 }}>{aud.name}</strong>
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                    {aud.description}
                  </span>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Recently Created Posters</h2>
          <Link href="/posters" className={styles.sectionLink}>
            View All Posters <ArrowRight size={14} />
          </Link>
        </div>

        {createdList.length === 0 ? (
          <div className={styles.emptyState}>
            <p style={{ margin: '0 0 14px 0', fontWeight: 700, fontSize: 16, color: 'var(--text-primary)' }}>
              No posters created yet
            </p>
            <p style={{ margin: '0 0 18px 0', fontSize: 14 }}>
              Launch the guided workflow to generate your first institutional poster with AI or a
              template.
            </p>
            <Link href="/create" className="rixa-btn rixa-btn-primary">
              <Plus size={16} />
              Create Your First Poster
            </Link>
          </div>
        ) : (
          <div className={styles.posterGrid}>
            {createdList.map((poster) => (
              <PosterCard
                key={poster.id}
                poster={poster}
                onDuplicated={handleDuplicated}
                onDeleted={handleDeleted}
              />
            ))}
          </div>
        )}
      </section>

      {editedList.length > 0 && (
        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>Recently Edited Posters</h2>
          </div>
          <div className={styles.posterGrid}>
            {editedList.map((poster) => (
              <PosterCard
                key={poster.id}
                poster={poster}
                onDuplicated={handleDuplicated}
                onDeleted={handleDeleted}
              />
            ))}
          </div>
        </section>
      )}

      {draftList.length > 0 && (
        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>Saved Drafts</h2>
            <Link href="/posters?status=DRAFT" className={styles.sectionLink}>
              All Drafts <ArrowRight size={14} />
            </Link>
          </div>
          <div className={styles.posterGrid}>
            {draftList.map((poster) => (
              <PosterCard
                key={poster.id}
                poster={poster}
                onDuplicated={handleDuplicated}
                onDeleted={handleDeleted}
              />
            ))}
          </div>
        </section>
      )}

      {templates.length > 0 && (
        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>Recently Used &amp; Starter Templates</h2>
            <Link href="/templates" className={styles.sectionLink}>
              Browse All Templates <ArrowRight size={14} />
            </Link>
          </div>
          <div className={styles.templateGrid}>
            {templates.map((tpl) => (
              <motion.div
                key={tpl.id}
                className={styles.templateCard}
                whileHover={{ y: -4 }}
                transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              >
                <div className={styles.templatePreview}>
                  <PosterThumbnail
                    canvasJson={tpl.canvasJson}
                    thumbnailUrl={tpl.previewUrl}
                    dimensions={tpl.dimensions}
                    alt={tpl.name}
                  />
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{tpl.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                    {tpl.category} • {tpl.designStyle}
                  </div>
                </div>
                <Link
                  href={`/create?templateId=${tpl.id}`}
                  className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                  style={{ width: '100%' }}
                >
                  Use Template
                </Link>
              </motion.div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
