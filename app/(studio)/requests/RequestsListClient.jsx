'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Eye, FilePlus2, Search } from 'lucide-react';
import { REQUEST_STATUSES } from '@/lib/request-config';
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

export default function RequestsListClient({
  initialRequests = [],
  schools = [],
  title = 'My Poster Requests',
  subtitle = '',
  fixedStatus = '',
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(fixedStatus);
  const [schoolFilter, setSchoolFilter] = useState('');

  const filtered = useMemo(() => {
    return initialRequests.filter((req) => {
      if (fixedStatus && req.status !== fixedStatus) return false;
      if (!fixedStatus && statusFilter && req.status !== statusFilter) return false;
      if (schoolFilter && req.school?.id !== schoolFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = [
          req.requestNumber,
          req.posterTitle,
          req.category,
          req.department?.name,
          req.school?.name,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [initialRequests, fixedStatus, statusFilter, schoolFilter, search]);

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>{title}</h1>
          {subtitle && <p className={styles.pageSubtitle}>{subtitle}</p>}
        </div>
        <Link href="/requests/new" className="rixa-btn rixa-btn-creative">
          <FilePlus2 size={16} />
          Create New Poster Request
        </Link>
      </div>

      <div className={styles.toolbar}>
        <div style={{ flex: '1 1 240px', position: 'relative' }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              left: 12,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
            }}
          />
          <input
            type="search"
            className="rixa-input"
            style={{ paddingLeft: 36 }}
            placeholder="Search by Request ID, title, or department..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {!fixedStatus && (
          <select
            className="rixa-select"
            style={{ width: 200 }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            {REQUEST_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        )}

        {schools.length > 0 && (
          <select
            className="rixa-select"
            style={{ width: 220 }}
            value={schoolFilter}
            onChange={(e) => setSchoolFilter(e.target.value)}
          >
            <option value="">All Schools</option>
            {schools.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className={styles.emptyBox}>
          <p style={{ margin: '0 0 12px 0', fontWeight: 700, color: 'var(--text-primary)' }}>
            {fixedStatus === 'COMPLETED'
              ? 'No completed posters ready yet'
              : 'No matching poster requests found'}
          </p>
          <p style={{ margin: '0 0 18px 0', fontSize: 13.5 }}>
            {fixedStatus === 'COMPLETED'
              ? 'Completed designs uploaded by the RIXA team will appear here for download.'
              : 'Submit a new request or adjust your search filters.'}
          </p>
          <Link href="/requests/new" className="rixa-btn rixa-btn-primary">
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
                <th>Category</th>
                <th>Department</th>
                <th>Request Date</th>
                <th>Event Date</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((req) => (
                <tr key={req.id}>
                  <td>
                    <strong style={{ color: 'var(--rixa-navy)', fontSize: 13 }}>
                      {req.requestNumber}
                    </strong>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{req.posterTitle}</div>
                    {req.currentDeliverableVersion > 0 && (
                      <div style={{ fontSize: 11.5, color: 'var(--rixa-blue)', fontWeight: 600 }}>
                        Deliverable v{req.currentDeliverableVersion} available
                      </div>
                    )}
                  </td>
                  <td style={{ fontSize: 13 }}>{req.category}</td>
                  <td>
                    <div style={{ fontSize: 13 }}>{req.department?.name || '—'}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {req.school?.name || ''}
                    </div>
                  </td>
                  <td style={{ fontSize: 13, whiteSpace: 'nowrap' }}>
                    {formatDate(req.submittedAt)}
                  </td>
                  <td style={{ fontSize: 13, whiteSpace: 'nowrap' }}>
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
    </div>
  );
}
