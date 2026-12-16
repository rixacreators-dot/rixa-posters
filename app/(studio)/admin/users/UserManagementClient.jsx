'use client';

import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Edit2,
  KeyRound,
  Power,
  RefreshCw,
  Search,
  UserPlus,
  X,
} from 'lucide-react';
import styles from '../../studioPages.module.css';

const ROLES = [
  { value: 'STAFF', label: 'Staff' },
  { value: 'HOD', label: 'HOD' },
  { value: 'DEAN', label: 'Dean' },
  { value: 'ADMIN', label: 'RIXA Admin' },
];

const ROLE_LABELS = {
  STAFF: 'Staff',
  HOD: 'HOD',
  DEAN: 'Dean',
  ADMIN: 'RIXA Admin',
};

export default function UserManagementClient({
  initialUsers = [],
  schools = [],
  departments = [],
}) {
  const [users, setUsers] = useState(initialUsers);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');

  // Add New User modal/panel
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [role, setRole] = useState('STAFF');
  const [schoolId, setSchoolId] = useState(schools[0]?.id || '');
  const [departmentId, setDepartmentId] = useState('');
  const [designation, setDesignation] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [isRixaDesigner, setIsRixaDesigner] = useState(false);
  const [previewUsername, setPreviewUsername] = useState('');
  const [previewPassword, setPreviewPassword] = useState('');
  const [generatingCreds, setGeneratingCreds] = useState(false);
  const [creating, setCreating] = useState(false);

  // Edit User state
  const [editingUser, setEditingUser] = useState(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState('STAFF');
  const [editSchoolId, setEditSchoolId] = useState('');
  const [editDepartmentId, setEditDepartmentId] = useState('');
  const [editDesignation, setEditDesignation] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editDesigner, setEditDesigner] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  // One-time Credential Confirmation Panel (shown only right after create or password reset)
  const [credentialBanner, setCredentialBanner] = useState(null);
  const [copied, setCopied] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const addDepartments = useMemo(() => {
    if (!schoolId) return [];
    return departments.filter((d) => d.schoolId === schoolId);
  }, [departments, schoolId]);

  const editDepartments = useMemo(() => {
    if (!editSchoolId) return [];
    return departments.filter((d) => d.schoolId === editSchoolId);
  }, [departments, editSchoolId]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter && u.role !== roleFilter) return false;
      if (statusFilter === 'active' && !u.isActive) return false;
      if (statusFilter === 'inactive' && u.isActive) return false;
      if (deptFilter && u.departmentId !== deptFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = [
          u.name,
          u.username,
          u.email,
          u.department?.name,
          u.school?.name,
          u.role,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, roleFilter, statusFilter, deptFilter, search]);

  async function refreshUsers() {
    const res = await fetch('/api/admin/users');
    const data = await res.json();
    if (res.ok) setUsers(data.users || []);
  }

  async function handleGeneratePreview() {
    if (!name.trim()) {
      setError('Enter the user Full Name first to generate a username.');
      return;
    }
    setError('');
    setGeneratingCreds(true);
    try {
      const res = await fetch('/api/admin/users/generate-credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to generate credentials.');
        return;
      }
      setPreviewUsername(data.username);
      setPreviewPassword(data.temporaryPassword);
    } finally {
      setGeneratingCreds(false);
    }
  }

  async function handleCreateUser(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setCredentialBanner(null);

    if (role !== 'ADMIN' && (!schoolId || !departmentId)) {
      setError('Please select both School and Department for this user.');
      return;
    }

    setCreating(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          role,
          schoolId: schoolId || null,
          departmentId: schoolId ? departmentId || null : null,
          designation: designation.trim() || null,
          phone: phone.trim() || null,
          email: email.trim() || null,
          isRixaDesigner: role === 'ADMIN' ? true : isRixaDesigner,
          username: previewUsername || undefined,
          temporaryPassword: previewPassword || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to create user.');
        return;
      }

      setCredentialBanner({
        mode: 'created',
        ...data.generatedCredentials,
      });
      setCopied(false);
      setName('');
      setDesignation('');
      setPhone('');
      setEmail('');
      setPreviewUsername('');
      setPreviewPassword('');
      setShowAddForm(false);
      await refreshUsers();
    } finally {
      setCreating(false);
    }
  }

  function startEdit(u) {
    setEditingUser(u);
    setEditName(u.name || '');
    setEditRole(u.role || 'STAFF');
    setEditSchoolId(u.schoolId || '');
    setEditDepartmentId(u.departmentId || '');
    setEditDesignation(u.designation || '');
    setEditPhone(u.phone || '');
    setEditEmail(u.email || '');
    setEditDesigner(Boolean(u.isRixaDesigner));
    setError('');
    setSuccess('');
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    if (!editingUser) return;
    setError('');
    setSuccess('');
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/admin/users/${editingUser.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update',
          name: editName.trim(),
          role: editRole,
          schoolId: editSchoolId || null,
          departmentId: editSchoolId ? editDepartmentId || null : null,
          designation: editDesignation.trim() || null,
          phone: editPhone.trim() || null,
          email: editEmail.trim() || null,
          isRixaDesigner: editRole === 'ADMIN' ? true : editDesigner,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to update user.');
        return;
      }
      setEditingUser(null);
      setSuccess(`Updated user "${data.user.name}".`);
      await refreshUsers();
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleResetPassword(u) {
    if (
      !window.confirm(
        `Generate a new temporary password for "${u.name}" (${u.username || u.email || 'no username'})?`
      )
    ) {
      return;
    }
    setError('');
    setSuccess('');
    setCredentialBanner(null);

    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reset_password' }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to reset password.');
      return;
    }

    setCredentialBanner({
      mode: 'reset',
      ...data.generatedCredentials,
    });
    setCopied(false);
    await refreshUsers();
  }

  async function handleToggleActive(u) {
    setError('');
    setSuccess('');
    const res = await fetch(`/api/admin/users/${u.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update', isActive: !u.isActive }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to update account status.');
      return;
    }
    setSuccess(
      `${data.user.name} is now ${data.user.isActive ? 'active' : 'deactivated'}.`
    );
    await refreshUsers();
  }

  async function handleCopyCredentials() {
    if (!credentialBanner) return;
    const text = [
      'RIXA Posters Login Credentials',
      `Full Name: ${credentialBanner.name}`,
      `Username: ${credentialBanner.username}`,
      `Temporary Password: ${credentialBanner.temporaryPassword}`,
      `Role: ${ROLE_LABELS[credentialBanner.role] || credentialBanner.role}`,
      credentialBanner.departmentName ? `Department: ${credentialBanner.departmentName}` : '',
      'Note: Please change this temporary password after your first sign-in.',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setError('Unable to copy automatically. Please copy the credentials manually.');
    }
  }

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>User Management</h1>
          <p className={styles.pageSubtitle}>
            Create Staff, HOD, Dean, and RIXA Admin accounts with generated usernames and temporary
            passwords. All requester roles submit directly with no approval hierarchy.
          </p>
        </div>
        <button
          type="button"
          className="rixa-btn rixa-btn-creative"
          onClick={() => {
            setShowAddForm((v) => !v);
            setError('');
          }}
        >
          {showAddForm ? <X size={16} /> : <UserPlus size={16} />}
          {showAddForm ? 'Close Add User Form' : 'Add New User'}
        </button>
      </div>

      {error && <div className={styles.alertError}>{error}</div>}
      {success && <div className={styles.alertSuccess}>{success}</div>}

      {credentialBanner && (
        <div
          className={styles.panel}
          style={{
            marginBottom: 24,
            borderColor: '#159BD0',
            background: '#F4FAFE',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              marginBottom: 14,
            }}
          >
            <div>
              <h2 className={styles.panelTitle} style={{ margin: 0, color: '#0B2239' }}>
                {credentialBanner.mode === 'reset'
                  ? 'Temporary Password Reset Successfully'
                  : 'User Account Created — Share Login Credentials'}
              </h2>
              <p style={{ margin: '4px 0 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
                Save or copy these credentials now. The temporary password cannot be retrieved again
                after closing this panel.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="rixa-btn rixa-btn-primary rixa-btn-sm"
                onClick={handleCopyCredentials}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Copied!' : 'Copy Credentials'}
              </button>
              <button
                type="button"
                className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                onClick={() => setCredentialBanner(null)}
                aria-label="Dismiss credential panel"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: 12,
              padding: 14,
              background: '#FFFFFF',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-color)',
            }}
          >
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
                FULL NAME
              </div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{credentialBanner.name}</div>
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
                USERNAME
              </div>
              <div style={{ fontWeight: 800, fontSize: 14, color: '#0B6F99', fontFamily: 'monospace' }}>
                {credentialBanner.username}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
                TEMPORARY PASSWORD
              </div>
              <div style={{ fontWeight: 800, fontSize: 14, color: '#C2490A', fontFamily: 'monospace' }}>
                {credentialBanner.temporaryPassword}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
                ASSIGNED ROLE
              </div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>
                {ROLE_LABELS[credentialBanner.role] || credentialBanner.role}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
                DEPARTMENT
              </div>
              <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                {credentialBanner.departmentName || '—'}
              </div>
            </div>
          </div>
        </div>
      )}

      {showAddForm && (
        <div className={styles.panel} style={{ marginBottom: 24 }}>
          <h2 className={styles.panelTitle}>Add New User Account</h2>
          <form onSubmit={handleCreateUser} className={styles.formStack}>
            <div className={styles.grid3}>
              <div>
                <label className="rixa-label" htmlFor="addFullName">
                  Full Name *
                </label>
                <input
                  id="addFullName"
                  required
                  className="rixa-input"
                  placeholder="e.g. Subhaharini S"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setPreviewUsername('');
                    setPreviewPassword('');
                  }}
                />
              </div>

              <div>
                <label className="rixa-label" htmlFor="addRole">
                  Role *
                </label>
                <select
                  id="addRole"
                  className="rixa-select"
                  value={role}
                  onChange={(e) => {
                    setRole(e.target.value);
                    setPreviewUsername('');
                    setPreviewPassword('');
                  }}
                >
                  {ROLES.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="rixa-label" htmlFor="addDesignation">
                  Designation (Optional)
                </label>
                <input
                  id="addDesignation"
                  className="rixa-input"
                  placeholder="e.g. Assistant Professor"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                />
              </div>

              <div>
                <label className="rixa-label" htmlFor="addSchool">
                  School {role !== 'ADMIN' ? '*' : '(Optional)'}
                </label>
                <select
                  id="addSchool"
                  required={role !== 'ADMIN'}
                  className="rixa-select"
                  value={schoolId}
                  onChange={(e) => {
                    setSchoolId(e.target.value);
                    setDepartmentId('');
                  }}
                >
                  <option value="">Select School</option>
                  {schools.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="rixa-label" htmlFor="addDept">
                  Department {role !== 'ADMIN' ? '*' : '(Optional)'}
                </label>
                <select
                  id="addDept"
                  required={role !== 'ADMIN'}
                  className="rixa-select"
                  value={departmentId}
                  disabled={!schoolId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                >
                  <option value="">
                    {schoolId ? 'Select Department' : 'Select a School first'}
                  </option>
                  {addDepartments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="rixa-label" htmlFor="addPhone">
                  Contact Number (Optional)
                </label>
                <input
                  id="addPhone"
                  className="rixa-input"
                  placeholder="e.g. 9876543210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>

            <div className={styles.grid2}>
              <div>
                <label className="rixa-label" htmlFor="addEmail">
                  Email Address (Optional, for notifications)
                </label>
                <input
                  id="addEmail"
                  type="email"
                  className="rixa-input"
                  placeholder="Optional email for status updates"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: 10 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={role === 'ADMIN' ? true : isRixaDesigner}
                    disabled={role === 'ADMIN'}
                    onChange={(e) => setIsRixaDesigner(e.target.checked)}
                  />
                  <span>Include in RIXA Designer assignment list</span>
                </label>
              </div>
            </div>

            <div
              style={{
                padding: 14,
                background: '#FAFBFD',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-sm)',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <div style={{ fontSize: 13.5 }}>
                {previewUsername ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18 }}>
                    <span>
                      <strong>Username:</strong>{' '}
                      <code style={{ fontWeight: 700, color: '#0B6F99' }}>{previewUsername}</code>
                    </span>
                    <span>
                      <strong>Temporary Password:</strong>{' '}
                      <code style={{ fontWeight: 700, color: '#C2490A' }}>{previewPassword}</code>
                    </span>
                  </div>
                ) : (
                  <span style={{ color: 'var(--text-secondary)' }}>
                    A unique username and secure temporary password will be generated automatically
                    on creation, or click Regenerate Credentials to preview first.
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={generatingCreds}
                onClick={handleGeneratePreview}
                className="rixa-btn rixa-btn-secondary rixa-btn-sm"
              >
                <RefreshCw size={14} />
                {generatingCreds ? 'Generating...' : 'Regenerate Credentials'}
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                className="rixa-btn rixa-btn-secondary"
                onClick={() => setShowAddForm(false)}
              >
                Cancel
              </button>
              <button type="submit" disabled={creating} className="rixa-btn rixa-btn-primary">
                <UserPlus size={16} />
                {creating ? 'Creating Account...' : 'Create User & Generate Credentials'}
              </button>
            </div>
          </form>
        </div>
      )}

      {editingUser && (
        <div className={styles.panel} style={{ marginBottom: 24, borderColor: '#F36C21' }}>
          <h2 className={styles.panelTitle}>Edit User — {editingUser.name}</h2>
          <form onSubmit={handleSaveEdit} className={styles.formStack}>
            <div className={styles.grid3}>
              <div>
                <label className="rixa-label">Full Name *</label>
                <input
                  required
                  className="rixa-input"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                />
              </div>
              <div>
                <label className="rixa-label">Role</label>
                <select
                  className="rixa-select"
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value)}
                >
                  {ROLES.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="rixa-label">Designation</label>
                <input
                  className="rixa-input"
                  value={editDesignation}
                  onChange={(e) => setEditDesignation(e.target.value)}
                />
              </div>
              <div>
                <label className="rixa-label">School</label>
                <select
                  className="rixa-select"
                  value={editSchoolId}
                  onChange={(e) => {
                    setEditSchoolId(e.target.value);
                    setEditDepartmentId('');
                  }}
                >
                  <option value="">Unassigned</option>
                  {schools.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="rixa-label">Department</label>
                <select
                  className="rixa-select"
                  value={editDepartmentId}
                  disabled={!editSchoolId}
                  onChange={(e) => setEditDepartmentId(e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {editDepartments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="rixa-label">Contact Number</label>
                <input
                  className="rixa-input"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                />
              </div>
            </div>

            <div className={styles.grid2}>
              <div>
                <label className="rixa-label">Email (Optional)</label>
                <input
                  type="email"
                  className="rixa-input"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: 10 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={editRole === 'ADMIN' ? true : editDesigner}
                    disabled={editRole === 'ADMIN'}
                    onChange={(e) => setEditDesigner(e.target.checked)}
                  />
                  <span>RIXA Designer</span>
                </label>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                className="rixa-btn rixa-btn-secondary"
                onClick={() => setEditingUser(null)}
              >
                Cancel
              </button>
              <button type="submit" disabled={savingEdit} className="rixa-btn rixa-btn-primary">
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className={styles.toolbar}>
        <div style={{ flex: '2 1 240px', position: 'relative' }}>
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
            placeholder="Search by name, username, department, or role..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="rixa-select"
          style={{ width: 150 }}
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
        >
          <option value="">All Roles</option>
          {ROLES.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>

        <select
          className="rixa-select"
          style={{ width: 210 }}
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>

        <select
          className="rixa-select"
          style={{ width: 150 }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>User &amp; Username</th>
              <th>Role</th>
              <th>School / Department</th>
              <th>Contact</th>
              <th>Requests</th>
              <th>Status</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 28 }}>
                  No users match your search or filters.
                </td>
              </tr>
            ) : (
              filteredUsers.map((u) => (
                <tr key={u.id}>
                  <td>
                    <strong>{u.name}</strong>
                    <div style={{ fontSize: 12, color: '#0B6F99', fontFamily: 'monospace' }}>
                      {u.username || 'No username yet (click Reset Password)'}
                    </div>
                    {u.mustChangePassword && (
                      <span
                        className="rixa-badge rixa-badge-orange"
                        style={{ marginTop: 4, fontSize: 11 }}
                      >
                        Temp Password Pending
                      </span>
                    )}
                  </td>
                  <td>
                    <span
                      className={`rixa-badge ${
                        u.role === 'ADMIN' ? 'rixa-badge-blue' : 'rixa-badge-neutral'
                      }`}
                    >
                      {ROLE_LABELS[u.role] || u.role}
                    </span>
                  </td>
                  <td style={{ fontSize: 13 }}>
                    <div>{u.department?.name || '—'}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {u.school?.name || ''}
                    </div>
                  </td>
                  <td style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    <div>{u.designation || '—'}</div>
                    <div>{u.phone || u.email || ''}</div>
                  </td>
                  <td style={{ fontSize: 13 }}>{u._count?.submittedRequests || 0}</td>
                  <td>
                    <span
                      className={`rixa-badge ${
                        u.isActive ? 'rixa-badge-green' : 'rixa-badge-danger'
                      }`}
                    >
                      {u.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <div style={{ display: 'inline-flex', gap: 6 }}>
                      <button
                        type="button"
                        className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                        onClick={() => startEdit(u)}
                        title="Edit user"
                      >
                        <Edit2 size={14} />
                      </button>
                      <button
                        type="button"
                        className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                        onClick={() => handleResetPassword(u)}
                        title="Reset temporary password"
                      >
                        <KeyRound size={14} />
                      </button>
                      <button
                        type="button"
                        className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                        onClick={() => handleToggleActive(u)}
                        title={u.isActive ? 'Deactivate account' : 'Activate account'}
                      >
                        <Power size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
