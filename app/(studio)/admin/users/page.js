'use client';

import { useEffect, useState } from 'react';
import { KeyRound, Power, UserPlus } from 'lucide-react';
import styles from '../../studioPages.module.css';

const ROLES = ['STAFF', 'HOD', 'DEAN', 'ADMIN'];

export default function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [schools, setSchools] = useState([]);
  const [departments, setDepartments] = useState([]);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('STAFF');
  const [schoolId, setSchoolId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function loadUsers() {
    const [uRes, sRes] = await Promise.all([
      fetch('/api/admin/users'),
      fetch('/api/schools'),
    ]);
    const [uData, sData] = await Promise.all([uRes.json(), sRes.json()]);
    if (uRes.ok) setUsers(uData.users || []);
    if (sRes.ok) setSchools(sData.schools || []);
  }

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch('/api/admin/users').then((r) => r.json()),
      fetch('/api/schools').then((r) => r.json()),
    ])
      .then(([uData, sData]) => {
        if (cancelled) return;
        setUsers(uData.users || []);
        setSchools(sData.schools || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!schoolId) return;
    let cancelled = false;
    fetch(`/api/departments?schoolId=${schoolId}`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) setDepartments(d.departments || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [schoolId]);

  async function handleCreateUser(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    const res = await fetch('/api/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        email,
        password,
        role,
        schoolId: schoolId || null,
        departmentId: departmentId || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to create user.');
      return;
    }
    setName('');
    setEmail('');
    setPassword('');
    setSuccess(`Created account for ${data.user.email} (${data.user.role}).`);
    loadUsers();
  }

  async function handleRoleChange(userId, newRole) {
    await fetch(`/api/admin/users/${userId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: newRole }),
    });
    loadUsers();
  }

  async function handleToggleActive(u) {
    setError('');
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !u.isActive }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to update status.');
      return;
    }
    loadUsers();
  }

  async function handleResetPassword(u) {
    const newPassword = window.prompt(`Enter new password (min 8 chars) for ${u.email}:`);
    if (!newPassword || newPassword.length < 8) return;
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newPassword }),
    });
    if (res.ok) {
      setSuccess(`Password reset for ${u.email}.`);
    }
  }

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>User Management</h1>
          <p className={styles.pageSubtitle}>
            Manage Staff, HOD, Dean, and Admin (RIXA) login accounts. Roles are for login
            identification only without approval hierarchies.
          </p>
        </div>
      </div>

      {error && <div className={styles.alertError}>{error}</div>}
      {success && <div className={styles.alertSuccess}>{success}</div>}

      <div className={styles.splitLayout}>
        <div className={styles.panel}>
          <h2 className={styles.panelTitle}>
            <UserPlus size={16} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
            Create Institutional Account
          </h2>
          <form onSubmit={handleCreateUser} className={styles.formStack}>
            <div>
              <label className="rixa-label">Full Name</label>
              <input
                required
                className="rixa-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <label className="rixa-label">Email Address</label>
              <input
                required
                type="email"
                className="rixa-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="rixa-label">Initial Password (min 8 chars)</label>
              <input
                required
                type="password"
                minLength={8}
                className="rixa-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div>
              <label className="rixa-label">Login Role</label>
              <select className="rixa-select" value={role} onChange={(e) => setRole(e.target.value)}>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="rixa-label">School (Optional)</label>
              <select
                className="rixa-select"
                value={schoolId}
                onChange={(e) => {
                  setDepartmentId('');
                  if (!e.target.value) setDepartments([]);
                  setSchoolId(e.target.value);
                }}
              >
                <option value="">All / Unassigned</option>
                {schools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="rixa-label">Department (Optional)</label>
              <select
                className="rixa-select"
                value={departmentId}
                disabled={!schoolId}
                onChange={(e) => setDepartmentId(e.target.value)}
              >
                <option value="">All / Unassigned</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className="rixa-btn rixa-btn-primary">
              Create User
            </button>
          </form>
        </div>

        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>School / Dept</th>
                <th>Posters</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <strong>{u.name}</strong>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{u.email}</div>
                  </td>
                  <td>
                    <select
                      className="rixa-select"
                      style={{ width: 115, padding: '6px 8px', fontSize: 12 }}
                      value={u.role}
                      onChange={(e) => handleRoleChange(u.id, e.target.value)}
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    {u.school?.name || '—'}
                    {u.department?.name ? ` / ${u.department.name}` : ''}
                  </td>
                  <td>{u._count?.posters || 0}</td>
                  <td>
                    <span className={`rixa-badge ${u.isActive ? 'rixa-badge-green' : 'rixa-badge-danger'}`}>
                      {u.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                        onClick={() => handleResetPassword(u)}
                        title="Reset password"
                      >
                        <KeyRound size={14} />
                      </button>
                      <button
                        type="button"
                        className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                        onClick={() => handleToggleActive(u)}
                        title={u.isActive ? 'Deactivate' : 'Activate'}
                      >
                        <Power size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
