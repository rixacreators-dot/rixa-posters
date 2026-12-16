'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { KeyRound, Save, ShieldCheck, UserCircle } from 'lucide-react';
import styles from '../studioPages.module.css';

const ROLE_LABELS = {
  STAFF: 'Staff',
  HOD: 'HOD',
  DEAN: 'Dean',
  ADMIN: 'RIXA Admin',
};

export default function ProfileClient({ user, schools = [], departments = [] }) {
  const [schoolId, setSchoolId] = useState(user?.schoolId || '');
  const [departmentId, setDepartmentId] = useState(user?.departmentId || '');
  const [designation, setDesignation] = useState(user?.designation || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState({ type: '', text: '' });

  const filteredDepartments = useMemo(() => {
    if (!schoolId) return [];
    return departments.filter((d) => d.schoolId === schoolId);
  }, [departments, schoolId]);

  async function handleSave(e) {
    e.preventDefault();
    setStatus({ type: '', text: '' });
    setSaving(true);
    try {
      const res = await fetch('/api/user/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schoolId: schoolId || null,
          departmentId: schoolId ? departmentId || null : null,
          designation: designation.trim() || null,
          phone: phone.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: 'error', text: data.error || 'Failed to update profile.' });
      } else {
        setStatus({ type: 'success', text: 'Profile preferences saved successfully.' });
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>My Profile</h1>
          <p className={styles.pageSubtitle}>
            Your portal identity, password security, and default department details for poster
            requests.
          </p>
        </div>
        <Link href="/change-password" className="rixa-btn rixa-btn-secondary">
          <KeyRound size={15} />
          Change Password
        </Link>
      </div>

      <div className={styles.grid2}>
        <div className={styles.panel}>
          <h2 className={styles.panelTitle}>
            <ShieldCheck
              size={18}
              style={{ verticalAlign: 'text-bottom', marginRight: 8, color: 'var(--rixa-blue)' }}
            />
            Account Identity
          </h2>
          <div className={styles.formStack}>
            <div>
              <div className="rixa-label">Full Name</div>
              <div style={{ fontSize: 15, fontWeight: 700 }}>{user?.name || '—'}</div>
            </div>
            <div>
              <div className="rixa-label">Username</div>
              <div style={{ fontSize: 15, fontWeight: 600 }}>{user?.username || '—'}</div>
            </div>
            {user?.email && (
              <div>
                <div className="rixa-label">Email</div>
                <div style={{ fontSize: 15 }}>{user.email}</div>
              </div>
            )}
            <div>
              <div className="rixa-label">Portal Role</div>
              <span className="rixa-badge rixa-badge-blue">
                {ROLE_LABELS[user?.role] || user?.role}
              </span>
            </div>
            <div style={{ paddingTop: 6 }}>
              <Link href="/change-password" className="rixa-btn rixa-btn-secondary rixa-btn-sm">
                <KeyRound size={14} />
                Update Account Password
              </Link>
            </div>
          </div>
        </div>

        <div className={styles.panel}>
          <h2 className={styles.panelTitle}>
            <UserCircle
              size={18}
              style={{ verticalAlign: 'text-bottom', marginRight: 8, color: 'var(--rixa-orange)' }}
            />
            Default Department &amp; Contact
          </h2>

          {status.text && (
            <div className={status.type === 'error' ? styles.alertError : styles.alertSuccess}>
              {status.text}
            </div>
          )}

          <form onSubmit={handleSave} className={styles.formStack}>
            <div>
              <label className="rixa-label" htmlFor="profSchool">
                Default School
              </label>
              <select
                id="profSchool"
                className="rixa-select"
                value={schoolId}
                onChange={(e) => {
                  setSchoolId(e.target.value);
                  setDepartmentId('');
                }}
              >
                <option value="">Not selected</option>
                {schools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="rixa-label" htmlFor="profDept">
                Default Department
              </label>
              <select
                id="profDept"
                className="rixa-select"
                value={departmentId}
                disabled={!schoolId}
                onChange={(e) => setDepartmentId(e.target.value)}
              >
                <option value="">Not selected</option>
                {filteredDepartments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="rixa-label" htmlFor="profDesig">
                Designation (Optional)
              </label>
              <input
                id="profDesig"
                className="rixa-input"
                placeholder="e.g. Assistant Professor"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
              />
            </div>

            <div>
              <label className="rixa-label" htmlFor="profPhone">
                Contact Number (Optional)
              </label>
              <input
                id="profPhone"
                className="rixa-input"
                placeholder="Phone number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            <button type="submit" disabled={saving} className="rixa-btn rixa-btn-primary">
              <Save size={16} />
              {saving ? 'Saving...' : 'Save Preferences'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
