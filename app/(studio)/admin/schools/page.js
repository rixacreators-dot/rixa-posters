'use client';

import { useEffect, useState } from 'react';
import { Building2, Check, Edit2, Plus, Power, Trash2, X } from 'lucide-react';
import styles from '../../studioPages.module.css';

export default function AdminSchoolsPage() {
  const [schools, setSchools] = useState([]);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editCode, setEditCode] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchSchools = async () => {
    const res = await fetch('/api/schools?includeInactive=true');
    const data = await res.json();
    return { ok: res.ok, schools: data.schools || [] };
  };

  async function loadSchools() {
    setLoading(true);
    try {
      const result = await fetchSchools();
      if (result.ok) setSchools(result.schools);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    fetchSchools()
      .then((result) => {
        if (!cancelled && result.ok) setSchools(result.schools);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    const res = await fetch('/api/schools', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, code: code || null, description: description || null }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to add school.');
      return;
    }
    setName('');
    setCode('');
    setDescription('');
    setSuccess(`Added "${data.school.name}".`);
    loadSchools();
  }

  async function handleSaveEdit(id) {
    setError('');
    const res = await fetch(`/api/schools/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: editName, code: editCode || null }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Update failed.');
      return;
    }
    setEditingId(null);
    setSuccess('School updated.');
    loadSchools();
  }

  async function handleToggleActive(school) {
    setError('');
    const res = await fetch(`/api/schools/${school.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !school.isActive }),
    });
    if (res.ok) {
      loadSchools();
    }
  }

  async function handleDelete(school) {
    if (!window.confirm(`Delete "${school.name}"?`)) return;
    setError('');
    setSuccess('');
    const res = await fetch(`/api/schools/${school.id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Unable to delete school.');
      return;
    }
    setSuccess(`Deleted "${school.name}".`);
    loadSchools();
  }

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Institution Management (Schools)</h1>
          <p className={styles.pageSubtitle}>
            Add, rename, disable, or safely remove schools stored in PostgreSQL.
          </p>
        </div>
      </div>

      {error && <div className={styles.alertError}>{error}</div>}
      {success && <div className={styles.alertSuccess}>{success}</div>}

      <div className={styles.splitLayout}>
        <div className={styles.panel}>
          <h2 className={styles.panelTitle}>
            <Plus size={16} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
            Add New School
          </h2>
          <form onSubmit={handleCreate} className={styles.formStack}>
            <div>
              <label className="rixa-label" htmlFor="schoolName">
                School Name
              </label>
              <input
                id="schoolName"
                required
                className="rixa-input"
                placeholder="e.g. School of Quantum Science"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <label className="rixa-label" htmlFor="schoolCode">
                Short Code (Optional)
              </label>
              <input
                id="schoolCode"
                className="rixa-input"
                placeholder="e.g. SQS"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>
            <div>
              <label className="rixa-label" htmlFor="schoolDesc">
                Description (Optional)
              </label>
              <textarea
                id="schoolDesc"
                rows={3}
                className="rixa-textarea"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <button type="submit" className="rixa-btn rixa-btn-primary">
              <Building2 size={16} />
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
                <th>Posters</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5}>Loading schools...</td>
                </tr>
              ) : (
                schools.map((school) => (
                  <tr key={school.id}>
                    <td>
                      {editingId === school.id ? (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <input
                            className="rixa-input"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                          />
                          <input
                            className="rixa-input"
                            style={{ width: 90 }}
                            value={editCode}
                            onChange={(e) => setEditCode(e.target.value)}
                            placeholder="Code"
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
                    <td>{school._count?.posters || 0}</td>
                    <td>
                      <span className={`rixa-badge ${school.isActive ? 'rixa-badge-green' : 'rixa-badge-neutral'}`}>
                        {school.isActive ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {editingId === school.id ? (
                          <>
                            <button
                              type="button"
                              className="rixa-btn rixa-btn-success rixa-btn-sm"
                              onClick={() => handleSaveEdit(school.id)}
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
                                setEditingId(school.id);
                                setEditName(school.name);
                                setEditCode(school.code || '');
                              }}
                              title="Edit"
                            >
                              <Edit2 size={14} />
                            </button>
                            <button
                              type="button"
                              className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                              onClick={() => handleToggleActive(school)}
                              title={school.isActive ? 'Disable' : 'Enable'}
                            >
                              <Power size={14} />
                            </button>
                            <button
                              type="button"
                              className="rixa-btn rixa-btn-danger rixa-btn-sm"
                              onClick={() => handleDelete(school)}
                              title="Delete if safe"
                            >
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
  );
}
