'use client';

import { useEffect, useState } from 'react';
import { Check, Edit2, GitBranch, Plus, Power, Trash2, X } from 'lucide-react';
import styles from '../../studioPages.module.css';

export default function AdminDepartmentsPage() {
  const [schools, setSchools] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [filterSchoolId, setFilterSchoolId] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [schoolId, setSchoolId] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editSchoolId, setEditSchoolId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function loadData() {
    const [sRes, dRes] = await Promise.all([
      fetch('/api/schools?includeInactive=true'),
      fetch(`/api/departments?includeInactive=true${filterSchoolId ? `&schoolId=${filterSchoolId}` : ''}`),
    ]);
    const [sData, dData] = await Promise.all([sRes.json(), dRes.json()]);
    if (sRes.ok) {
      setSchools(sData.schools || []);
      if (!schoolId && sData.schools?.[0]) setSchoolId(sData.schools[0].id);
    }
    if (dRes.ok) setDepartments(dData.departments || []);
  }

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch('/api/schools?includeInactive=true').then((r) => r.json()),
      fetch(
        `/api/departments?includeInactive=true${filterSchoolId ? `&schoolId=${filterSchoolId}` : ''}`
      ).then((r) => r.json()),
    ])
      .then(([sData, dData]) => {
        if (cancelled) return;
        const sList = sData.schools || [];
        setSchools(sList);
        if (sList[0]) setSchoolId((prev) => prev || sList[0].id);
        setDepartments(dData.departments || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [filterSchoolId]);

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    const res = await fetch('/api/departments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, code: code || null, schoolId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to add department.');
      return;
    }
    setName('');
    setCode('');
    setSuccess(`Added "${data.department.name}".`);
    loadData();
  }

  async function handleSaveEdit(id) {
    setError('');
    const res = await fetch(`/api/departments/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: editName, schoolId: editSchoolId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to update department.');
      return;
    }
    setEditingId(null);
    setSuccess('Department updated.');
    loadData();
  }

  async function handleToggle(dept) {
    await fetch(`/api/departments/${dept.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !dept.isActive }),
    });
    loadData();
  }

  async function handleDelete(dept) {
    if (!window.confirm(`Delete "${dept.name}"?`)) return;
    setError('');
    const res = await fetch(`/api/departments/${dept.id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Cannot delete department.');
      return;
    }
    loadData();
  }

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Department Management</h1>
          <p className={styles.pageSubtitle}>
            Manage departments, associate or move them between schools, and control availability.
          </p>
        </div>
        <select
          className="rixa-select"
          style={{ width: 260 }}
          value={filterSchoolId}
          onChange={(e) => setFilterSchoolId(e.target.value)}
        >
          <option value="">All Schools</option>
          {schools.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {error && <div className={styles.alertError}>{error}</div>}
      {success && <div className={styles.alertSuccess}>{success}</div>}

      <div className={styles.splitLayout}>
        <div className={styles.panel}>
          <h2 className={styles.panelTitle}>
            <Plus size={16} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
            Add Department
          </h2>
          <form onSubmit={handleCreate} className={styles.formStack}>
            <div>
              <label className="rixa-label" htmlFor="deptSchool">
                Parent School
              </label>
              <select
                id="deptSchool"
                required
                className="rixa-select"
                value={schoolId}
                onChange={(e) => setSchoolId(e.target.value)}
              >
                {schools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="rixa-label" htmlFor="deptName">
                Department Name
              </label>
              <input
                id="deptName"
                required
                className="rixa-input"
                placeholder="e.g. Artificial Intelligence"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <label className="rixa-label" htmlFor="deptCode">
                Short Code (Optional)
              </label>
              <input
                id="deptCode"
                className="rixa-input"
                placeholder="e.g. AI"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>
            <button type="submit" className="rixa-btn rixa-btn-primary">
              <GitBranch size={16} />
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
                <th>Posters</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {departments.map((dept) => (
                <tr key={dept.id}>
                  <td>
                    {editingId === dept.id ? (
                      <input
                        className="rixa-input"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                      />
                    ) : (
                      <strong>{dept.name}</strong>
                    )}
                  </td>
                  <td>
                    {editingId === dept.id ? (
                      <select
                        className="rixa-select"
                        value={editSchoolId}
                        onChange={(e) => setEditSchoolId(e.target.value)}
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
                  <td>{dept._count?.posters || 0}</td>
                  <td>
                    <span className={`rixa-badge ${dept.isActive ? 'rixa-badge-green' : 'rixa-badge-neutral'}`}>
                      {dept.isActive ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {editingId === dept.id ? (
                        <>
                          <button
                            type="button"
                            className="rixa-btn rixa-btn-success rixa-btn-sm"
                            onClick={() => handleSaveEdit(dept.id)}
                          >
                            <Check size={14} />
                          </button>
                          <button
                            type="button"
                            className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                            onClick={() => setEditingId(null)}
                          >
                            <X size={14} />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                            onClick={() => {
                              setEditingId(dept.id);
                              setEditName(dept.name);
                              setEditSchoolId(dept.schoolId);
                            }}
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                            onClick={() => handleToggle(dept)}
                          >
                            <Power size={14} />
                          </button>
                          <button
                            type="button"
                            className="rixa-btn rixa-btn-danger rixa-btn-sm"
                            onClick={() => handleDelete(dept)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}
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
