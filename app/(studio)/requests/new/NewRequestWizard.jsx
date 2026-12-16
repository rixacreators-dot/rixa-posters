'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  FileText,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ATTACHMENT_CATEGORIES,
  ATTACHMENT_CATEGORY_MAP,
  POSTER_CATEGORIES,
  REQUEST_FOR_MAP,
  REQUEST_FOR_OPTIONS,
  getCategoryConfig,
} from '@/lib/request-config';
import studioStyles from '../../studioPages.module.css';
import styles from './new-request.module.css';

const STEPS = [
  { num: 1, title: 'Department Info' },
  { num: 2, title: 'Poster Requirements' },
  { num: 3, title: 'Event & Poster Details' },
  { num: 4, title: 'Upload Assets' },
  { num: 5, title: 'Review & Submit' },
];

const ROLE_LABELS = {
  STAFF: 'Staff',
  HOD: 'HOD',
  DEAN: 'Dean',
  ADMIN: 'RIXA Admin',
};

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function NewRequestWizard({
  user,
  schools = [],
  departments = [],
  storageConfigured = true,
}) {
  const [step, setStep] = useState(1);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submittedRequest, setSubmittedRequest] = useState(null);

  // Step 1
  const [schoolId, setSchoolId] = useState(user?.schoolId || '');
  const [departmentId, setDepartmentId] = useState(user?.departmentId || '');
  const [requestingFor, setRequestingFor] = useState('DEPARTMENT');
  const [targetName, setTargetName] = useState('');
  const [targetContact, setTargetContact] = useState('');

  // Step 2
  const [categorySlug, setCategorySlug] = useState('event-poster');
  const [purpose, setPurpose] = useState('Event Announcement');
  const [customPurpose, setCustomPurpose] = useState('');

  // Step 3
  const [posterTitle, setPosterTitle] = useState('');
  const [eventName, setEventName] = useState('');
  const [mainHeading, setMainHeading] = useState('');
  const [description, setDescription] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [venue, setVenue] = useState('');
  const [contactNumber, setContactNumber] = useState(user?.phone || '');
  const [registrationLink, setRegistrationLink] = useState('');
  const [otherImportantInfo, setOtherImportantInfo] = useState('');
  const [guestsData, setGuestsData] = useState([]);
  const [coordinatorsData, setCoordinatorsData] = useState([]);
  const [extraDetails, setExtraDetails] = useState({
    honoreeName: '',
    organizationName: '',
    designationOrRole: '',
    packageOrScore: '',
  });

  // Step 4
  const [uploadCategory, setUploadCategory] = useState('STUDENT_PHOTO');
  const [attachments, setAttachments] = useState([]);

  // Step 5
  const [additionalInstructions, setAdditionalInstructions] = useState('');

  const filteredDepartments = useMemo(() => {
    if (!schoolId) return [];
    return departments.filter((d) => d.schoolId === schoolId);
  }, [departments, schoolId]);

  const selectedSchool = schools.find((s) => s.id === schoolId);
  const selectedDepartment = filteredDepartments.find((d) => d.id === departmentId);
  const categoryConfig = getCategoryConfig(categorySlug);
  const requestForMeta = REQUEST_FOR_MAP[requestingFor];

  function handleSelectCategory(cat) {
    setCategorySlug(cat.slug);
    setPurpose(cat.purposes[0] || 'Other');
    setCustomPurpose('');
  }

  function validateCurrentStep(targetStep) {
    setError('');
    if (targetStep === 1) {
      if (!schoolId) return 'Please select your School.';
      if (!departmentId) return 'Please select your Department.';
      if (requestForMeta?.needsTarget && !targetName.trim()) {
        return `Please enter the ${requestForMeta.targetLabel}.`;
      }
    }
    if (targetStep === 2) {
      if (!categorySlug) return 'Please select a Poster Category.';
      if (!purpose) return 'Please select a Purpose of Poster.';
      if (purpose === 'Other' && !customPurpose.trim()) {
        return 'Please describe the custom purpose for this poster.';
      }
    }
    if (targetStep === 3) {
      if (!posterTitle.trim() || posterTitle.trim().length < 2) {
        return 'Poster Title is required.';
      }
      if (categoryConfig.sections.eventScheduleRequired && !eventName.trim()) {
        return `Event Name is required for ${categoryConfig.name}.`;
      }
      if (categoryConfig.sections.eventScheduleRequired && !eventDate) {
        return `Event Date is required for ${categoryConfig.name}.`;
      }
      if (categoryConfig.sections.venueRequired && !venue.trim()) {
        return `Venue is required for ${categoryConfig.name}.`;
      }
      if (registrationLink.trim() && !/^https?:\/\/.+/i.test(registrationLink.trim())) {
        return 'Registration Link must start with http:// or https://';
      }
    }
    return '';
  }

  function goNext() {
    const err = validateCurrentStep(step);
    if (err) {
      setError(err);
      return;
    }
    setStep((s) => Math.min(5, s + 1));
  }

  function goBack() {
    setError('');
    setStep((s) => Math.max(1, s - 1));
  }

  async function uploadSingleFile(file, category) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('category', category);

    const res = await fetch('/api/uploads', { method: 'POST', body: formData });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || `Failed to upload ${file.name}`);
    }

    const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : null;
    return {
      ...data.attachment,
      localId: data.attachment.storageKey || crypto.randomUUID(),
      previewUrl,
    };
  }

  async function handleFileSelect(e) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setError('');
    setUploading(true);
    try {
      const uploaded = [];
      for (const file of files) {
        const item = await uploadSingleFile(file, uploadCategory);
        uploaded.push(item);
      }
      setAttachments((prev) => [...prev, ...uploaded]);
    } catch (err) {
      setError(err.message || 'File upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleReplaceAttachment(localId, e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const existing = attachments.find((a) => a.localId === localId);
    if (!existing) return;

    setError('');
    setUploading(true);
    try {
      const replacement = await uploadSingleFile(file, existing.category);
      if (existing.previewUrl) URL.revokeObjectURL(existing.previewUrl);
      setAttachments((prev) => prev.map((a) => (a.localId === localId ? replacement : a)));
    } catch (err) {
      setError(err.message || 'Failed to replace attachment.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  function handleRemoveAttachment(localId) {
    setAttachments((prev) => {
      const target = prev.find((a) => a.localId === localId);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((a) => a.localId !== localId);
    });
  }

  function addGuest() {
    setGuestsData((prev) => [
      ...prev,
      { roleType: 'Chief Guest', name: '', designation: '', institution: '' },
    ]);
  }

  function updateGuest(idx, key, val) {
    setGuestsData((prev) => prev.map((item, i) => (i === idx ? { ...item, [key]: val } : item)));
  }

  function removeGuest(idx) {
    setGuestsData((prev) => prev.filter((_, i) => i !== idx));
  }

  function addCoordinator() {
    setCoordinatorsData((prev) => [
      ...prev,
      { roleType: 'Staff Coordinator', name: '', designation: '', contact: '' },
    ]);
  }

  function updateCoordinator(idx, key, val) {
    setCoordinatorsData((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [key]: val } : item))
    );
  }

  function removeCoordinator(idx) {
    setCoordinatorsData((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmitRequest() {
    for (const s of [1, 2, 3]) {
      const err = validateCurrentStep(s);
      if (err) {
        setStep(s);
        setError(err);
        return;
      }
    }

    setError('');
    setSubmitting(true);
    try {
      const cleanedGuests = guestsData.filter((g) => g.name.trim().length > 0);
      const cleanedCoordinators = coordinatorsData.filter((c) => c.name.trim().length > 0);
      const cleanExtras = Object.fromEntries(
        Object.entries(extraDetails).filter(([, v]) => String(v || '').trim().length > 0)
      );

      const payload = {
        schoolId,
        departmentId,
        requestingFor,
        targetName: requestForMeta?.needsTarget ? targetName.trim() : null,
        targetContact: requestForMeta?.needsTarget ? targetContact.trim() || null : null,
        categorySlug,
        purpose,
        customPurpose: purpose === 'Other' ? customPurpose.trim() : null,
        posterTitle: posterTitle.trim(),
        eventName: eventName.trim() || null,
        mainHeading: mainHeading.trim() || null,
        description: description.trim() || null,
        eventDate: eventDate || null,
        startTime: startTime.trim() || null,
        endTime: endTime.trim() || null,
        venue: venue.trim() || null,
        contactNumber: contactNumber.trim() || null,
        registrationLink: registrationLink.trim() || null,
        otherImportantInfo: otherImportantInfo.trim() || null,
        guestsData: cleanedGuests,
        coordinatorsData: cleanedCoordinators,
        extraDetails: cleanExtras,
        additionalInstructions: additionalInstructions.trim() || null,
        attachments: attachments.map((a) => ({
          category: a.category,
          fileName: a.fileName,
          mimeType: a.mimeType,
          fileSize: a.fileSize,
          width: a.width || null,
          height: a.height || null,
          storageProvider: a.storageProvider,
          storageKey: a.storageKey,
          resourceType: a.resourceType,
          deliveryType: a.deliveryType,
        })),
      };

      const res = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to submit poster request.');
        setSubmitting(false);
        return;
      }

      setSubmittedRequest(data.request);
    } catch {
      setError('Network error while submitting your poster request.');
      setSubmitting(false);
    }
  }

  if (submittedRequest) {
    return (
      <div className={styles.successCard}>
        <div
          style={{
            width: 58,
            height: 58,
            borderRadius: '50%',
            background: 'var(--rixa-green-soft)',
            color: '#537412',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 16,
          }}
        >
          <CheckCircle2 size={30} />
        </div>
        <div
          style={{
            display: 'inline-block',
            padding: '5px 14px',
            borderRadius: 999,
            background: 'var(--rixa-blue-soft)',
            color: '#0B6F99',
            fontWeight: 800,
            fontSize: 13,
            marginBottom: 14,
          }}
        >
          Request ID: {submittedRequest.requestNumber}
        </div>
        <h1 style={{ margin: '0 0 10px 0', fontSize: 23, fontWeight: 800 }}>
          Your poster request has been submitted successfully!
        </h1>
        <p style={{ margin: '0 0 26px 0', fontSize: 14.5, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          Our RIXA design team will review your requirements and update the poster status here.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
          <Link href={`/requests/${submittedRequest.id}`} className="rixa-btn rixa-btn-primary">
            View Request Details
          </Link>
          <Link href="/dashboard" className="rixa-btn rixa-btn-secondary">
            Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.wrapper}>
      <div className={studioStyles.pageHeader}>
        <div>
          <h1 className={studioStyles.pageTitle}>New Poster Request</h1>
          <p className={studioStyles.pageSubtitle}>
            Provide your requirements in 5 quick steps so the RIXA design team can prepare your
            poster accurately.
          </p>
        </div>
      </div>

      <div className={styles.stepper} aria-label="Request form steps">
        {STEPS.map((s) => {
          const isCurrent = step === s.num;
          const isDone = step > s.num;
          return (
            <button
              key={s.num}
              type="button"
              disabled={s.num > step}
              onClick={() => {
                if (s.num < step) {
                  setError('');
                  setStep(s.num);
                }
              }}
              className={`${styles.stepItem} ${isCurrent ? styles.stepActive : ''} ${
                isDone ? styles.stepDone : ''
              }`}
            >
              <span className={styles.stepNum}>{isDone ? <Check size={14} /> : s.num}</span>
              <span className={styles.stepLabel}>{s.title}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className={studioStyles.alertError} role="alert" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      <div className={styles.card}>
        {step === 1 && (
          <div>
            <h2 className={styles.sectionTitle}>Step 1 — Department Information</h2>
            <p className={styles.sectionDesc}>
              Confirm your details, select your School and Department, and indicate who this poster
              is for.
            </p>

            <div className={styles.infoBanner}>
              <div>
                <div className={styles.infoLabel}>Requester Name</div>
                <div className={styles.infoValue}>{user?.name}</div>
              </div>
              <div>
                <div className={styles.infoLabel}>Username / Account</div>
                <div className={styles.infoValue}>{user?.username || user?.email || '—'}</div>
              </div>
              <div>
                <div className={styles.infoLabel}>User Role</div>
                <div className={styles.infoValue}>{ROLE_LABELS[user?.role] || user?.role}</div>
              </div>
            </div>

            {schools.length === 0 ? (
              <div className={studioStyles.alertError}>
                No Schools or Departments are configured yet. Please contact a RIXA Administrator to
                add institutional schools and departments in Admin Settings.
              </div>
            ) : (
              <div className={studioStyles.grid2}>
                <div>
                  <label className="rixa-label" htmlFor="reqSchool">
                    School *
                  </label>
                  <select
                    id="reqSchool"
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
                  <label className="rixa-label" htmlFor="reqDepartment">
                    Department *
                  </label>
                  <select
                    id="reqDepartment"
                    className="rixa-select"
                    value={departmentId}
                    disabled={!schoolId}
                    onChange={(e) => setDepartmentId(e.target.value)}
                  >
                    <option value="">
                      {schoolId ? 'Select Department' : 'Select a School first'}
                    </option>
                    {filteredDepartments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className={styles.subSection}>
              <label className="rixa-label">Requesting For *</label>
              <div className={styles.choiceGrid}>
                {REQUEST_FOR_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setRequestingFor(opt.value)}
                    className={`${styles.choiceCard} ${
                      requestingFor === opt.value ? styles.choiceCardActive : ''
                    }`}
                  >
                    <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-primary)' }}>
                      {opt.label}
                    </div>
                  </button>
                ))}
              </div>

              {requestForMeta?.needsTarget && (
                <div className={studioStyles.grid2} style={{ marginTop: 16 }}>
                  <div>
                    <label className="rixa-label" htmlFor="targetName">
                      {requestForMeta.targetLabel} *
                    </label>
                    <input
                      id="targetName"
                      className="rixa-input"
                      placeholder={`Enter ${requestForMeta.targetLabel.toLowerCase()}`}
                      value={targetName}
                      onChange={(e) => setTargetName(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="rixa-label" htmlFor="targetContact">
                      {requestForMeta.contactLabel} (Optional)
                    </label>
                    <input
                      id="targetContact"
                      className="rixa-input"
                      placeholder="Email or phone number"
                      value={targetContact}
                      onChange={(e) => setTargetContact(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 className={styles.sectionTitle}>Step 2 — Poster Requirements</h2>
            <p className={styles.sectionDesc}>
              Choose the poster category and purpose so only relevant detail fields are displayed
              next.
            </p>

            <div>
              <label className="rixa-label">Poster Category *</label>
              <div className={styles.choiceGrid}>
                {POSTER_CATEGORIES.map((cat) => (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => handleSelectCategory(cat)}
                    className={`${styles.choiceCard} ${
                      categorySlug === cat.slug ? styles.choiceCardActive : ''
                    }`}
                  >
                    <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-primary)' }}>
                      {cat.name}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                      {cat.description}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.subSection}>
              <label className="rixa-label" htmlFor="posterPurpose">
                Purpose of Poster ({categoryConfig.name}) *
              </label>
              <select
                id="posterPurpose"
                className="rixa-select"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
              >
                {categoryConfig.purposes.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>

              {purpose === 'Other' && (
                <div style={{ marginTop: 14 }}>
                  <label className="rixa-label" htmlFor="customPurpose">
                    Describe Custom Purpose *
                  </label>
                  <textarea
                    id="customPurpose"
                    rows={3}
                    className="rixa-textarea"
                    placeholder="Briefly explain the purpose of this poster..."
                    value={customPurpose}
                    onChange={(e) => setCustomPurpose(e.target.value)}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <h2 className={styles.sectionTitle}>
              Step 3 — Event and Poster Details ({categoryConfig.name})
            </h2>
            <p className={styles.sectionDesc}>
              Fill in the text and details you want featured on the poster. Fields marked with * are
              required for this category.
            </p>

            <div className={studioStyles.formStack}>
              <div>
                <label className="rixa-label" htmlFor="posterTitle">
                  Poster Title *
                </label>
                <input
                  id="posterTitle"
                  className="rixa-input"
                  placeholder="e.g. National AI & Robotics Symposium 2026"
                  value={posterTitle}
                  onChange={(e) => setPosterTitle(e.target.value)}
                />
              </div>

              <div className={studioStyles.grid2}>
                {categoryConfig.sections.eventSchedule && (
                  <div>
                    <label className="rixa-label" htmlFor="eventName">
                      Event Name {categoryConfig.sections.eventScheduleRequired ? '*' : '(Optional)'}
                    </label>
                    <input
                      id="eventName"
                      className="rixa-input"
                      placeholder="Official name of the event"
                      value={eventName}
                      onChange={(e) => setEventName(e.target.value)}
                    />
                  </div>
                )}

                <div>
                  <label className="rixa-label" htmlFor="mainHeading">
                    Main Heading / Tagline (Optional)
                  </label>
                  <input
                    id="mainHeading"
                    className="rixa-input"
                    placeholder="e.g. Congratulations! / Call for Registration"
                    value={mainHeading}
                    onChange={(e) => setMainHeading(e.target.value)}
                  />
                </div>
              </div>

              {(categoryConfig.sections.achievementDetails ||
                categoryConfig.sections.placementDetails) && (
                <div className={styles.subSection} style={{ marginTop: 6, paddingTop: 14 }}>
                  <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 12 }}>
                    {categoryConfig.sections.placementDetails
                      ? 'Placement & Recruiter Details'
                      : 'Achievement / Recognition Details'}
                  </div>
                  <div className={studioStyles.grid2}>
                    <div>
                      <label className="rixa-label">
                        {categoryConfig.sections.placementDetails
                          ? 'Student / Placed Candidate Name'
                          : 'Achiever / Honoree Name'}
                      </label>
                      <input
                        className="rixa-input"
                        placeholder="Full name"
                        value={extraDetails.honoreeName}
                        onChange={(e) =>
                          setExtraDetails((p) => ({ ...p, honoreeName: e.target.value }))
                        }
                      />
                    </div>
                    <div>
                      <label className="rixa-label">
                        {categoryConfig.sections.placementDetails
                          ? 'Company / Recruiter Name'
                          : 'Awarding Body / Competition / Organization'}
                      </label>
                      <input
                        className="rixa-input"
                        placeholder="e.g. Microsoft / IEEE / Smart India Hackathon"
                        value={extraDetails.organizationName}
                        onChange={(e) =>
                          setExtraDetails((p) => ({ ...p, organizationName: e.target.value }))
                        }
                      />
                    </div>
                    <div>
                      <label className="rixa-label">
                        {categoryConfig.sections.placementDetails
                          ? 'Designation / Offered Role'
                          : 'Award / Rank / Designation'}
                      </label>
                      <input
                        className="rixa-input"
                        placeholder="e.g. Software Engineer / First Prize"
                        value={extraDetails.designationOrRole}
                        onChange={(e) =>
                          setExtraDetails((p) => ({ ...p, designationOrRole: e.target.value }))
                        }
                      />
                    </div>
                    <div>
                      <label className="rixa-label">
                        {categoryConfig.sections.placementDetails
                          ? 'CTC / Package / Batch (Optional)'
                          : 'CGPA / Grant / Year (Optional)'}
                      </label>
                      <input
                        className="rixa-input"
                        placeholder={
                          categoryConfig.sections.placementDetails
                            ? 'e.g. 14.5 LPA • 2026 Batch'
                            : 'e.g. 9.6 CGPA / 2026'
                        }
                        value={extraDetails.packageOrScore}
                        onChange={(e) =>
                          setExtraDetails((p) => ({ ...p, packageOrScore: e.target.value }))
                        }
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="rixa-label" htmlFor="description">
                  Description / Supporting Text
                </label>
                <textarea
                  id="description"
                  rows={4}
                  className="rixa-textarea"
                  placeholder="Write the exact highlights, citation, agenda, or body copy to appear on the poster..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              {categoryConfig.sections.eventSchedule && (
                <div className={studioStyles.grid2}>
                  <div>
                    <label className="rixa-label" htmlFor="eventDate">
                      Event Date {categoryConfig.sections.eventScheduleRequired ? '*' : '(Optional)'}
                    </label>
                    <input
                      id="eventDate"
                      type="date"
                      className="rixa-input"
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="rixa-label" htmlFor="venue">
                      Venue {categoryConfig.sections.venueRequired ? '*' : '(Optional)'}
                    </label>
                    <input
                      id="venue"
                      className="rixa-input"
                      placeholder="e.g. Main Auditorium, Block A"
                      value={venue}
                      onChange={(e) => setVenue(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="rixa-label" htmlFor="startTime">
                      Start Time (Optional)
                    </label>
                    <input
                      id="startTime"
                      type="time"
                      className="rixa-input"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="rixa-label" htmlFor="endTime">
                      End Time (Optional)
                    </label>
                    <input
                      id="endTime"
                      type="time"
                      className="rixa-input"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {categoryConfig.sections.guests && (
                <div className={styles.subSection}>
                  <div className={styles.subHeader}>
                    <div>
                      <strong style={{ fontSize: 14 }}>Chief Guests &amp; Guests of Honour</strong>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        Add one or more Chief Guests or Guests of Honour if applicable.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={addGuest}
                      className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                    >
                      <Plus size={14} />
                      Add Guest
                    </button>
                  </div>

                  {guestsData.map((guest, idx) => (
                    <div key={idx} className={styles.repeatableRow}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <select
                          className="rixa-select"
                          style={{ width: 190 }}
                          value={guest.roleType}
                          onChange={(e) => updateGuest(idx, 'roleType', e.target.value)}
                        >
                          <option value="Chief Guest">Chief Guest</option>
                          <option value="Guest of Honour">Guest of Honour</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => removeGuest(idx)}
                          className="rixa-btn rixa-btn-danger rixa-btn-sm"
                          aria-label="Remove guest"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <div className={studioStyles.grid3}>
                        <input
                          className="rixa-input"
                          placeholder="Guest Name *"
                          value={guest.name}
                          onChange={(e) => updateGuest(idx, 'name', e.target.value)}
                        />
                        <input
                          className="rixa-input"
                          placeholder="Designation"
                          value={guest.designation}
                          onChange={(e) => updateGuest(idx, 'designation', e.target.value)}
                        />
                        <input
                          className="rixa-input"
                          placeholder="Institution / Organization"
                          value={guest.institution}
                          onChange={(e) => updateGuest(idx, 'institution', e.target.value)}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {categoryConfig.sections.coordinators && (
                <div className={styles.subSection}>
                  <div className={styles.subHeader}>
                    <div>
                      <strong style={{ fontSize: 14 }}>
                        Convenors, Co-Convenors &amp; Staff Coordinators
                      </strong>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        Add multiple convenors or coordinators as required for the poster footer.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={addCoordinator}
                      className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                    >
                      <Plus size={14} />
                      Add Coordinator
                    </button>
                  </div>

                  {coordinatorsData.map((coord, idx) => (
                    <div key={idx} className={styles.repeatableRow}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <select
                          className="rixa-select"
                          style={{ width: 190 }}
                          value={coord.roleType}
                          onChange={(e) => updateCoordinator(idx, 'roleType', e.target.value)}
                        >
                          <option value="Convenor">Convenor</option>
                          <option value="Co-Convenor">Co-Convenor</option>
                          <option value="Staff Coordinator">Staff Coordinator</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => removeCoordinator(idx)}
                          className="rixa-btn rixa-btn-danger rixa-btn-sm"
                          aria-label="Remove coordinator"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <div className={studioStyles.grid3}>
                        <input
                          className="rixa-input"
                          placeholder="Name *"
                          value={coord.name}
                          onChange={(e) => updateCoordinator(idx, 'name', e.target.value)}
                        />
                        <input
                          className="rixa-input"
                          placeholder="Designation"
                          value={coord.designation}
                          onChange={(e) => updateCoordinator(idx, 'designation', e.target.value)}
                        />
                        <input
                          className="rixa-input"
                          placeholder="Contact Number / Email"
                          value={coord.contact}
                          onChange={(e) => updateCoordinator(idx, 'contact', e.target.value)}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className={studioStyles.grid2}>
                <div>
                  <label className="rixa-label" htmlFor="contactNumber">
                    Contact Number (Optional)
                  </label>
                  <input
                    id="contactNumber"
                    className="rixa-input"
                    placeholder="Phone number to display for inquiries"
                    value={contactNumber}
                    onChange={(e) => setContactNumber(e.target.value)}
                  />
                </div>

                {categoryConfig.sections.registrationLink && (
                  <div>
                    <label className="rixa-label" htmlFor="registrationLink">
                      Registration Link (Optional)
                    </label>
                    <input
                      id="registrationLink"
                      type="url"
                      className="rixa-input"
                      placeholder="https://forms.office.com/..."
                      value={registrationLink}
                      onChange={(e) => setRegistrationLink(e.target.value)}
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="rixa-label" htmlFor="otherImportantInfo">
                  Other Important Information (Optional)
                </label>
                <textarea
                  id="otherImportantInfo"
                  rows={2}
                  className="rixa-textarea"
                  placeholder="QR code notes, eligibility, prize pool, certificate info, etc."
                  value={otherImportantInfo}
                  onChange={(e) => setOtherImportantInfo(e.target.value)}
                />
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div>
            <h2 className={styles.sectionTitle}>Step 4 — Upload Assets</h2>
            <p className={styles.sectionDesc}>
              Upload student/staff/chief guest photographs, logos, signatures, supporting PDFs, or
              reference images for the RIXA design team.
            </p>

            {!storageConfigured && (
              <div className={studioStyles.alertError}>
                File storage provider is currently unconfigured. Contact a RIXA Administrator to
                configure Cloudinary credentials before uploading files.
              </div>
            )}

            <div className={styles.uploadDrop}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                <select
                  className="rixa-select"
                  style={{ width: 250 }}
                  value={uploadCategory}
                  onChange={(e) => setUploadCategory(e.target.value)}
                >
                  {ATTACHMENT_CATEGORIES.map((cat) => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </select>

                <label
                  className="rixa-btn rixa-btn-primary"
                  style={{ cursor: uploading || !storageConfigured ? 'not-allowed' : 'pointer' }}
                >
                  <Upload size={16} />
                  {uploading ? 'Uploading...' : 'Select Files to Upload'}
                  <input
                    type="file"
                    multiple
                    accept=".jpg,.jpeg,.png,.webp,.svg,.pdf"
                    style={{ display: 'none' }}
                    disabled={uploading || !storageConfigured}
                    onChange={handleFileSelect}
                  />
                </label>
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                Supported formats: JPG, PNG, WEBP, SVG (max 15 MB images) and PDF documents (max 25
                MB). Uploaded files are stored privately and accessible only to you and the RIXA
                design team.
              </div>
            </div>

            {attachments.length > 0 && (
              <div className={styles.attachmentList}>
                {attachments.map((att) => (
                  <div key={att.localId} className={styles.attachmentItem}>
                    <div className={styles.thumb}>
                      {att.previewUrl ? (
                        <img
                          src={att.previewUrl}
                          alt={att.fileName}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      ) : (
                        <FileText size={22} color="#159BD0" />
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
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
                      <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                        {ATTACHMENT_CATEGORY_MAP[att.category] || att.category} •{' '}
                        {formatBytes(att.fileSize)}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <label
                        className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                        title="Replace file"
                        style={{ cursor: 'pointer', padding: '6px 8px' }}
                      >
                        <RefreshCw size={13} />
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.webp,.svg,.pdf"
                          style={{ display: 'none' }}
                          onChange={(e) => handleReplaceAttachment(att.localId, e)}
                        />
                      </label>
                      <button
                        type="button"
                        className="rixa-btn rixa-btn-danger rixa-btn-sm"
                        style={{ padding: '6px 8px' }}
                        onClick={() => handleRemoveAttachment(att.localId)}
                        title="Remove file"
                        aria-label="Remove attachment"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {step === 5 && (
          <div>
            <h2 className={styles.sectionTitle}>Step 5 — Additional Instructions &amp; Review</h2>
            <p className={styles.sectionDesc}>
              Add any optional design preferences and review your request summary before submitting.
            </p>

            <div>
              <label className="rixa-label" htmlFor="additionalInstructions">
                Additional Instructions (Optional)
              </label>
              <textarea
                id="additionalInstructions"
                rows={4}
                className="rixa-textarea"
                placeholder="Share preferred design style, colour preferences, important text placement, or reference notes..."
                value={additionalInstructions}
                onChange={(e) => setAdditionalInstructions(e.target.value)}
              />
            </div>

            <div className={styles.summaryGrid}>
              <div className={styles.summaryBox}>
                <h3 className={styles.summaryTitle}>Department &amp; Requester</h3>
                <div style={{ fontSize: 14, display: 'grid', gap: 4 }}>
                  <div>
                    <strong>Requester:</strong> {user?.name} ({user?.username || user?.email || 'Account'}) —{' '}
                    {ROLE_LABELS[user?.role] || user?.role}
                  </div>
                  <div>
                    <strong>School &amp; Department:</strong> {selectedSchool?.name || '—'} /{' '}
                    {selectedDepartment?.name || '—'}
                  </div>
                  <div>
                    <strong>Requesting For:</strong> {requestForMeta?.label}
                    {requestForMeta?.needsTarget && targetName ? ` (${targetName})` : ''}
                  </div>
                </div>
              </div>

              <div className={styles.summaryBox}>
                <h3 className={styles.summaryTitle}>Poster Requirements &amp; Details</h3>
                <div style={{ fontSize: 14, display: 'grid', gap: 4 }}>
                  <div>
                    <strong>Category &amp; Purpose:</strong> {categoryConfig.name} —{' '}
                    {purpose === 'Other' ? `Other: ${customPurpose}` : purpose}
                  </div>
                  <div>
                    <strong>Poster Title:</strong> {posterTitle}
                  </div>
                  {eventName && (
                    <div>
                      <strong>Event Name:</strong> {eventName}
                    </div>
                  )}
                  {mainHeading && (
                    <div>
                      <strong>Main Heading:</strong> {mainHeading}
                    </div>
                  )}
                  {(eventDate || startTime || venue) && (
                    <div>
                      <strong>Schedule &amp; Venue:</strong>{' '}
                      {[eventDate, startTime && endTime ? `${startTime} - ${endTime}` : startTime, venue]
                        .filter(Boolean)
                        .join(' • ')}
                    </div>
                  )}
                  {description && (
                    <div>
                      <strong>Description:</strong> {description}
                    </div>
                  )}
                  {guestsData.filter((g) => g.name.trim()).length > 0 && (
                    <div>
                      <strong>Guests:</strong>{' '}
                      {guestsData
                        .filter((g) => g.name.trim())
                        .map((g) => `${g.roleType}: ${g.name}`)
                        .join(', ')}
                    </div>
                  )}
                  {coordinatorsData.filter((c) => c.name.trim()).length > 0 && (
                    <div>
                      <strong>Coordinators / Convenors:</strong>{' '}
                      {coordinatorsData
                        .filter((c) => c.name.trim())
                        .map((c) => `${c.roleType}: ${c.name}`)
                        .join(', ')}
                    </div>
                  )}
                </div>
              </div>

              <div className={styles.summaryBox}>
                <h3 className={styles.summaryTitle}>Uploaded Assets ({attachments.length})</h3>
                {attachments.length === 0 ? (
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                    No attachments uploaded.
                  </div>
                ) : (
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, display: 'grid', gap: 4 }}>
                    {attachments.map((att) => (
                      <li key={att.localId}>
                        {att.fileName} ({ATTACHMENT_CATEGORY_MAP[att.category] || att.category})
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {additionalInstructions.trim() && (
                <div className={styles.summaryBox}>
                  <h3 className={styles.summaryTitle}>Additional Instructions</h3>
                  <div style={{ fontSize: 14, whiteSpace: 'pre-wrap' }}>{additionalInstructions}</div>
                </div>
              )}
            </div>
          </div>
        )}

        <div className={styles.footerActions}>
          <div>
            {step > 1 && (
              <button type="button" onClick={goBack} className="rixa-btn rixa-btn-secondary">
                <ArrowLeft size={16} />
                {step === 5 ? 'Back / Edit Details' : 'Previous'}
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            {step < 5 ? (
              <button type="button" onClick={goNext} className="rixa-btn rixa-btn-primary">
                Continue
                <ArrowRight size={16} />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmitRequest}
                className="rixa-btn rixa-btn-creative"
              >
                <Send size={16} />
                {submitting ? 'Submitting Request...' : 'Submit Poster Request'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
