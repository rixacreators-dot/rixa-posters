'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  History,
  MessageSquare,
  Send,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import {
  ATTACHMENT_CATEGORY_MAP,
  REQUEST_FOR_MAP,
  REQUEST_STATUSES,
} from '@/lib/request-config';
import StatusBadge from '@/components/StatusBadge';
import RequestTimeline from '@/components/RequestTimeline';
import styles from '../../../studioPages.module.css';

function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function AdminRequestDetailClient({
  initialRequest,
  designers = [],
  storageConfigured = true,
}) {
  const [reqData, setReqData] = useState(initialRequest);
  const [assignedDesignerId, setAssignedDesignerId] = useState(
    initialRequest.assignedDesignerId || ''
  );
  const [selectedStatus, setSelectedStatus] = useState(initialRequest.status);
  const [infoMessage, setInfoMessage] = useState('');
  const [noteMessage, setNoteMessage] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);

  // Deliverable upload state
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [deliveryMessage, setDeliveryMessage] = useState('');
  const [versionLabel, setVersionLabel] = useState('');
  const [markCompletedOnUpload, setMarkCompletedOnUpload] = useState(true);
  const [uploadingDeliverable, setUploadingDeliverable] = useState(false);

  const [busyAction, setBusyAction] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const guests = Array.isArray(reqData.guestsData) ? reqData.guestsData : [];
  const coordinators = Array.isArray(reqData.coordinatorsData) ? reqData.coordinatorsData : [];
  const extraDetails =
    reqData.extraDetails && typeof reqData.extraDetails === 'object' ? reqData.extraDetails : {};

  async function refreshRequest() {
    const res = await fetch(`/api/requests/${reqData.id}`);
    const data = await res.json();
    if (res.ok && data.request) {
      setReqData(data.request);
      setAssignedDesignerId(data.request.assignedDesignerId || '');
      setSelectedStatus(data.request.status);
    }
  }

  async function handleAssignDesigner() {
    setFeedback({ type: '', text: '' });
    setBusyAction(true);
    try {
      const res = await fetch(`/api/requests/${reqData.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'assign_designer',
          assignedDesignerId: assignedDesignerId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Failed to assign designer.' });
        return;
      }
      setReqData(data.request);
      setSelectedStatus(data.request.status);
      setFeedback({ type: 'success', text: 'Designer assignment updated.' });
    } finally {
      setBusyAction(false);
    }
  }

  async function handleUpdateStatus(targetStatus = selectedStatus) {
    setFeedback({ type: '', text: '' });
    setBusyAction(true);
    try {
      const res = await fetch(`/api/requests/${reqData.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_status',
          status: targetStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Failed to update status.' });
        return;
      }
      setReqData(data.request);
      setSelectedStatus(data.request.status);
      setFeedback({ type: 'success', text: 'Request status updated.' });
    } finally {
      setBusyAction(false);
    }
  }

  async function handleRequestInfo(e) {
    e.preventDefault();
    if (!infoMessage.trim()) return;
    setFeedback({ type: '', text: '' });
    setBusyAction(true);
    try {
      const res = await fetch(`/api/requests/${reqData.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'request_info',
          message: infoMessage.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Failed to send info request.' });
        return;
      }
      setReqData(data.request);
      setSelectedStatus(data.request.status);
      setInfoMessage('');
      setFeedback({
        type: 'success',
        text: 'Information request sent to requester and status set to Need More Information.',
      });
    } finally {
      setBusyAction(false);
    }
  }

  async function handleAddNote(e) {
    e.preventDefault();
    if (!noteMessage.trim()) return;
    setFeedback({ type: '', text: '' });
    setBusyAction(true);
    try {
      const res = await fetch(`/api/requests/${reqData.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_note',
          message: noteMessage.trim(),
          isInternal: isInternalNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Failed to add note.' });
        return;
      }
      setReqData(data.request);
      setNoteMessage('');
      setFeedback({ type: 'success', text: 'Note saved.' });
    } finally {
      setBusyAction(false);
    }
  }

  function handleSelectDeliverables(e) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const mapped = files.map((file) => ({
      file,
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
    }));
    setSelectedFiles((prev) => [...prev, ...mapped]);
    e.target.value = '';
  }

  function removeSelectedDeliverable(id) {
    setSelectedFiles((prev) => {
      const item = prev.find((f) => f.id === id);
      if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
      return prev.filter((f) => f.id !== id);
    });
  }

  async function handleUploadDeliverable(e) {
    e.preventDefault();
    if (selectedFiles.length === 0) return;
    setFeedback({ type: '', text: '' });
    setUploadingDeliverable(true);

    try {
      const fd = new FormData();
      for (const item of selectedFiles) {
        fd.append('files', item.file);
      }
      if (deliveryMessage.trim()) fd.append('deliveryMessage', deliveryMessage.trim());
      if (versionLabel.trim()) fd.append('versionLabel', versionLabel.trim());
      fd.append('markCompleted', markCompletedOnUpload ? 'true' : 'false');

      const res = await fetch(`/api/requests/${reqData.id}/deliverables`, {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Failed to upload deliverable.' });
        return;
      }

      for (const f of selectedFiles) {
        if (f.previewUrl) URL.revokeObjectURL(f.previewUrl);
      }
      setSelectedFiles([]);
      setDeliveryMessage('');
      setVersionLabel('');
      await refreshRequest();
      setFeedback({
        type: 'success',
        text: markCompletedOnUpload
          ? 'Final poster uploaded and request marked as Completed!'
          : 'Poster deliverable uploaded.',
      });
    } finally {
      setUploadingDeliverable(false);
    }
  }

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <Link
            href="/admin/requests"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 13,
              fontWeight: 600,
              color: 'var(--rixa-blue)',
              marginBottom: 8,
            }}
          >
            <ArrowLeft size={14} />
            Back to Request Queue
          </Link>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            <h1 className={styles.pageTitle} style={{ margin: 0 }}>
              {reqData.requestNumber} — {reqData.posterTitle}
            </h1>
            <StatusBadge status={reqData.status} />
          </div>
          <p className={styles.pageSubtitle} style={{ marginTop: 4 }}>
            Submitted {formatDate(reqData.submittedAt)} by {reqData.requester?.name} (
            {reqData.requester?.username || reqData.requester?.email || 'Account'})
          </p>
        </div>

        {reqData.status !== 'COMPLETED' && (reqData.deliverables?.length || 0) > 0 && (
          <button
            type="button"
            disabled={busyAction}
            onClick={() => handleUpdateStatus('COMPLETED')}
            className="rixa-btn rixa-btn-success"
          >
            <CheckCircle2 size={16} />
            Mark as Completed
          </button>
        )}
      </div>

      {feedback.text && (
        <div className={feedback.type === 'error' ? styles.alertError : styles.alertSuccess}>
          {feedback.text}
        </div>
      )}

      {reqData.revisions?.some((r) => r.status === 'OPEN') && (
        <div
          className={styles.alertError}
          style={{ marginBottom: 20, borderColor: '#FCA5A5' }}
        >
          <strong>Open Revision Request:</strong>{' '}
          {reqData.revisions.find((r) => r.status === 'OPEN')?.reason}
        </div>
      )}

      <div className={styles.grid2} style={{ alignItems: 'start', gap: 22 }}>
        {/* Left Column: 8 Organized Sections */}
        <div className={styles.formStack}>
          {/* 1. Requester Information */}
          <div className={styles.panel}>
            <h2 className={styles.panelTitle}>1. Requester Information</h2>
            <div style={{ display: 'grid', gap: 6, fontSize: 14 }}>
              <div>
                <strong>Name:</strong> {reqData.requester?.name}
              </div>
              {reqData.requester?.username && (
                <div>
                  <strong>Username:</strong> {reqData.requester.username}
                </div>
              )}
              {reqData.requester?.email && (
                <div>
                  <strong>Email:</strong> {reqData.requester.email}
                </div>
              )}
              <div>
                <strong>Role:</strong> {reqData.requester?.role}
              </div>
              {(reqData.contactNumber || reqData.requester?.phone) && (
                <div>
                  <strong>Contact Number:</strong>{' '}
                  {reqData.contactNumber || reqData.requester?.phone}
                </div>
              )}
            </div>
          </div>

          {/* 2. Department Information */}
          <div className={styles.panel}>
            <h2 className={styles.panelTitle}>2. Department Information</h2>
            <div style={{ display: 'grid', gap: 6, fontSize: 14 }}>
              <div>
                <strong>School:</strong> {reqData.school?.name}
              </div>
              <div>
                <strong>Department:</strong> {reqData.department?.name}
              </div>
              <div>
                <strong>Requesting For:</strong>{' '}
                {REQUEST_FOR_MAP[reqData.requestingFor]?.label || reqData.requestingFor}
              </div>
              {reqData.targetName && (
                <div>
                  <strong>Target Name:</strong> {reqData.targetName}
                </div>
              )}
              {reqData.targetContact && (
                <div>
                  <strong>Target Contact:</strong> {reqData.targetContact}
                </div>
              )}
            </div>
          </div>

          {/* 3. Poster Requirements */}
          <div className={styles.panel}>
            <h2 className={styles.panelTitle}>3. Poster Requirements</h2>
            <div style={{ display: 'grid', gap: 6, fontSize: 14 }}>
              <div>
                <strong>Poster Category:</strong> {reqData.category}
              </div>
              <div>
                <strong>Purpose of Poster:</strong> {reqData.purpose}
              </div>
              {reqData.customPurpose && (
                <div>
                  <strong>Custom Purpose Description:</strong> {reqData.customPurpose}
                </div>
              )}
            </div>
          </div>

          {/* 4. Event Information */}
          <div className={styles.panel}>
            <h2 className={styles.panelTitle}>4. Event &amp; Poster Information</h2>
            <div style={{ display: 'grid', gap: 8, fontSize: 14 }}>
              <div>
                <strong>Poster Title:</strong> {reqData.posterTitle}
              </div>
              {reqData.eventName && (
                <div>
                  <strong>Event Name:</strong> {reqData.eventName}
                </div>
              )}
              {reqData.mainHeading && (
                <div>
                  <strong>Main Heading:</strong> {reqData.mainHeading}
                </div>
              )}
              {reqData.eventDate && (
                <div>
                  <strong>Event Date:</strong> {formatDate(reqData.eventDate)}
                </div>
              )}
              {(reqData.startTime || reqData.endTime) && (
                <div>
                  <strong>Time:</strong>{' '}
                  {reqData.startTime && reqData.endTime
                    ? `${reqData.startTime} - ${reqData.endTime}`
                    : reqData.startTime || reqData.endTime}
                </div>
              )}
              {reqData.venue && (
                <div>
                  <strong>Venue:</strong> {reqData.venue}
                </div>
              )}
              {reqData.registrationLink && (
                <div>
                  <strong>Registration Link:</strong>{' '}
                  <a
                    href={reqData.registrationLink}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: 'var(--rixa-blue)', textDecoration: 'underline' }}
                  >
                    {reqData.registrationLink}
                  </a>
                </div>
              )}
              {Object.keys(extraDetails).length > 0 && (
                <div style={{ paddingTop: 6, borderTop: '1px solid var(--border-color)' }}>
                  {extraDetails.honoreeName && (
                    <div>
                      <strong>Honoree / Student Name:</strong> {extraDetails.honoreeName}
                    </div>
                  )}
                  {extraDetails.organizationName && (
                    <div>
                      <strong>Organization / Company:</strong> {extraDetails.organizationName}
                    </div>
                  )}
                  {extraDetails.designationOrRole && (
                    <div>
                      <strong>Designation / Role / Award:</strong>{' '}
                      {extraDetails.designationOrRole}
                    </div>
                  )}
                  {extraDetails.packageOrScore && (
                    <div>
                      <strong>Package / Score / Batch:</strong> {extraDetails.packageOrScore}
                    </div>
                  )}
                </div>
              )}
              {reqData.description && (
                <div>
                  <strong>Description / Supporting Text:</strong>
                  <div style={{ marginTop: 4, color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }}>
                    {reqData.description}
                  </div>
                </div>
              )}
              {reqData.otherImportantInfo && (
                <div>
                  <strong>Other Important Information:</strong> {reqData.otherImportantInfo}
                </div>
              )}
            </div>
          </div>

          {/* 5. Convenor / Guest Details */}
          <div className={styles.panel}>
            <h2 className={styles.panelTitle}>5. Convenor &amp; Guest Details</h2>
            {guests.length === 0 && coordinators.length === 0 ? (
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)' }}>
                No chief guests or coordinators listed.
              </p>
            ) : (
              <div style={{ display: 'grid', gap: 12, fontSize: 14 }}>
                {guests.length > 0 && (
                  <div>
                    <strong>Guests:</strong>
                    <ul style={{ margin: '4px 0 0 0', paddingLeft: 18 }}>
                      {guests.map((g, idx) => (
                        <li key={idx}>
                          {g.roleType}: {g.name}
                          {g.designation ? ` — ${g.designation}` : ''}
                          {g.institution ? `, ${g.institution}` : ''}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {coordinators.length > 0 && (
                  <div>
                    <strong>Convenors &amp; Coordinators:</strong>
                    <ul style={{ margin: '4px 0 0 0', paddingLeft: 18 }}>
                      {coordinators.map((c, idx) => (
                        <li key={idx}>
                          {c.roleType}: {c.name}
                          {c.designation ? ` — ${c.designation}` : ''}
                          {c.contact ? ` (${c.contact})` : ''}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 6. Uploaded Assets */}
          <div className={styles.panel}>
            <h2 className={styles.panelTitle}>
              6. Uploaded Assets ({reqData.attachments?.length || 0})
            </h2>
            {!reqData.attachments || reqData.attachments.length === 0 ? (
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)' }}>
                No source assets uploaded by requester.
              </p>
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                {reqData.attachments.map((att) => {
                  const isImage = att.mimeType?.startsWith('image/');
                  return (
                    <div
                      key={att.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: 10,
                        border: '1px solid var(--border-color)',
                        borderRadius: 'var(--radius-sm)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        {isImage ? (
                          <img
                            src={`/api/files/attachment/${att.id}`}
                            alt={att.fileName}
                            style={{
                              width: 44,
                              height: 44,
                              objectFit: 'cover',
                              borderRadius: 6,
                              border: '1px solid var(--border-color)',
                            }}
                          />
                        ) : (
                          <FileText size={20} color="#159BD0" />
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontWeight: 600,
                              fontSize: 13,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {att.fileName}
                          </div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            {ATTACHMENT_CATEGORY_MAP[att.category] || att.category} •{' '}
                            {formatBytes(att.fileSize)}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <a
                          href={`/api/files/attachment/${att.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                          title="Preview"
                        >
                          <ExternalLink size={13} />
                        </a>
                        <a
                          href={`/api/files/attachment/${att.id}?download=1`}
                          className="rixa-btn rixa-btn-primary rixa-btn-sm"
                        >
                          <Download size={13} />
                          Download
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 7. Additional Instructions */}
          <div className={styles.panel}>
            <h2 className={styles.panelTitle}>7. Additional Instructions</h2>
            <p
              style={{
                margin: 0,
                fontSize: 14,
                color: reqData.additionalInstructions ? 'var(--text-primary)' : 'var(--text-muted)',
                whiteSpace: 'pre-wrap',
              }}
            >
              {reqData.additionalInstructions || 'No additional design instructions provided.'}
            </p>
          </div>

          {/* 8. Request History */}
          <div className={styles.panel}>
            <h2 className={styles.panelTitle}>
              <History
                size={16}
                style={{ verticalAlign: 'text-bottom', marginRight: 8, color: 'var(--rixa-blue)' }}
              />
              8. Request History
            </h2>
            <RequestTimeline history={reqData.statusHistory} />
          </div>
        </div>

        {/* Right Column: Admin Actions & Deliverables */}
        <div className={styles.formStack}>
          {/* Action 1 & 2: Assign Designer & Update Status */}
          <div className={styles.panel}>
            <h2 className={styles.panelTitle}>
              <UserCheck
                size={16}
                style={{ verticalAlign: 'text-bottom', marginRight: 8, color: 'var(--rixa-blue)' }}
              />
              Assign Designer &amp; Update Status
            </h2>

            <div className={styles.formStack}>
              <div>
                <label className="rixa-label" htmlFor="assignDesigner">
                  Assigned RIXA Designer
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <select
                    id="assignDesigner"
                    className="rixa-select"
                    value={assignedDesignerId}
                    onChange={(e) => setAssignedDesignerId(e.target.value)}
                  >
                    <option value="">Unassigned</option>
                    {designers.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.username || d.email || d.role})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={handleAssignDesigner}
                    className="rixa-btn rixa-btn-secondary"
                  >
                    Assign
                  </button>
                </div>
              </div>

              <div>
                <label className="rixa-label" htmlFor="reqStatus">
                  Request Status
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <select
                    id="reqStatus"
                    className="rixa-select"
                    value={selectedStatus}
                    onChange={(e) => setSelectedStatus(e.target.value)}
                  >
                    {REQUEST_STATUSES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleUpdateStatus(selectedStatus)}
                    className="rixa-btn rixa-btn-primary"
                  >
                    Update
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Action 4 & 5: Upload Final / Revised Poster Deliverables */}
          <div className={styles.panel}>
            <h2 className={styles.panelTitle}>
              <Upload
                size={16}
                style={{ verticalAlign: 'text-bottom', marginRight: 8, color: 'var(--rixa-orange)' }}
              />
              Upload Final or Revised Poster
            </h2>

            {!storageConfigured && (
              <div className={styles.alertError}>
                File storage is not configured. Configure Cloudinary credentials in environment
                variables to upload deliverables.
              </div>
            )}

            <form onSubmit={handleUploadDeliverable} className={styles.formStack}>
              <div>
                <label className="rixa-label">
                  Select Poster Files (PNG, JPG, PDF — multiple allowed)
                </label>
                <label
                  className="rixa-btn rixa-btn-secondary"
                  style={{ width: '100%', cursor: storageConfigured ? 'pointer' : 'not-allowed' }}
                >
                  <Upload size={15} />
                  Choose Final Poster Files
                  <input
                    type="file"
                    multiple
                    accept=".png,.jpg,.jpeg,.pdf"
                    style={{ display: 'none' }}
                    disabled={!storageConfigured || uploadingDeliverable}
                    onChange={handleSelectDeliverables}
                  />
                </label>
              </div>

              {selectedFiles.length > 0 && (
                <div style={{ display: 'grid', gap: 8 }}>
                  {selectedFiles.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: 8,
                        border: '1px solid var(--border-color)',
                        borderRadius: 'var(--radius-sm)',
                        background: '#FAFBFD',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                        {item.previewUrl ? (
                          <img
                            src={item.previewUrl}
                            alt={item.file.name}
                            style={{ width: 42, height: 42, objectFit: 'cover', borderRadius: 6 }}
                          />
                        ) : (
                          <FileText size={20} color="#159BD0" />
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: 13,
                              fontWeight: 600,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {item.file.name}
                          </div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            {formatBytes(item.file.size)}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeSelectedDeliverable(item.id)}
                        className="rixa-btn rixa-btn-danger rixa-btn-sm"
                        aria-label="Remove file"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div>
                <label className="rixa-label" htmlFor="versionLabel">
                  Version Label (Optional)
                </label>
                <input
                  id="versionLabel"
                  className="rixa-input"
                  placeholder={`e.g. v${(reqData.currentDeliverableVersion || 0) + 1} — Final Print & Social Media`}
                  value={versionLabel}
                  onChange={(e) => setVersionLabel(e.target.value)}
                />
              </div>

              <div>
                <label className="rixa-label" htmlFor="deliveryMessage">
                  Delivery Message for Requester (Optional)
                </label>
                <textarea
                  id="deliveryMessage"
                  rows={2}
                  className="rixa-textarea"
                  placeholder="Any notes about the delivered files..."
                  value={deliveryMessage}
                  onChange={(e) => setDeliveryMessage(e.target.value)}
                />
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={markCompletedOnUpload}
                  onChange={(e) => setMarkCompletedOnUpload(e.target.checked)}
                />
                <span>Mark request as Completed immediately after upload</span>
              </label>

              <button
                type="submit"
                disabled={selectedFiles.length === 0 || uploadingDeliverable || !storageConfigured}
                className="rixa-btn rixa-btn-creative"
              >
                <Upload size={16} />
                {uploadingDeliverable ? 'Uploading Deliverable...' : 'Upload Deliverable'}
              </button>
            </form>

            {(reqData.deliverables?.length || 0) > 0 && (
              <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--border-color)' }}>
                <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>
                  Delivered Versions ({reqData.deliverables.length})
                </div>
                <div style={{ display: 'grid', gap: 10 }}>
                  {reqData.deliverables.map((del) => (
                    <div
                      key={del.id}
                      style={{
                        padding: 12,
                        border: '1px solid var(--border-color)',
                        borderRadius: 'var(--radius-sm)',
                        background: del.isLatest ? '#F4FAFE' : '#FAFBFD',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          marginBottom: 6,
                        }}
                      >
                        <strong style={{ fontSize: 13.5 }}>
                          {del.versionLabel || `v${del.versionNumber}`}
                        </strong>
                        {del.isLatest && (
                          <span className="rixa-badge rixa-badge-green">Latest Version</span>
                        )}
                      </div>
                      {del.deliveryMessage && (
                        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 8 }}>
                          {del.deliveryMessage}
                        </div>
                      )}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {del.files.map((f) => (
                          <a
                            key={f.id}
                            href={`/api/files/deliverable/${f.id}?download=1`}
                            className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                          >
                            <Download size={13} />
                            {f.fileName} ({f.fileFormat})
                          </a>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Action 3: Request More Information & Notes */}
          <div className={styles.panel}>
            <h2 className={styles.panelTitle}>
              <MessageSquare
                size={16}
                style={{ verticalAlign: 'text-bottom', marginRight: 8, color: 'var(--rixa-blue)' }}
              />
              Request More Info &amp; Communication
            </h2>

            <form onSubmit={handleRequestInfo} className={styles.formStack} style={{ marginBottom: 18 }}>
              <div>
                <label className="rixa-label" htmlFor="infoRequestMsg">
                  Ask Requester for Missing Information
                </label>
                <textarea
                  id="infoRequestMsg"
                  rows={2}
                  className="rixa-textarea"
                  placeholder="Describe what details, photos, or logos are missing..."
                  value={infoMessage}
                  onChange={(e) => setInfoMessage(e.target.value)}
                />
              </div>
              <button
                type="submit"
                disabled={busyAction || !infoMessage.trim()}
                className="rixa-btn rixa-btn-secondary rixa-btn-sm"
              >
                <Send size={14} />
                Request More Information
              </button>
            </form>

            <form
              onSubmit={handleAddNote}
              className={styles.formStack}
              style={{ paddingTop: 14, borderTop: '1px solid var(--border-color)' }}
            >
              <div>
                <label className="rixa-label" htmlFor="adminNoteMsg">
                  Add Update or Internal Team Note
                </label>
                <textarea
                  id="adminNoteMsg"
                  rows={2}
                  className="rixa-textarea"
                  placeholder="Write a progress note..."
                  value={noteMessage}
                  onChange={(e) => setNoteMessage(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={isInternalNote}
                    onChange={(e) => setIsInternalNote(e.target.checked)}
                  />
                  <span>Internal RIXA team note only</span>
                </label>
                <button
                  type="submit"
                  disabled={busyAction || !noteMessage.trim()}
                  className="rixa-btn rixa-btn-primary rixa-btn-sm"
                >
                  Save Note
                </button>
              </div>
            </form>

            {(reqData.messages?.length || 0) > 0 && (
              <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--border-color)', display: 'grid', gap: 8 }}>
                {reqData.messages.map((msg) => (
                  <div
                    key={msg.id}
                    style={{
                      padding: 10,
                      borderRadius: 'var(--radius-sm)',
                      background: msg.isInternal ? '#FEF2F2' : '#FAFBFD',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 3 }}>
                      <strong>
                        {msg.author?.name} {msg.isInternal ? '(Internal)' : ''}
                      </strong>
                      <span style={{ color: 'var(--text-muted)' }}>{formatDate(msg.createdAt)}</span>
                    </div>
                    <div style={{ fontSize: 13, whiteSpace: 'pre-wrap' }}>{msg.body}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
