'use client';

import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  Inbox,
  Paintbrush,
  RefreshCw,
} from 'lucide-react';
import StatusBadge from '@/components/StatusBadge';
import styles from '../studioPages.module.css';

function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function AdminDashboardClient({ counts, recentRequests = [] }) {
  const cards = [
    {
      label: 'Total Requests',
      value: counts.totalRequests,
      href: '/admin/requests',
      icon: ClipboardList,
      color: '#159BD0',
      bg: '#E3F4FC',
    },
    {
      label: 'New Requests',
      value: counts.newRequests,
      href: '/admin/requests?status=SUBMITTED',
      icon: Inbox,
      color: '#0B6F99',
      bg: '#E3F4FC',
    },
    {
      label: 'Under Review',
      value: counts.underReview,
      href: '/admin/requests?status=UNDER_REVIEW',
      icon: Clock,
      color: '#D97706',
      bg: '#FFFBEB',
    },
    {
      label: 'In Design',
      value: counts.inDesign,
      href: '/admin/requests?status=IN_DESIGN',
      icon: Paintbrush,
      color: '#1D4ED8',
      bg: '#EFF6FF',
    },
    {
      label: 'Revision Requests',
      value: counts.revisionRequests,
      href: '/admin/requests?status=REVISION_REQUESTED',
      icon: RefreshCw,
      color: '#DC2626',
      bg: '#FEF2F2',
    },
    {
      label: 'Completed Requests',
      value: counts.completedRequests,
      href: '/admin/requests?status=COMPLETED',
      icon: CheckCircle2,
      color: '#65A30D',
      bg: '#EFF8DF',
    },
  ];

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>RIXA Design Desk</h1>
          <p className={styles.pageSubtitle}>
            Manage incoming poster requests from college departments, assign designers, and deliver
            final posters.
          </p>
        </div>
        <Link href="/admin/requests" className="rixa-btn rixa-btn-primary">
          View All Requests
          <ArrowRight size={16} />
        </Link>
      </div>

      <div className={styles.grid3} style={{ marginBottom: 28 }}>
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.label}
              href={c.href}
              className="rixa-card"
              style={{
                padding: '18px 20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: '#FFFFFF',
              }}
            >
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>
                  {c.label}
                </div>
                <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--text-primary)', marginTop: 4 }}>
                  {c.value}
                </div>
              </div>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  background: c.bg,
                  color: c.color,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon size={21} />
              </div>
            </Link>
          );
        })}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Latest Incoming Requests</h2>
        <Link href="/admin/requests" style={{ fontSize: 13, fontWeight: 700, color: 'var(--rixa-blue)' }}>
          Open Request Queue →
        </Link>
      </div>

      {recentRequests.length === 0 ? (
        <div className={styles.emptyBox}>
          <p style={{ margin: 0, fontWeight: 600 }}>No poster requests have been submitted yet.</p>
        </div>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Request ID</th>
                <th>Requester</th>
                <th>Department</th>
                <th>Poster Title</th>
                <th>Category</th>
                <th>Submitted</th>
                <th>Assigned Designer</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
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
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>{req.requester?.name}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {req.requester?.role}
                    </div>
                  </td>
                  <td>
                    <div style={{ fontSize: 13 }}>{req.department?.name}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {req.school?.name}
                    </div>
                  </td>
                  <td style={{ fontWeight: 600 }}>{req.posterTitle}</td>
                  <td style={{ fontSize: 13 }}>{req.category}</td>
                  <td style={{ fontSize: 13, whiteSpace: 'nowrap' }}>{formatDate(req.submittedAt)}</td>
                  <td style={{ fontSize: 13 }}>
                    {req.assignedDesigner?.name || (
                      <span style={{ color: 'var(--text-muted)' }}>Unassigned</span>
                    )}
                  </td>
                  <td>
                    <StatusBadge status={req.status} />
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <Link
                      href={`/admin/requests/${req.id}`}
                      className="rixa-btn rixa-btn-primary rixa-btn-sm"
                    >
                      <Eye size={14} />
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
