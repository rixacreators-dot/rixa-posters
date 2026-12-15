'use client';

import { useMemo, useState } from 'react';
import { FolderOpen, Trash2, Upload } from 'lucide-react';
import styles from '../studioPages.module.css';

const ASSET_TYPE_OPTIONS = [
  { value: 'STUDENT_PHOTO', label: 'Student Photograph' },
  { value: 'STAFF_PHOTO', label: 'Staff / Faculty Photograph' },
  { value: 'GROUP_PHOTO', label: 'Group Photograph' },
  { value: 'COMPANY_LOGO', label: 'Company Logo' },
  { value: 'COLLEGE_LOGO', label: 'College Logo' },
  { value: 'DEPARTMENT_LOGO', label: 'Department Logo' },
  { value: 'SIGNATURE', label: 'Signature' },
  { value: 'BACKGROUND', label: 'Background Image' },
  { value: 'GRAPHIC', label: 'Supporting Graphic' },
  { value: 'OTHER', label: 'Other' },
];

export default function AssetsClient({ initialAssets = [] }) {
  const [allAssets, setAllAssets] = useState(initialAssets);
  const [filterType, setFilterType] = useState('');
  const [uploadType, setUploadType] = useState('STUDENT_PHOTO');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const assets = useMemo(() => {
    if (!filterType) return allAssets;
    return allAssets.filter((a) => a.assetType === filterType);
  }, [allAssets, filterType]);

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setMessage('');
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('assetType', uploadType);

      const res = await fetch('/api/assets/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Upload failed.');
      } else {
        setAllAssets((prev) => [data.asset, ...prev]);
        setMessage(`Uploaded "${data.asset.fileName}" to Cloudinary.`);
      }
    } catch {
      setError('Network error while uploading asset.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this asset permanently?')) return;
    const res = await fetch(`/api/assets/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setAllAssets((prev) => prev.filter((a) => a.id !== id));
    }
  }

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>My Assets</h1>
          <p className={styles.pageSubtitle}>
            Manage uploaded photographs, company logos, signatures, and institutional media.
          </p>
        </div>
      </div>

      {error && <div className={styles.alertError}>{error}</div>}
      {message && <div className={styles.alertSuccess}>{message}</div>}

      <div className={styles.toolbar} style={{ alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <select
            className="rixa-select"
            style={{ width: 220 }}
            value={uploadType}
            onChange={(e) => setUploadType(e.target.value)}
          >
            {ASSET_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <label className="rixa-btn rixa-btn-primary" style={{ cursor: uploading ? 'wait' : 'pointer' }}>
            <Upload size={16} />
            {uploading ? 'Uploading...' : 'Upload Asset'}
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.svg"
              style={{ display: 'none' }}
              disabled={uploading}
              onChange={handleFileUpload}
            />
          </label>
        </div>

        <select
          className="rixa-select"
          style={{ width: 220 }}
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
        >
          <option value="">All Asset Types</option>
          {ASSET_TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {assets.length === 0 ? (
        <div className={styles.emptyBox}>
          <FolderOpen size={32} style={{ marginBottom: 10, color: 'var(--text-muted)' }} />
          <p style={{ margin: 0 }}>No uploaded assets yet. Upload JPG, PNG, WEBP, or SVG files above.</p>
        </div>
      ) : (
        <div className={styles.grid4}>
          {assets.map((asset) => (
            <div key={asset.id} className="rixa-card" style={{ overflow: 'hidden' }}>
              <div
                style={{
                  height: 170,
                  background: 'var(--bg-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 10,
                }}
              >
                <img
                  src={asset.secureUrl}
                  alt={asset.fileName}
                  loading="lazy"
                  style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                />
              </div>
              <div style={{ padding: 14 }}>
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: 13,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {asset.fileName}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                  <span className="rixa-badge rixa-badge-neutral">{asset.assetType}</span>
                  <button
                    type="button"
                    className="rixa-btn rixa-btn-danger rixa-btn-sm"
                    onClick={() => handleDelete(asset.id)}
                    aria-label="Delete asset"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
