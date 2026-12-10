'use client';

import { useEffect, useState } from 'react';
import { Palette, Power, Save, Trash2, Upload } from 'lucide-react';
import styles from '../../studioPages.module.css';

export default function AdminBrandingPage() {
  const [branding, setBranding] = useState({
    institutionName: 'RIXA Group of Institutions',
    collegeHeader: 'RIXA Group of Institutions',
    collegeFooter: '',
    officialLogoUrl: '',
    secondaryLogoUrl: '',
    primaryColor: '#159BD0',
    secondaryColor: '#F36C21',
    accentColor: '#8DBB2B',
    contactEmail: '',
    contactPhone: '',
    website: '',
    address: '',
  });
  const [templates, setTemplates] = useState([]);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState({ type: '', text: '' });

  async function loadAll() {
    const [bRes, tRes] = await Promise.all([
      fetch('/api/admin/branding'),
      fetch('/api/templates?includeInactive=true'),
    ]);
    const [bData, tData] = await Promise.all([bRes.json(), tRes.json()]);
    if (bRes.ok && bData.branding) {
      setBranding((prev) => ({ ...prev, ...bData.branding }));
    }
    if (tRes.ok) setTemplates(tData.templates || []);
  }

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch('/api/admin/branding').then((r) => r.json()),
      fetch('/api/templates?includeInactive=true').then((r) => r.json()),
    ])
      .then(([bData, tData]) => {
        if (cancelled) return;
        if (bData.branding) setBranding((prev) => ({ ...prev, ...bData.branding }));
        setTemplates(tData.templates || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleLogoUpload(e, fieldName) {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatus({ type: '', text: '' });

    const formData = new FormData();
    formData.append('file', file);
    formData.append('assetType', 'COLLEGE_LOGO');
    formData.append('isReusableBranding', 'true');

    const res = await fetch('/api/assets/upload', { method: 'POST', body: formData });
    const data = await res.json();
    if (!res.ok) {
      setStatus({ type: 'error', text: data.error || 'Logo upload failed.' });
      return;
    }
    setBranding((prev) => ({ ...prev, [fieldName]: data.asset.secureUrl }));
    setStatus({ type: 'success', text: 'Uploaded official logo to Cloudinary. Click Save Branding to apply.' });
  }

  async function handleSaveBranding(e) {
    e.preventDefault();
    setSaving(true);
    setStatus({ type: '', text: '' });
    try {
      const res = await fetch('/api/admin/branding', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(branding),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: 'error', text: data.error || 'Failed to save branding.' });
      } else {
        setStatus({ type: 'success', text: 'Institutional branding configuration saved.' });
      }
    } finally {
      setSaving(false);
    }
  }

  async function toggleTemplate(tpl) {
    await fetch(`/api/templates/${tpl.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !tpl.isActive }),
    });
    loadAll();
  }

  async function deleteTemplate(tpl) {
    if (!window.confirm(`Delete template "${tpl.name}"?`)) return;
    const res = await fetch(`/api/templates/${tpl.id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) {
      setStatus({ type: 'error', text: data.error || 'Could not delete template.' });
      return;
    }
    loadAll();
  }

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Branding &amp; Template Governance</h1>
          <p className={styles.pageSubtitle}>
            Manage institutional logos, default RIXA brand palette, contact details, and template library.
          </p>
        </div>
      </div>

      {status.text && (
        <div className={status.type === 'error' ? styles.alertError : styles.alertSuccess}>
          {status.text}
        </div>
      )}

      <div className={styles.grid2} style={{ marginBottom: 28 }}>
        <form onSubmit={handleSaveBranding} className={styles.panel}>
          <h2 className={styles.panelTitle}>
            <Palette size={17} style={{ verticalAlign: 'text-bottom', marginRight: 8, color: 'var(--rixa-blue)' }} />
            Institutional Branding Configuration
          </h2>
          <div className={styles.formStack}>
            <div>
              <label className="rixa-label">Institution Name</label>
              <input
                className="rixa-input"
                value={branding.institutionName || ''}
                onChange={(e) => setBranding({ ...branding, institutionName: e.target.value })}
              />
            </div>
            <div>
              <label className="rixa-label">Default College Header Text</label>
              <input
                className="rixa-input"
                value={branding.collegeHeader || ''}
                onChange={(e) => setBranding({ ...branding, collegeHeader: e.target.value })}
              />
            </div>
            <div>
              <label className="rixa-label">Default College Footer Text</label>
              <input
                className="rixa-input"
                value={branding.collegeFooter || ''}
                onChange={(e) => setBranding({ ...branding, collegeFooter: e.target.value })}
              />
            </div>

            <div className={styles.grid3}>
              <div>
                <label className="rixa-label">Primary (RIXA Blue)</label>
                <input
                  type="color"
                  className="rixa-input"
                  style={{ height: 42, padding: 4 }}
                  value={branding.primaryColor || '#159BD0'}
                  onChange={(e) => setBranding({ ...branding, primaryColor: e.target.value })}
                />
              </div>
              <div>
                <label className="rixa-label">Secondary (RIXA Orange)</label>
                <input
                  type="color"
                  className="rixa-input"
                  style={{ height: 42, padding: 4 }}
                  value={branding.secondaryColor || '#F36C21'}
                  onChange={(e) => setBranding({ ...branding, secondaryColor: e.target.value })}
                />
              </div>
              <div>
                <label className="rixa-label">Accent (RIXA Green)</label>
                <input
                  type="color"
                  className="rixa-input"
                  style={{ height: 42, padding: 4 }}
                  value={branding.accentColor || '#8DBB2B'}
                  onChange={(e) => setBranding({ ...branding, accentColor: e.target.value })}
                />
              </div>
            </div>

            <div className={styles.grid2}>
              <div>
                <label className="rixa-label">Contact Email</label>
                <input
                  className="rixa-input"
                  value={branding.contactEmail || ''}
                  onChange={(e) => setBranding({ ...branding, contactEmail: e.target.value })}
                />
              </div>
              <div>
                <label className="rixa-label">Website</label>
                <input
                  className="rixa-input"
                  value={branding.website || ''}
                  onChange={(e) => setBranding({ ...branding, website: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="rixa-label">Official College Logo URL</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="rixa-input"
                  placeholder="https://res.cloudinary.com/..."
                  value={branding.officialLogoUrl || ''}
                  onChange={(e) => setBranding({ ...branding, officialLogoUrl: e.target.value })}
                />
                <label className="rixa-btn rixa-btn-secondary rixa-btn-sm" style={{ cursor: 'pointer' }}>
                  <Upload size={14} />
                  Upload
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.svg"
                    style={{ display: 'none' }}
                    onChange={(e) => handleLogoUpload(e, 'officialLogoUrl')}
                  />
                </label>
              </div>
            </div>

            <button type="submit" disabled={saving} className="rixa-btn rixa-btn-primary">
              <Save size={16} />
              {saving ? 'Saving...' : 'Save Branding'}
            </button>
          </div>
        </form>

        <div className={styles.panel}>
          <h2 className={styles.panelTitle}>Template Governance &amp; Usage Stats</h2>
          <div className={styles.tableWrap} style={{ border: 'none', boxShadow: 'none' }}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Template</th>
                  <th>Category</th>
                  <th>Uses</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {templates.map((tpl) => (
                  <tr key={tpl.id}>
                    <td>
                      <strong>{tpl.name}</strong>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        {tpl.designStyle}
                      </div>
                    </td>
                    <td>{tpl.category}</td>
                    <td>{tpl.usageCount}</td>
                    <td>
                      <span className={`rixa-badge ${tpl.isActive ? 'rixa-badge-green' : 'rixa-badge-neutral'}`}>
                        {tpl.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                          onClick={() => toggleTemplate(tpl)}
                        >
                          <Power size={14} />
                        </button>
                        <button
                          type="button"
                          className="rixa-btn rixa-btn-danger rixa-btn-sm"
                          onClick={() => deleteTemplate(tpl)}
                        >
                          <Trash2 size={14} />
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
    </div>
  );
}
