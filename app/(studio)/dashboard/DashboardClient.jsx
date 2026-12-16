'use client';

import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  FilePlus2,
  Paintbrush,
} from 'lucide-react';
import StatusBadge from '@/components/StatusBadge';
import styles from './dashboard.module.css';

function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function DashboardClient({ stats, recentRequests = [] }) {
  const statItems = [
    {
      label: 'Total Requests',
      value: stats.totalRequests,
      icon: ClipboardList,
      bg: '#E3F4FC',
      color: '#159BD0',
    },
    {
      label: 'Pending Requests',
      value: stats.pendingRequests,
      icon: Clock,
      bg: '#FFF0E6',
      color: '#D95712',
    },
    {
      label: 'In Progress',
      value: stats.inProgressRequests,
      icon: Paintbrush,
      bg: '#EEF4FA',
      color: '#0E4D7B',
    },
    {
      label: 'Completed Requests',
      value: stats.completedRequests,
      icon: CheckCircle2,
      bg: '#EFF8DF',
      color: '#65A30D',
    },
  ];

  return (
    <div>
      <section className={styles.headerBanner}>
        <div className={styles.bannerOrbOne} />
        <div className={styles.bannerOrbTwo} />

        <div style={{ position: 'relative', zIndex: 1, maxWidth: 640 }}>
          <h1 className={styles.welcomeTitle}>Welcome to RIXA Posters</h1>
          <p className={styles.welcomeSubtitle}>
            Submit your poster requirements. Our design team will create the poster and deliver it
            directly to your dashboard.
          </p>
        </div>

        <div style={{ position: 'relative', zIndex: 1 }}>
          <Link href="/requests/new" className="rixa-btn rixa-btn-creative">
            <FilePlus2 size={17} />
            Create New Poster Request
          </Link>
        </div>
      </section>

      <section className={styles.statsGrid}>
        {statItems.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className={styles.statCard}>
              <div>
                <div className={styles.statLabel}>{item.label}</div>
                <div className={styles.statValue}>{item.value}</div>
              </div>
              <div className={styles.statIcon} style={{ background: item.bg, color: item.color }}>
                <Icon size={22} />
              </div>
            </div>
          );
        })}
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <div>
            <h2 className={styles.sectionTitle}>Recent Poster Requests</h2>
            <p style={{ margin: '2px 0 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
              Track status updates, respond to designer questions, and download completed posters.
            </p>
          </div>
          <Link href="/requests" className={styles.sectionLink}>
            View All Requests <ArrowRight size={14} />
          </Link>
        </div>

        {recentRequests.length === 0 ? (
          <div className={styles.emptyState}>
            <p style={{ margin: '0 0 8px 0', fontWeight: 700, fontSize: 16, color: 'var(--text-primary)' }}>
              No poster requests submitted yet
            </p>
            <p style={{ margin: '0 0 18px 0', fontSize: 14 }}>
              Submit your first poster request in a few simple steps and our RIXA design team will
              take care of the rest.
            </p>
            <Link href="/requests/new" className="rixa-btn rixa-btn-primary">
              <FilePlus2 size={16} />
              Create New Poster Request
            </Link>
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Request ID</th>
                  <th>Poster / Event Title</th>
                  <th>Department</th>
                  <th>Request Date</th>
                  <th>Event Date</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {recentRequests.map((req) => (
                  <tr key={req.id}>
                    <td>
                      <strong style={{ color: 'var(--rixa-navy)', fontSize: 13 }}>
                        {req.requestNumber}
                      </strong>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        {req.posterTitle}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{req.category}</div>
                    </td>
                    <td>
                      <div style={{ fontSize: 13 }}>{req.department?.name || '—'}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {req.school?.name || ''}
                      </div>
                    </td>
                    <td style={{ fontSize: 13, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                      {formatDate(req.submittedAt)}
                    </td>
                    <td style={{ fontSize: 13, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                      {formatDate(req.eventDate)}
                    </td>
                    <td>
                      <StatusBadge status={req.status} />
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <Link
                        href={`/requests/${req.id}`}
                        className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                      >
                        <Eye size={14} />
                        View Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
