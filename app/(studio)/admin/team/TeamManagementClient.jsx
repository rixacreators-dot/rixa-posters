'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Power, UserCog, Users } from 'lucide-react';
import styles from '../../studioPages.module.css';

export default function TeamManagementClient({ initialMembers = [] }) {
  const [members, setMembers] = useState(initialMembers);
  const [error, setError] = useState('');

  async function refreshMembers() {
    const res = await fetch('/api/admin/users?designersOnly=true');
    const data = await res.json();
    if (res.ok) setMembers(data.users || []);
  }

  async function toggleDesigner(m) {
    setError('');
    const res = await fetch(`/api/admin/users/${m.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isRixaDesigner: !m.isRixaDesigner }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || 'Failed to update designer status.');
      return;
    }
    refreshMembers();
  }

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>RIXA Team Management</h1>
          <p className={styles.pageSubtitle}>
            View active RIXA design team members and admins available for poster request assignment.
          </p>
        </div>
        <Link href="/admin/users" className="rixa-btn rixa-btn-primary">
          <UserCog size={16} />
          Manage All Users &amp; Credentials
        </Link>
      </div>

      {error && <div className={styles.alertError}>{error}</div>}

      {members.length === 0 ? (
        <div className={styles.emptyBox}>
          <Users size={28} style={{ color: 'var(--text-muted)', marginBottom: 8 }} />
          <p style={{ margin: '0 0 12px 0' }}>No RIXA designers configured yet.</p>
          <Link href="/admin/users" className="rixa-btn rixa-btn-primary">
            Add Team Member in User Management
          </Link>
        </div>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Designer / Admin</th>
                <th>Username</th>
                <th>Role</th>
                <th>Assigned Requests</th>
                <th>Designer Pool</th>
                <th style={{ textAlign: 'right' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id}>
                  <td>
                    <strong>{m.name}</strong>
                    {m.designation && (
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        {m.designation}
                      </div>
                    )}
                  </td>
                  <td style={{ fontFamily: 'monospace', fontSize: 13 }}>{m.username || '—'}</td>
                  <td>
                    <span className="rixa-badge rixa-badge-blue">{m.role}</span>
                  </td>
                  <td>{m._count?.assignedRequests || 0}</td>
                  <td>
                    <span
                      className={`rixa-badge ${
                        m.isRixaDesigner ? 'rixa-badge-green' : 'rixa-badge-neutral'
                      }`}
                    >
                      {m.isRixaDesigner ? 'Available' : 'Excluded'}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      type="button"
                      className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                      onClick={() => toggleDesigner(m)}
                      title="Toggle designer assignment availability"
                    >
                      <Power size={14} />
                    </button>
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
