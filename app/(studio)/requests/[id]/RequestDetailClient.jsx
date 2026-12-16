'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  Download,
  ExternalLink,
  FileText,
  History,
  MessageSquare,
  RefreshCw,
  Send,
  Upload,
} from 'lucide-react';
import { ATTACHMENT_CATEGORY_MAP, REQUEST_FOR_MAP } from '@/lib/request-config';
import StatusBadge from '@/components/StatusBadge';
import RequestTimeline from '@/components/RequestTimeline';
import styles from '../../studioPages.module.css';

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

export default function RequestDetailClient({ initialRequest }) {
  const [reqData, setReqData] = useState(initialRequest);
  const [replyText, setReplyText] = useState('');
  const [replyAttachments, setReplyAttachments] = useState([]);
  const [uploadingReplyFile, setUploadingReplyFile] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);

  const [showRevisionForm, setShowRevisionForm] = useState(false);
  const [revisionReason, setRevisionReason] = useState('');
  const [submittingRevision, setSubmittingRevision] = useState(false);

  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const latestDeliverable =
    reqData.deliverables?.find((d) => d.isLatest) || reqData.deliverables?.[0] || null;
  const previousDeliverables = (reqData.deliverables || []).filter(
    (d) => latestDeliverable && d.id !== latestDeliverable.id
  );

  async function handleReplyFileUpload(e) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setFeedback({ type: '', text: '' });
    setUploadingReplyFile(true);
    try {
      const uploaded = [];
      for (const file of files) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('category', 'OTHER');
        const res = await fetch('/api/uploads', { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Upload failed.');
        uploaded.push(data.attachment);
      }
      setReplyAttachments((prev) => [...prev, ...uploaded]);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Failed to upload file.' });
    } finally {
      setUploadingReplyFile(false);
      e.target.value = '';
    }
  }

  async function handleSendReply(e) {
    e.preventDefault();
    if (!replyText.trim()) return;
    setFeedback({ type: '', text: '' });
    setSendingReply(true);
    try {
      const res = await fetch(`/api/requests/${reqData.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'requester_reply',
          message: replyText.trim(),
          attachments: replyAttachments,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Failed to submit reply.' });
        return;
      }
      setReqData(data.request);
      setReplyText('');
      setReplyAttachments([]);
      setFeedback({
        type: 'success',
        text: 'Your response has been sent to the RIXA design team.',
      });
    } finally {
      setSendingReply(false);
    }
  }

  async function handleSubmitRevision(e) {
    e.preventDefault();
    if (!revisionReason.trim()) return;
    setFeedback({ type: '', text: '' });
    setSubmittingRevision(true);
    try {
      const res = await fetch(`/api/requests/${reqData.id}/revisions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: revisionReason.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Failed to request revision.' });
        return;
      }

      const refreshed = await fetch(`/api/requests/${reqData.id}`);
      const refreshedData = await refreshed.json();
      if (refreshed.ok && refreshedData.request) {
        setReqData(refreshedData.request);
      }
      setRevisionReason('');
      setShowRevisionForm(false);
      setFeedback({
        type: 'success',
        text: 'Revision request sent. Our RIXA design team will review your feedback and upload an updated version.',
      });
    } finally {
      setSubmittingRevision(false);
    }
  }

  const guests = Array.isArray(reqData.guestsData) ? reqData.guestsData : [];
  const coordinators = Array.isArray(reqData.coordinatorsData) ? reqData.coordinatorsData : [];
  const extraDetails = reqData.extraDetails && typeof reqData.extraDetails === 'object' ? reqData.extraDetails : {};

  return (
    <div>
      <div className={styles.pageHeader}>
        <div>
          <Link
            href="/requests"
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
            Back to My Requests
          </Link>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            <h1 className={styles.pageTitle} style={{ margin: 0 }}>
              {reqData.posterTitle}
            </h1>
            <StatusBadge status={reqData.status} />
          </div>
          <p className={styles.pageSubtitle} style={{ marginTop: 4 }}>
            Request ID: <strong>{reqData.requestNumber}</strong> • Submitted{' '}
            {formatDate(reqData.submittedAt)}
            {reqData.assignedDesigner?.name
              ? ` • Assigned Designer: ${reqData.assignedDesigner.name}`
              : ''}
          </p>
        </div>
      </div>

      {feedback.text && (
        <div className={feedback.type === 'error' ? styles.alertError : styles.alertSuccess}>
          {feedback.text}
        </div>
      )}

      {reqData.status === 'NEED_MORE_INFO' && (
        <div
          className={styles.panel}
          style={{
            marginBottom: 22,
            borderColor: '#FDBA74',
            background: '#FFFBEB',
          }}
        >
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginBottom: 12 }}>
            <AlertCircle size={20} color="#D97706" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#92400E' }}>
                Action Needed: RIXA Team Requested Additional Information
              </h2>
              <p style={{ margin: '4px 0 0 0', fontSize: 13.5, color: '#78350F' }}>
                Please review the latest message below and send your reply or missing attachments.
              </p>
            </div>
          </div>

          <form onSubmit={handleSendReply} className={styles.formStack}>
            <textarea
              required
              rows={3}
              className="rixa-textarea"
              placeholder="Write your clarification or missing details here..."
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
            />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              <label className="rixa-btn rixa-btn-secondary rixa-btn-sm" style={{ cursor: 'pointer' }}>
                <Upload size={14} />
                {uploadingReplyFile ? 'Uploading...' : 'Attach Additional Files'}
                <input
                  type="file"
                  multiple
                  accept=".jpg,.jpeg,.png,.webp,.svg,.pdf"
                  style={{ display: 'none' }}
                  disabled={uploadingReplyFile}
                  onChange={handleReplyFileUpload}
                />
              </label>
              {replyAttachments.length > 0 && (
                <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  {replyAttachments.length} file(s) ready to attach
                </span>
              )}
              <button
                type="submit"
                disabled={sendingReply}
                className="rixa-btn rixa-btn-primary rixa-btn-sm"
                style={{ marginLeft: 'auto' }}
              >
                <Send size={14} />
                {sendingReply ? 'Sending...' : 'Send Response to RIXA'}
              </button>
            </div>
          </form>
        </div>
      )}

      {latestDeliverable && (
        <div className={styles.panel} style={{ marginBottom: 24 }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              marginBottom: 16,
            }}
          >
            <div>
              <h2 className={styles.panelTitle} style={{ margin: 0 }}>
                Final Poster Deliverable ({latestDeliverable.versionLabel || `v${latestDeliverable.versionNumber}`})
              </h2>
              <p style={{ margin: '4px 0 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
                Delivered on {formatDate(latestDeliverable.createdAt)}
                {latestDeliverable.uploadedBy?.name ? ` by ${latestDeliverable.uploadedBy.name}` : ''}
              </p>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {latestDeliverable.files?.[0] && (
                <a
                  href={`/api/files/deliverable/${latestDeliverable.files[0].id}?download=1`}
                  className="rixa-btn rixa-btn-success"
                >
                  <Download size={16} />
                  Download Poster
                </a>
              )}
              <button
                type="button"
                className="rixa-btn rixa-btn-secondary"
                onClick={() => setShowRevisionForm((v) => !v)}
              >
                <RefreshCw size={15} />
                Request Revision
              </button>
            </div>
          </div>

          {latestDeliverable.deliveryMessage && (
            <div className={styles.alertSuccess} style={{ marginBottom: 16 }}>
              <strong>Note from RIXA Design Team:</strong> {latestDeliverable.deliveryMessage}
            </div>
          )}

          {showRevisionForm && (
            <form
              onSubmit={handleSubmitRevision}
              style={{
                padding: 16,
                background: '#FAFBFD',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-md)',
                marginBottom: 18,
                display: 'grid',
                gap: 12,
              }}
            >
              <label className="rixa-label" htmlFor="revisionReason" style={{ margin: 0 }}>
                Explain what needs to be corrected or updated
              </label>
              <textarea
                id="revisionReason"
                required
                rows={3}
                className="rixa-textarea"
                placeholder="e.g. Please update the chief guest designation and adjust the event start time to 10:30 AM."
                value={revisionReason}
                onChange={(e) => setRevisionReason(e.target.value)}
              />
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                  onClick={() => setShowRevisionForm(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingRevision}
                  className="rixa-btn rixa-btn-primary rixa-btn-sm"
                >
                  {submittingRevision ? 'Submitting...' : 'Submit Revision Request'}
                </button>
              </div>
            </form>
          )}

          <div className={styles.grid2}>
            {(latestDeliverable.files || []).map((file) => {
              const isPdf = file.mimeType === 'application/pdf';
              const viewUrl = `/api/files/deliverable/${file.id}`;
              const downloadUrl = `/api/files/deliverable/${file.id}?download=1`;

              return (
                <div
                  key={file.id}
                  style={{
                    border: '1px solid var(--border-color)',
                    borderRadius: 'var(--radius-md)',
                    overflow: 'hidden',
                    background: '#FFFFFF',
                  }}
                >
                  <div
                    style={{
                      height: 300,
                      background: '#F4F8FC',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      overflow: 'hidden',
                    }}
                  >
                    {isPdf ? (
                      <iframe
                        src={viewUrl}
                        title={file.fileName}
                        style={{ width: '100%', height: '100%', border: 'none' }}
                      />
                    ) : (
                      <img
                        src={viewUrl}
                        alt={file.fileName}
                        style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                      />
                    )}
                  </div>
                  <div
                    style={{
                      padding: 12,
                      borderTop: '1px solid var(--border-color)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 700,
                          fontSize: 13,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {file.fileName}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {file.fileFormat} • {formatBytes(file.fileSize)}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <a
                        href={viewUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                        title="Open preview"
                      >
                        <ExternalLink size={14} />
                      </a>
                      <a href={downloadUrl} className="rixa-btn rixa-btn-primary rixa-btn-sm">
                        <Download size={14} />
                        Download
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {previousDeliverables.length > 0 && (
            <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--border-color)' }}>
              <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 10 }}>
                Previous Deliverable Versions
              </div>
              <div style={{ display: 'grid', gap: 8 }}>
                {previousDeliverables.map((ver) => (
                  <div
                    key={ver.id}
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '10px 12px',
                      background: '#FAFBFD',
                      border: '1px solid var(--border-color)',
                      borderRadius: 'var(--radius-sm)',
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: 13 }}>
                        {ver.versionLabel || `v${ver.versionNumber}`}
                      </strong>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 8 }}>
                        {formatDate(ver.createdAt)}
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {ver.files.map((f) => (
                        <a
                          key={f.id}
                          href={`/api/files/deliverable/${f.id}?download=1`}
                          className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                        >
                          <Download size={13} />
                          {f.fileFormat}
                        </a>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className={styles.grid2} style={{ alignItems: 'start' }}>
        <div className={styles.formStack}>
          <div className={styles.panel}>
            <h2 className={styles.panelTitle}>Request Details</h2>
            <div style={{ display: 'grid', gap: 10, fontSize: 14 }}>
              <div>
                <strong>Department:</strong> {reqData.department?.name} ({reqData.school?.name})
              </div>
              <div>
                <strong>Requesting For:</strong>{' '}
                {REQUEST_FOR_MAP[reqData.requestingFor]?.label || reqData.requestingFor}
                {reqData.targetName ? ` — ${reqData.targetName}` : ''}
                {reqData.targetContact ? ` (${reqData.targetContact})` : ''}
              </div>
              <div>
                <strong>Category &amp; Purpose:</strong> {reqData.category} —{' '}
                {reqData.purpose === 'Other' && reqData.customPurpose
                  ? `Other: ${reqData.customPurpose}`
                  : reqData.purpose}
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
              {(reqData.eventDate || reqData.startTime || reqData.venue) && (
                <div>
                  <strong>Schedule &amp; Venue:</strong>{' '}
                  {[
                    reqData.eventDate ? formatDate(reqData.eventDate) : '',
                    reqData.startTime && reqData.endTime
                      ? `${reqData.startTime} - ${reqData.endTime}`
                      : reqData.startTime,
                    reqData.venue,
                  ]
                    .filter(Boolean)
                    .join(' • ')}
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
                      <strong>Role / Award:</strong> {extraDetails.designationOrRole}
                    </div>
                  )}
                  {extraDetails.packageOrScore && (
                    <div>
                      <strong>Package / Score:</strong> {extraDetails.packageOrScore}
                    </div>
                  )}
                </div>
              )}
              {reqData.description && (
                <div style={{ whiteSpace: 'pre-wrap' }}>
                  <strong>Description:</strong>
                  <div style={{ color: 'var(--text-secondary)', marginTop: 4 }}>
                    {reqData.description}
                  </div>
                </div>
              )}
              {guests.length > 0 && (
                <div>
                  <strong>Chief Guests / Guests of Honour:</strong>
                  <ul style={{ margin: '4px 0 0 0', paddingLeft: 18 }}>
                    {guests.map((g, i) => (
                      <li key={i}>
                        {g.roleType}: {g.name}
                        {g.designation ? `, ${g.designation}` : ''}
                        {g.institution ? ` (${g.institution})` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {coordinators.length > 0 && (
                <div>
                  <strong>Convenors &amp; Coordinators:</strong>
                  <ul style={{ margin: '4px 0 0 0', paddingLeft: 18 }}>
                    {coordinators.map((c, i) => (
                      <li key={i}>
                        {c.roleType}: {c.name}
                        {c.designation ? `, ${c.designation}` : ''}
                        {c.contact ? ` • ${c.contact}` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {reqData.contactNumber && (
                <div>
                  <strong>Contact Number:</strong> {reqData.contactNumber}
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
              {reqData.otherImportantInfo && (
                <div>
                  <strong>Other Important Information:</strong> {reqData.otherImportantInfo}
                </div>
              )}
              {reqData.additionalInstructions && (
                <div>
                  <strong>Additional Instructions:</strong>
                  <div style={{ color: 'var(--text-secondary)', marginTop: 4, whiteSpace: 'pre-wrap' }}>
                    {reqData.additionalInstructions}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className={styles.panel}>
            <h2 className={styles.panelTitle}>
              Uploaded Source Assets ({reqData.attachments?.length || 0})
            </h2>
            {!reqData.attachments || reqData.attachments.length === 0 ? (
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)' }}>
                No source assets were attached to this request.
              </p>
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                {reqData.attachments.map((att) => (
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
                      <FileText size={18} color="#159BD0" />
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
                    <a
                      href={`/api/files/attachment/${att.id}?download=1`}
                      className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                    >
                      <Download size={13} />
                      Download
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className={styles.formStack}>
          <div className={styles.panel}>
            <h2 className={styles.panelTitle}>
              <MessageSquare
                size={17}
                style={{ verticalAlign: 'text-bottom', marginRight: 8, color: 'var(--rixa-blue)' }}
              />
              Messages &amp; Updates
            </h2>
            {!reqData.messages || reqData.messages.length === 0 ? (
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-muted)' }}>
                No messages from the RIXA team yet.
              </p>
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                {reqData.messages.map((msg) => (
                  <div
                    key={msg.id}
                    style={{
                      padding: 12,
                      borderRadius: 'var(--radius-sm)',
                      background:
                        msg.messageType === 'ADMIN_INFO_REQUEST'
                          ? '#FFFBEB'
                          : msg.messageType === 'REQUESTER_RESPONSE'
                            ? '#F0F9FF'
                            : '#FAFBFD',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 8,
                        fontSize: 12,
                        marginBottom: 4,
                      }}
                    >
                      <strong>{msg.author?.name || 'RIXA Team'}</strong>
                      <span style={{ color: 'var(--text-muted)' }}>
                        {formatDate(msg.createdAt)}
                      </span>
                    </div>
                    <div style={{ fontSize: 13.5, whiteSpace: 'pre-wrap' }}>{msg.body}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={styles.panel}>
            <h2 className={styles.panelTitle}>
              <History
                size={17}
                style={{ verticalAlign: 'text-bottom', marginRight: 8, color: 'var(--rixa-blue)' }}
              />
              Request History
            </h2>
            <RequestTimeline history={reqData.statusHistory} />
          </div>
        </div>
      </div>
    </div>
  );
}
