'use client';

import { useEffect, useState } from 'react';
import { Check, Edit2, Plus, Power, Tags, Trash2, X } from 'lucide-react';
import styles from '../../studioPages.module.css';

export default function AdminPurposesPage() {
  const [audiences, setAudiences] = useState([]);
  const [purposes, setPurposes] = useState([]);
  const [filterAudience, setFilterAudience] = useState('');

  // New Purpose Form
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [audienceCategoryId, setAudienceCategoryId] = useState('');
  const [fieldsJson, setFieldsJson] = useState(
    JSON.stringify(
      [
        { key: 'headline', label: 'Main Headline', type: 'text', required: true },
        { key: 'details', label: 'Supporting Details', type: 'textarea', required: false },
      ],
      null,
      2
    )
  );

  // Edit Purpose State
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function loadAll() {
    const [aRes, pRes] = await Promise.all([
      fetch('/api/audiences?includeInactive=true'),
      fetch(`/api/purposes?includeInactive=true${filterAudience ? `&audienceCategoryId=${filterAudience}` : ''}`),
    ]);
    const [aData, pData] = await Promise.all([aRes.json(), pRes.json()]);
    if (aRes.ok) {
      setAudiences(aData.audiences || []);
      if (!audienceCategoryId && aData.audiences?.[0]) {
        setAudienceCategoryId(aData.audiences[0].id);
      }
    }
    if (pRes.ok) setPurposes(pData.purposes || []);
  }

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch('/api/audiences?includeInactive=true').then((r) => r.json()),
      fetch(
        `/api/purposes?includeInactive=true${filterAudience ? `&audienceCategoryId=${filterAudience}` : ''}`
      ).then((r) => r.json()),
    ])
      .then(([aData, pData]) => {
        if (cancelled) return;
        const aList = aData.audiences || [];
        setAudiences(aList);
        if (aList[0]) setAudienceCategoryId((prev) => prev || aList[0].id);
        setPurposes(pData.purposes || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [filterAudience]);

  async function handleCreatePurpose(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    let parsedFields = [];
    try {
      parsedFields = JSON.parse(fieldsJson);
    } catch {
      setError('Form Fields Configuration must be valid JSON array.');
      return;
    }

    const res = await fetch('/api/purposes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        description: description || null,
        audienceCategoryId,
        fieldsConfig: parsedFields,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to add purpose.');
      return;
    }
    setName('');
    setDescription('');
    setSuccess(`Added purpose "${data.purpose.name}".`);
    loadAll();
  }

  async function handleSaveEdit(id) {
    const res = await fetch(`/api/purposes/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: editName, description: editDesc }),
    });
    if (res.ok) {
      setEditingId(null);
      setSuccess('Purpose updated.');
      loadAll();
    }
  }

  async function handleToggle(purpose) {
    await fetch(`/api/purposes/${purpose.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !purpose.isActive }),
    });
    loadAll();
  }

  async function handleDelete(purpose) {
    if (!window.confirm(`Delete "${purpose.name}"?`)) return;
    setError('');
    const res = await fetch(`/api/purposes/${purpose.id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Cannot delete purpose.');
      return;
    }
    loadAll();
  }

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Poster Categories &amp; Purposes</h1>
          <p className={styles.pageSubtitle}>
            Configure audience categories, dynamic poster purposes, and form fields without touching code.
          </p>
        </div>
        <select
          className="rixa-select"
          style={{ width: 240 }}
          value={filterAudience}
          onChange={(e) => setFilterAudience(e.target.value)}
        >
          <option value="">All Audience Categories</option>
          {audiences.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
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
            Add Poster Purpose
          </h2>
          <form onSubmit={handleCreatePurpose} className={styles.formStack}>
            <div>
              <label className="rixa-label">Audience Category</label>
              <select
                required
                className="rixa-select"
                value={audienceCategoryId}
                onChange={(e) => setAudienceCategoryId(e.target.value)}
              >
                {audiences.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="rixa-label">Purpose Name</label>
              <input
                required
                className="rixa-input"
                placeholder="e.g. Research Patent Award"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <label className="rixa-label">Description</label>
              <input
                className="rixa-input"
                placeholder="Short guidance shown in wizard"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div>
              <label className="rixa-label">Dynamic Form Fields (JSON)</label>
              <textarea
                rows={6}
                className="rixa-textarea"
                style={{ fontFamily: 'monospace', fontSize: 12 }}
                value={fieldsJson}
                onChange={(e) => setFieldsJson(e.target.value)}
              />
            </div>
            <button type="submit" className="rixa-btn rixa-btn-primary">
              <Tags size={16} />
              Save Purpose
            </button>
          </form>
        </div>

        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Purpose</th>
                <th>Audience</th>
                <th>Fields</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {purposes.map((p) => (
                <tr key={p.id}>
                  <td>
                    {editingId === p.id ? (
                      <div style={{ display: 'grid', gap: 6 }}>
                        <input
                          className="rixa-input"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                        />
                        <input
                          className="rixa-input"
                          value={editDesc}
                          onChange={(e) => setEditDesc(e.target.value)}
                          placeholder="Description"
                        />
                      </div>
                    ) : (
                      <div>
                        <strong>{p.name}</strong>
                        {p.description && (
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                            {p.description}
                          </div>
                        )}
                      </div>
                    )}
                  </td>
                  <td>
                    <span className="rixa-badge rixa-badge-blue">
                      {p.audienceCategory?.name}
                    </span>
                  </td>
                  <td>{Array.isArray(p.fieldsConfig) ? p.fieldsConfig.length : 0}</td>
                  <td>
                    <span className={`rixa-badge ${p.isActive ? 'rixa-badge-green' : 'rixa-badge-neutral'}`}>
                      {p.isActive ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {editingId === p.id ? (
                        <>
                          <button
                            type="button"
                            className="rixa-btn rixa-btn-success rixa-btn-sm"
                            onClick={() => handleSaveEdit(p.id)}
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
                              setEditingId(p.id);
                              setEditName(p.name);
                              setEditDesc(p.description || '');
                            }}
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                            onClick={() => handleToggle(p)}
                          >
                            <Power size={14} />
                          </button>
                          <button
                            type="button"
                            className="rixa-btn rixa-btn-danger rixa-btn-sm"
                            onClick={() => handleDelete(p)}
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
