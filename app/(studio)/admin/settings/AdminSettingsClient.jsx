'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Cloud,
  Database,
  Edit2,
  GitBranch,
  Mail,
  Plus,
  Power,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import styles from '../../studioPages.module.css';

function StatusPill({ configured, connected, tested }) {
  if (!configured) {
    return <span className="rixa-badge rixa-badge-neutral">Not Configured</span>;
  }
  if (!tested) {
    return <span className="rixa-badge rixa-badge-blue">Configured</span>;
  }
  return connected ? (
    <span className="rixa-badge rixa-badge-green">
      <CheckCircle2 size={12} /> Connected
    </span>
  ) : (
    <span className="rixa-badge rixa-badge-danger">
      <AlertTriangle size={12} /> Connection Failed
    </span>
  );
}

export default function AdminSettingsClient({
  initialSchools = [],
  initialDepartments = [],
  initialConfigs = {},
  envStatus,
}) {
  const [tab, setTab] = useState('org'); // 'org' | 'access' | 'system'
  const [schools, setSchools] = useState(initialSchools);
  const [departments, setDepartments] = useState(initialDepartments);

  // School form
  const [schoolName, setSchoolName] = useState('');
  const [schoolCode, setSchoolCode] = useState('');
  const [editingSchoolId, setEditingSchoolId] = useState(null);
  const [editSchoolName, setEditSchoolName] = useState('');
  const [editSchoolCode, setEditSchoolCode] = useState('');

  // Department form
  const [deptSchoolId, setDeptSchoolId] = useState(initialSchools[0]?.id || '');
  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [editingDeptId, setEditingDeptId] = useState(null);
  const [editDeptName, setEditDeptName] = useState('');
  const [editDeptSchoolId, setEditDeptSchoolId] = useState('');

  // Access Policy
  const [allowedDomainsText, setAllowedDomainsText] = useState(
    Array.isArray(initialConfigs.allowedEmailDomains)
      ? initialConfigs.allowedEmailDomains.join(', ')
      : ''
  );
  const [allowedEmailsText, setAllowedEmailsText] = useState(
    Array.isArray(initialConfigs.allowedEmails) ? initialConfigs.allowedEmails.join(', ') : ''
  );
  const [defaultRole, setDefaultRole] = useState(initialConfigs.defaultUserRole || 'STAFF');
  const [emailNotificationsEnabled, setEmailNotificationsEnabled] = useState(
    initialConfigs.portalSettings?.emailNotificationsEnabled !== false
  );
  const [savingPolicy, setSavingPolicy] = useState(false);

  // Live diagnostics
  const [diagnostics, setDiagnostics] = useState(null);
  const [testingSystem, setTestingSystem] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function refreshOrgData() {
    const [sRes, dRes] = await Promise.all([
      fetch('/api/schools?includeInactive=true'),
      fetch('/api/departments?includeInactive=true'),
    ]);
    const [sData, dData] = await Promise.all([sRes.json(), dRes.json()]);
    if (sRes.ok) {
      const list = sData.schools || [];
      setSchools(list);
      if (!deptSchoolId && list[0]) setDeptSchoolId(list[0].id);
    }
    if (dRes.ok) setDepartments(dData.departments || []);
  }

  async function handleCreateSchool(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    const res = await fetch('/api/schools', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: schoolName, code: schoolCode || null }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to add school.');
      return;
    }
    setSchoolName('');
    setSchoolCode('');
    setSuccess(`Added school "${data.school.name}".`);
    refreshOrgData();
  }

  async function handleSaveSchool(id) {
    setError('');
    const res = await fetch(`/api/schools/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: editSchoolName, code: editSchoolCode || null }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to update school.');
      return;
    }
    setEditingSchoolId(null);
    refreshOrgData();
  }

  async function handleToggleSchool(school) {
    await fetch(`/api/schools/${school.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !school.isActive }),
    });
    refreshOrgData();
  }

  async function handleDeleteSchool(school) {
    if (!window.confirm(`Delete "${school.name}"?`)) return;
    setError('');
    const res = await fetch(`/api/schools/${school.id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Unable to delete school.');
      return;
    }
    refreshOrgData();
  }

  async function handleCreateDepartment(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    const res = await fetch('/api/departments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: deptName,
        code: deptCode || null,
        schoolId: deptSchoolId,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to add department.');
      return;
    }
    setDeptName('');
    setDeptCode('');
    setSuccess(`Added department "${data.department.name}".`);
    refreshOrgData();
  }

  async function handleSaveDepartment(id) {
    setError('');
    const res = await fetch(`/api/departments/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: editDeptName, schoolId: editDeptSchoolId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to update department.');
      return;
    }
    setEditingDeptId(null);
    refreshOrgData();
  }

  async function handleToggleDepartment(dept) {
    await fetch(`/api/departments/${dept.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !dept.isActive }),
    });
    refreshOrgData();
  }

  async function handleDeleteDepartment(dept) {
    if (!window.confirm(`Delete "${dept.name}"?`)) return;
    setError('');
    const res = await fetch(`/api/departments/${dept.id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Unable to delete department.');
      return;
    }
    refreshOrgData();
  }

  async function handleSaveAccessPolicy(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSavingPolicy(true);

    const domains = allowedDomainsText
      .split(',')
      .map((s) => s.trim().toLowerCase().replace(/^@/, ''))
      .filter(Boolean);
    const emails = allowedEmailsText
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    try {
      await Promise.all([
        fetch('/api/admin/configuration', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: 'allowedEmailDomains', value: domains }),
        }),
        fetch('/api/admin/configuration', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: 'allowedEmails', value: emails }),
        }),
        fetch('/api/admin/configuration', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: 'defaultUserRole', value: defaultRole }),
        }),
        fetch('/api/admin/configuration', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            key: 'portalSettings',
            value: {
              ...(initialConfigs.portalSettings || {}),
              emailNotificationsEnabled,
            },
          }),
        }),
      ]);
      setSuccess('Portal access and notification settings saved.');
    } catch {
      setError('Failed to save settings.');
    } finally {
      setSavingPolicy(false);
    }
  }

  async function runDiagnostics() {
    setTestingSystem(true);
    try {
      const res = await fetch('/api/admin/configuration?live=true');
      const data = await res.json();
      if (res.ok && data.diagnostics) setDiagnostics(data.diagnostics);
    } finally {
      setTestingSystem(false);
    }
  }

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Portal Settings</h1>
          <p className={styles.pageSubtitle}>
            Manage institutional schools and departments, Microsoft 365 access rules, and storage
            health.
          </p>
        </div>
      </div>

      <div className={styles.toolbar} style={{ gap: 8 }}>
        <button
          type="button"
          className={`rixa-btn rixa-btn-sm ${tab === 'org' ? 'rixa-btn-primary' : 'rixa-btn-secondary'}`}
          onClick={() => setTab('org')}
        >
          <Building2 size={15} />
          Schools &amp; Departments
        </button>
        <button
          type="button"
          className={`rixa-btn rixa-btn-sm ${tab === 'access' ? 'rixa-btn-primary' : 'rixa-btn-secondary'}`}
          onClick={() => setTab('access')}
        >
          <ShieldCheck size={15} />
          Microsoft Access &amp; Notifications
        </button>
        <button
          type="button"
          className={`rixa-btn rixa-btn-sm ${tab === 'system' ? 'rixa-btn-primary' : 'rixa-btn-secondary'}`}
          onClick={() => setTab('system')}
        >
          <Database size={15} />
          System &amp; Storage Health
        </button>
      </div>

      {error && <div className={styles.alertError}>{error}</div>}
      {success && <div className={styles.alertSuccess}>{success}</div>}

      {tab === 'org' && (
        <div className={styles.formStack} style={{ gap: 24 }}>
          <div className={styles.splitLayout}>
            <div className={styles.panel}>
              <h2 className={styles.panelTitle}>
                <Plus size={16} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
                Add School
              </h2>
              <form onSubmit={handleCreateSchool} className={styles.formStack}>
                <div>
                  <label className="rixa-label">School Name *</label>
                  <input
                    required
                    className="rixa-input"
                    placeholder="e.g. School of Quantum Science"
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="rixa-label">Short Code (Optional)</label>
                  <input
                    className="rixa-input"
                    placeholder="e.g. SQS"
                    value={schoolCode}
                    onChange={(e) => setSchoolCode(e.target.value)}
                  />
                </div>
                <button type="submit" className="rixa-btn rixa-btn-primary">
                  <Building2 size={15} />
                  Create School
                </button>
              </form>
            </div>

            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>School</th>
                    <th>Departments</th>
                    <th>Requests</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {schools.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ color: 'var(--text-muted)' }}>
                        No schools added yet. Add your institution&apos;s schools on the left.
                      </td>
                    </tr>
                  ) : (
                    schools.map((school) => (
                      <tr key={school.id}>
                        <td>
                          {editingSchoolId === school.id ? (
                            <div style={{ display: 'flex', gap: 6 }}>
                              <input
                                className="rixa-input"
                                value={editSchoolName}
                                onChange={(e) => setEditSchoolName(e.target.value)}
                              />
                              <input
                                className="rixa-input"
                                style={{ width: 80 }}
                                value={editSchoolCode}
                                onChange={(e) => setEditSchoolCode(e.target.value)}
                              />
                            </div>
                          ) : (
                            <div>
                              <strong>{school.name}</strong>
                              {school.code && (
                                <span className="rixa-badge rixa-badge-neutral" style={{ marginLeft: 8 }}>
                                  {school.code}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td>{school._count?.departments || 0}</td>
                        <td>{school._count?.requests || 0}</td>
                        <td>
                          <span className={`rixa-badge ${school.isActive ? 'rixa-badge-green' : 'rixa-badge-neutral'}`}>
                            {school.isActive ? 'Active' : 'Disabled'}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            {editingSchoolId === school.id ? (
                              <>
                                <button type="button" className="rixa-btn rixa-btn-success rixa-btn-sm" onClick={() => handleSaveSchool(school.id)}>
                                  <Check size={14} />
                                </button>
                                <button type="button" className="rixa-btn rixa-btn-secondary rixa-btn-sm" onClick={() => setEditingSchoolId(null)}>
                                  <X size={14} />
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                                  onClick={() => {
                                    setEditingSchoolId(school.id);
                                    setEditSchoolName(school.name);
                                    setEditSchoolCode(school.code || '');
                                  }}
                                >
                                  <Edit2 size={14} />
                                </button>
                                <button type="button" className="rixa-btn rixa-btn-secondary rixa-btn-sm" onClick={() => handleToggleSchool(school)}>
                                  <Power size={14} />
                                </button>
                                <button type="button" className="rixa-btn rixa-btn-danger rixa-btn-sm" onClick={() => handleDeleteSchool(school)}>
                                  <Trash2 size={14} />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className={styles.splitLayout}>
            <div className={styles.panel}>
              <h2 className={styles.panelTitle}>
                <GitBranch size={16} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
                Add Department
              </h2>
              <form onSubmit={handleCreateDepartment} className={styles.formStack}>
                <div>
                  <label className="rixa-label">Parent School *</label>
                  <select
                    required
                    className="rixa-select"
                    value={deptSchoolId}
                    onChange={(e) => setDeptSchoolId(e.target.value)}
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
                  <label className="rixa-label">Department Name *</label>
                  <input
                    required
                    className="rixa-input"
                    placeholder="e.g. Department of Computer Science"
                    value={deptName}
                    onChange={(e) => setDeptName(e.target.value)}
                  />
                </div>
                <div>
                  <label className="rixa-label">Short Code (Optional)</label>
                  <input
                    className="rixa-input"
                    placeholder="e.g. CS"
                    value={deptCode}
                    onChange={(e) => setDeptCode(e.target.value)}
                  />
                </div>
                <button type="submit" disabled={!deptSchoolId} className="rixa-btn rixa-btn-primary">
                  Create Department
                </button>
              </form>
            </div>

            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Department</th>
                    <th>School</th>
                    <th>Requests</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {departments.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ color: 'var(--text-muted)' }}>
                        No departments added yet.
                      </td>
                    </tr>
                  ) : (
                    departments.map((dept) => (
                      <tr key={dept.id}>
                        <td>
                          {editingDeptId === dept.id ? (
                            <input
                              className="rixa-input"
                              value={editDeptName}
                              onChange={(e) => setEditDeptName(e.target.value)}
                            />
                          ) : (
                            <strong>{dept.name}</strong>
                          )}
                        </td>
                        <td>
                          {editingDeptId === dept.id ? (
                            <select
                              className="rixa-select"
                              value={editDeptSchoolId}
                              onChange={(e) => setEditDeptSchoolId(e.target.value)}
                            >
                              {schools.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            dept.school?.name
                          )}
                        </td>
                        <td>{dept._count?.requests || 0}</td>
                        <td>
                          <span className={`rixa-badge ${dept.isActive ? 'rixa-badge-green' : 'rixa-badge-neutral'}`}>
                            {dept.isActive ? 'Active' : 'Disabled'}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            {editingDeptId === dept.id ? (
                              <>
                                <button type="button" className="rixa-btn rixa-btn-success rixa-btn-sm" onClick={() => handleSaveDepartment(dept.id)}>
                                  <Check size={14} />
                                </button>
                                <button type="button" className="rixa-btn rixa-btn-secondary rixa-btn-sm" onClick={() => setEditingDeptId(null)}>
                                  <X size={14} />
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                                  onClick={() => {
                                    setEditingDeptId(dept.id);
                                    setEditDeptName(dept.name);
                                    setEditDeptSchoolId(dept.schoolId);
                                  }}
                                >
                                  <Edit2 size={14} />
                                </button>
                                <button type="button" className="rixa-btn rixa-btn-secondary rixa-btn-sm" onClick={() => handleToggleDepartment(dept)}>
                                  <Power size={14} />
                                </button>
                                <button type="button" className="rixa-btn rixa-btn-danger rixa-btn-sm" onClick={() => handleDeleteDepartment(dept)}>
                                  <Trash2 size={14} />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'access' && (
        <form onSubmit={handleSaveAccessPolicy} className={styles.panel} style={{ maxWidth: 720 }}>
          <h2 className={styles.panelTitle}>Microsoft 365 Access Restrictions &amp; Notifications</h2>
          <div className={styles.formStack}>
            <div>
              <label className="rixa-label" htmlFor="allowedDomains">
                Approved College Email Domains (comma-separated)
              </label>
              <input
                id="allowedDomains"
                className="rixa-input"
                placeholder="e.g. rixa.edu, college.edu"
                value={allowedDomainsText}
                onChange={(e) => setAllowedDomainsText(e.target.value)}
              />
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                Leave blank (and ensure ALLOWED_EMAIL_DOMAINS env is unset) to allow any account
                within your configured Microsoft Entra ID tenant.
              </div>
            </div>

            <div>
              <label className="rixa-label" htmlFor="allowedEmails">
                Additional Approved Microsoft Email Accounts (comma-separated)
              </label>
              <textarea
                id="allowedEmails"
                rows={3}
                className="rixa-textarea"
                placeholder="e.g. guest.speaker@outlook.com, external.designer@microsoft.com"
                value={allowedEmailsText}
                onChange={(e) => setAllowedEmailsText(e.target.value)}
              />
            </div>

            <div>
              <label className="rixa-label" htmlFor="defaultRole">
                Default Role for New Microsoft Users
              </label>
              <select
                id="defaultRole"
                className="rixa-select"
                value={defaultRole}
                onChange={(e) => setDefaultRole(e.target.value)}
              >
                <option value="STAFF">Staff</option>
                <option value="HOD">HOD</option>
                <option value="DEAN">Dean</option>
              </select>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={emailNotificationsEnabled}
                onChange={(e) => setEmailNotificationsEnabled(e.target.checked)}
              />
              <span>Send email notifications on submission, info requests, completion, and revisions (when SMTP is configured)</span>
            </label>

            <div>
              <button type="submit" disabled={savingPolicy} className="rixa-btn rixa-btn-primary">
                <Save size={16} />
                {savingPolicy ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          </div>
        </form>
      )}

      {tab === 'system' && (
        <div>
          <div style={{ marginBottom: 16 }}>
            <button
              type="button"
              disabled={testingSystem}
              onClick={runDiagnostics}
              className="rixa-btn rixa-btn-primary"
            >
              <RefreshCw size={15} />
              {testingSystem ? 'Checking Services...' : 'Run Live Connection Tests'}
            </button>
          </div>

          <div className={styles.grid2}>
            <div className={styles.panel}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <strong style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Database size={18} color="#159BD0" /> PostgreSQL Database
                </strong>
                <StatusPill
                  configured={Boolean(envStatus?.database?.configured)}
                  connected={Boolean(diagnostics?.database?.connected)}
                  tested={Boolean(diagnostics)}
                />
              </div>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
                {diagnostics?.database?.message || 'Managed via Prisma ORM using DATABASE_URL.'}
              </p>
            </div>

            <div className={styles.panel}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <strong style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <ShieldCheck size={18} color="#159BD0" /> Authentication Mode
                </strong>
                <StatusPill
                  configured={Boolean(envStatus?.auth?.secretConfigured)}
                  connected={Boolean(envStatus?.auth?.secretConfigured)}
                  tested={Boolean(envStatus?.auth?.secretConfigured)}
                />
              </div>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
                Active Mode: <strong>Username &amp; Password (Admin-Managed)</strong>
                <br />
                Microsoft Entra ID Login:{' '}
                {envStatus?.auth?.microsoftEnabled ? 'Enabled' : 'Postponed (Disabled)'}
              </p>
            </div>

            <div className={styles.panel}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <strong style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Cloud size={18} color="#159BD0" /> File Storage ({envStatus?.storage?.provider})
                </strong>
                <StatusPill
                  configured={Boolean(envStatus?.storage?.configured)}
                  connected={Boolean(diagnostics?.storage?.connected)}
                  tested={Boolean(diagnostics)}
                />
              </div>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
                {diagnostics?.storage?.message ||
                  (envStatus?.storage?.cloudinaryConfigured
                    ? `Cloudinary authenticated storage (${envStatus?.storage?.cloudName})`
                    : 'Configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.')}
              </p>
            </div>

            <div className={styles.panel}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <strong style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Mail size={18} color="#159BD0" /> SMTP Email Notifications
                </strong>
                <StatusPill
                  configured={Boolean(envStatus?.email?.configured)}
                  connected={Boolean(envStatus?.email?.configured)}
                  tested={Boolean(envStatus?.email?.configured)}
                />
              </div>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
                {envStatus?.email?.configured
                  ? `SMTP configured via ${envStatus.email.host}`
                  : 'Optional: set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM to send email updates.'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
