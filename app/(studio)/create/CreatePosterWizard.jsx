'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  GraduationCap,
  LayoutTemplate,
  Search,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  Users,
  Wand2,
} from 'lucide-react';
import ImageCropModal from '@/components/ImageCropModal';
import { POSTER_DIMENSION_PRESETS } from '@/lib/poster/dimensions';
import styles from './create.module.css';

const STEPS = [
  { num: 1, label: 'School' },
  { num: 2, label: 'Department' },
  { num: 3, label: 'Audience' },
  { num: 4, label: 'Purpose' },
  { num: 5, label: 'Details' },
  { num: 6, label: 'Assets' },
  { num: 7, label: 'Generate' },
];

const AUDIENCE_ICONS = {
  GraduationCap,
  UserCheck,
  Users,
  Building2,
};

const AUDIENCE_GRADIENTS = [
  'linear-gradient(135deg, #159BD0, #0EA5E9)',
  'linear-gradient(135deg, #F36C21, #FB923C)',
  'linear-gradient(135deg, #8DBB2B, #65A30D)',
  'linear-gradient(135deg, #0E4D7B, #159BD0)',
];

const DESIGN_STYLES = [
  { name: 'Modern', hint: 'Balanced vibrancy & spotlight arch' },
  { name: 'Cinematic', hint: 'Deep dark navy + glowing highlights' },
  { name: 'Creative', hint: 'Diagonal geometric blocks & bold colour' },
  { name: 'Minimal', hint: 'Clean Swiss frame & high whitespace' },
  { name: 'Corporate', hint: 'Executive two-column editorial split' },
  { name: 'Festive', hint: 'Warm celebration ribbons & script' },
  { name: 'Academic', hint: 'Distinguished serif & heritage motif' },
  { name: 'Professional', hint: 'Crisp institutional layout' },
];

const COLOR_DIRECTIONS = [
  { id: 'auto', label: 'Auto Variation (Recommended)', swatch: ['#159BD0', '#F36C21', '#8DBB2B'] },
  { id: 'Blue', label: 'RIXA Signature Blue', swatch: ['#159BD0', '#0E4D7B', '#FFFFFF'] },
  { id: 'Orange', label: 'RIXA Creative Orange', swatch: ['#F36C21', '#159BD0', '#FFF6F0'] },
  { id: 'Emerald', label: 'RIXA Growth Green', swatch: ['#8DBB2B', '#159BD0', '#FFFFFF'] },
  { id: 'Midnight', label: 'Midnight Prestige', swatch: ['#0A1628', '#159BD0', '#F36C21'] },
];

const ASSET_SLOTS = [
  { type: 'STUDENT_PHOTO', label: 'Student Photograph' },
  { type: 'STAFF_PHOTO', label: 'Staff / Faculty Photograph' },
  { type: 'GROUP_PHOTO', label: 'Group Photograph' },
  { type: 'COMPANY_LOGO', label: 'Company / Partner Logo' },
  { type: 'COLLEGE_LOGO', label: 'College Logo' },
  { type: 'DEPARTMENT_LOGO', label: 'Department Logo' },
  { type: 'SIGNATURE', label: 'Authorized Signature' },
  { type: 'BACKGROUND', label: 'Background Image' },
  { type: 'GRAPHIC', label: 'Supporting Graphic' },
];

const QUICK_PRESETS = [
  { label: 'Placement Poster', audienceSlug: 'student', purposeSlug: 'placement-achievement', style: 'Modern' },
  { label: 'Faculty Award', audienceSlug: 'staff', purposeSlug: 'faculty-achievement', style: 'Academic' },
  { label: 'Hackathon Winners', audienceSlug: 'group', purposeSlug: 'hackathon-winners', style: 'Creative' },
  { label: 'Seminar / Workshop', audienceSlug: 'college-branding', purposeSlug: 'seminar-announcement', style: 'Corporate' },
  { label: 'Official Notice', audienceSlug: 'college-branding', purposeSlug: 'official-notice', style: 'Minimal' },
];

function getRecommendedAssetTypes(audienceSlug, purposeSlug) {
  if (audienceSlug === 'student') {
    if (/placement|internship/.test(purposeSlug || '')) return ['STUDENT_PHOTO', 'COMPANY_LOGO'];
    return ['STUDENT_PHOTO', 'GRAPHIC'];
  }
  if (audienceSlug === 'staff') return ['STAFF_PHOTO', 'SIGNATURE'];
  if (audienceSlug === 'group') return ['GROUP_PHOTO', 'COMPANY_LOGO'];
  return ['BACKGROUND', 'GRAPHIC'];
}

export default function CreatePosterWizard({
  initialAudienceSlug,
  initialTemplateId,
  initialData = {},
}) {
  const router = useRouter();

  const schools = useMemo(() => initialData.schools || [], [initialData.schools]);
  const allDepartments = useMemo(() => initialData.departments || [], [initialData.departments]);
  const audiences = useMemo(() => initialData.audiences || [], [initialData.audiences]);
  const allPurposes = useMemo(() => initialData.purposes || [], [initialData.purposes]);
  const templates = useMemo(() => initialData.templates || [], [initialData.templates]);

  const initialMatchedAudience = useMemo(() => {
    if (!initialAudienceSlug) return '';
    return audiences.find((a) => a.slug === initialAudienceSlug)?.id || '';
  }, [audiences, initialAudienceSlug]);

  const [step, setStep] = useState(1);
  const [purposeSearch, setPurposeSearch] = useState('');
  const [showAllAssetSlots, setShowAllAssetSlots] = useState(false);
  const [existingAssets, setExistingAssets] = useState(initialData.assets || []);
  const aiStatus = initialData.aiStatus || null;

  // Selected workflow state
  const [schoolId, setSchoolId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [audienceId, setAudienceId] = useState(initialMatchedAudience);
  const [purposeId, setPurposeId] = useState('');
  const [posterTitle, setPosterTitle] = useState('');
  const [detailsData, setDetailsData] = useState({});
  const [uploadedAssets, setUploadedAssets] = useState([]);
  const [designStyle, setDesignStyle] = useState('Modern');
  const [colorDirection, setColorDirection] = useState('auto');
  const [designNotes, setDesignNotes] = useState('');
  const [dimensionPreset, setDimensionPreset] = useState('a4_portrait');
  const [customWidth, setCustomWidth] = useState(800);
  const [customHeight, setCustomHeight] = useState(1100);
  const [selectedTemplateId, setSelectedTemplateId] = useState(initialTemplateId || '');
  const [preferredProvider, setPreferredProvider] = useState('');

  // Upload & cropping state
  const [pendingCrop, setPendingCrop] = useState(null);
  const [uploadingSlot, setUploadingSlot] = useState('');
  const [uploadError, setUploadError] = useState('');

  // Generation state
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');

  const departments = useMemo(
    () => (schoolId ? allDepartments.filter((d) => d.schoolId === schoolId) : []),
    [allDepartments, schoolId]
  );

  const purposes = useMemo(() => {
    const list = audienceId ? allPurposes.filter((p) => p.audienceCategoryId === audienceId) : [];
    const q = purposeSearch.trim().toLowerCase();
    return q ? list.filter((p) => p.name.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q)) : list;
  }, [allPurposes, audienceId, purposeSearch]);

  const selectedSchool = useMemo(() => schools.find((s) => s.id === schoolId), [schools, schoolId]);
  const selectedDepartment = useMemo(
    () => departments.find((d) => d.id === departmentId),
    [departments, departmentId]
  );
  const selectedAudience = useMemo(
    () => audiences.find((a) => a.id === audienceId),
    [audiences, audienceId]
  );
  const selectedPurpose = useMemo(
    () => allPurposes.find((p) => p.id === purposeId),
    [allPurposes, purposeId]
  );

  const dynamicFields = useMemo(() => {
    if (Array.isArray(selectedPurpose?.fieldsConfig) && selectedPurpose.fieldsConfig.length > 0) {
      return selectedPurpose.fieldsConfig;
    }
    return [
      { key: 'mainHeading', label: 'Main Heading', type: 'text', required: true },
      { key: 'supportingDetails', label: 'Supporting Details', type: 'textarea', required: false },
    ];
  }, [selectedPurpose]);

  const recommendedAssetTypes = useMemo(
    () => getRecommendedAssetTypes(selectedAudience?.slug, selectedPurpose?.slug),
    [selectedAudience?.slug, selectedPurpose?.slug]
  );

  const visibleAssetSlots = useMemo(() => {
    if (showAllAssetSlots) return ASSET_SLOTS;
    return ASSET_SLOTS.filter((s) => recommendedAssetTypes.includes(s.type));
  }, [showAllAssetSlots, recommendedAssetTypes]);

  function applyQuickPreset(preset) {
    const targetSchoolId = schoolId || schools[0]?.id || '';
    const targetDeptId =
      (schoolId && departmentId) ||
      allDepartments.find((d) => d.schoolId === targetSchoolId)?.id ||
      '';
    const targetAudience = audiences.find((a) => a.slug === preset.audienceSlug);
    const targetPurpose = targetAudience
      ? allPurposes.find(
          (p) => p.audienceCategoryId === targetAudience.id && p.slug === preset.purposeSlug
        )
      : null;

    if (targetSchoolId) setSchoolId(targetSchoolId);
    if (targetDeptId) setDepartmentId(targetDeptId);
    if (targetAudience) setAudienceId(targetAudience.id);
    if (targetPurpose) setPurposeId(targetPurpose.id);
    if (preset.style) setDesignStyle(preset.style);
    setPurposeSearch('');
    setStep(targetSchoolId && targetDeptId && targetAudience && targetPurpose ? 5 : 1);
  }

  function canProceedFromStep(s) {
    if (s === 1) return Boolean(schoolId);
    if (s === 2) return Boolean(departmentId);
    if (s === 3) return Boolean(audienceId);
    if (s === 4) return Boolean(purposeId);
    return true;
  }

  function handleFilePicked(file, assetType) {
    if (!file) return;
    setUploadError('');
    if (file.type === 'image/svg+xml') {
      uploadProcessedFile(file, assetType);
      return;
    }
    setPendingCrop({ file, assetType });
  }

  async function uploadProcessedFile(file, assetType) {
    setUploadingSlot(assetType);
    setUploadError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('assetType', assetType);

      const res = await fetch('/api/assets/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error || 'Asset upload failed.');
        return;
      }

      setUploadedAssets((prev) => [
        ...prev.filter((a) => a.assetType !== assetType || assetType === 'GRAPHIC'),
        data.asset,
      ]);
      setExistingAssets((prev) => [data.asset, ...prev]);
    } catch {
      setUploadError('Network error while uploading asset.');
    } finally {
      setUploadingSlot('');
    }
  }

  function toggleExistingAsset(asset) {
    setUploadedAssets((prev) => {
      const exists = prev.some((a) => a.id === asset.id);
      if (exists) return prev.filter((a) => a.id !== asset.id);
      return [...prev, asset];
    });
  }

  async function handleGenerateAiPoster() {
    setGenError('');
    setGenerating(true);

    try {
      const res = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: posterTitle.trim() || undefined,
          schoolId,
          departmentId,
          audienceCategoryId: audienceId,
          purposeId,
          detailsData,
          assetIds: uploadedAssets.map((a) => a.id),
          designPreferences: {
            style: designStyle,
            colorDirection,
            notes: designNotes,
          },
          dimensions: {
            preset: dimensionPreset,
            width: Number(customWidth),
            height: Number(customHeight),
          },
          preferredProvider: preferredProvider || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setGenError(data.error || 'AI generation failed. Your form entries have been preserved.');
        setGenerating(false);
        return;
      }

      router.push(`/editor/${data.poster.id}`);
    } catch {
      setGenError('Network interruption during generation. Your form entries have been preserved.');
      setGenerating(false);
    }
  }

  async function handleCreateFromTemplateOrBlank() {
    setGenError('');
    setGenerating(true);
    try {
      const res = await fetch('/api/posters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title:
            posterTitle.trim() ||
            `${selectedPurpose?.name || 'Poster'} - ${selectedDepartment?.name || ''}`,
          schoolId,
          departmentId,
          audienceCategoryId: audienceId,
          purposeId,
          templateId: selectedTemplateId || null,
          detailsData,
          designPreferences: { style: designStyle, colorDirection, notes: designNotes },
          dimensions: {
            preset: dimensionPreset,
            width: Number(customWidth),
            height: Number(customHeight),
          },
          assetReferences: uploadedAssets.map((a) => ({
            id: a.id,
            assetType: a.assetType,
            fileName: a.fileName,
            secureUrl: a.secureUrl,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setGenError(data.error || 'Unable to create poster.');
        setGenerating(false);
        return;
      }
      router.push(`/editor/${data.poster.id}`);
    } catch {
      setGenError('Network error creating poster.');
      setGenerating(false);
    }
  }

  const progressPct = Math.round((step / STEPS.length) * 100);
  const isDarkPreview = designStyle === 'Cinematic' || colorDirection === 'Midnight';
  const activeColorDir = COLOR_DIRECTIONS.find((c) => c.id === colorDirection) || COLOR_DIRECTIONS[0];
  const previewHeadline =
    detailsData.studentName ||
    detailsData.facultyName ||
    detailsData.teamName ||
    detailsData.eventName ||
    detailsData.mainHeading ||
    posterTitle ||
    selectedPurpose?.name ||
    'Your Poster Headline';

  return (
    <div className={styles.wizardShell}>
      {pendingCrop && (
        <ImageCropModal
          file={pendingCrop.file}
          onCancel={() => setPendingCrop(null)}
          onConfirm={(croppedFile) => {
            const type = pendingCrop.assetType;
            setPendingCrop(null);
            uploadProcessedFile(croppedFile, type);
          }}
        />
      )}

      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Create Institutional Poster</h1>
          <p className={styles.subtitle}>
            Follow the guided workflow or jump straight in with a one-click preset below.
          </p>
        </div>
        <span className="rixa-badge rixa-badge-blue">
          Step {step} of {STEPS.length} • {progressPct}%
        </span>
      </div>

      {/* One-Click Quick Explore Presets */}
      <div className={styles.quickBar}>
        <span className={styles.quickLabel}>
          <Compass size={15} color="#159BD0" /> Quick Explore:
        </span>
        {QUICK_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className={styles.quickChip}
            onClick={() => applyQuickPreset(preset)}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Animated Stepper */}
      <div className={styles.stepperWrap}>
        <div className={styles.progressTrack}>
          <motion.div
            className={styles.progressFill}
            initial={false}
            animate={{ width: `${progressPct}%` }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
          />
        </div>

        <div className={styles.stepper} role="tablist" aria-label="Poster Creation Steps">
          {STEPS.map((s) => {
            const isActive = step === s.num;
            const isDone = step > s.num && canProceedFromStep(s.num);
            const reachable =
              s.num <= step || (s.num === step + 1 && canProceedFromStep(step));
            return (
              <motion.button
                key={s.num}
                type="button"
                disabled={!reachable}
                onClick={() => setStep(s.num)}
                whileHover={reachable ? { y: -2 } : undefined}
                whileTap={reachable ? { scale: 0.97 } : undefined}
                className={`${styles.stepBtn} ${isActive ? styles.stepBtnActive : ''} ${
                  isDone ? styles.stepBtnDone : ''
                }`}
              >
                <span className={styles.stepNum}>
                  {isDone ? '✓ Done' : `Step ${s.num}`}
                </span>
                <span className={styles.stepLabel}>{s.label}</span>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Active Context Chips */}
      {(selectedSchool || selectedDepartment || selectedAudience || selectedPurpose) && (
        <motion.div layout className={styles.summaryStrip}>
          {selectedSchool && <span className="rixa-badge rixa-badge-blue">{selectedSchool.name}</span>}
          {selectedDepartment && <span className="rixa-badge rixa-badge-neutral">{selectedDepartment.name}</span>}
          {selectedAudience && <span className="rixa-badge rixa-badge-orange">{selectedAudience.name}</span>}
          {selectedPurpose && <span className="rixa-badge rixa-badge-green">{selectedPurpose.name}</span>}
        </motion.div>
      )}

      <div className={step >= 5 ? styles.stageSplit : undefined}>
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -14 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={styles.stageCard}
          >
            <div className={styles.stageAccent} />

            {/* STEP 1: SELECT SCHOOL */}
            {step === 1 && (
              <div>
                <h2 className={styles.stageTitle}>Step 1: Select School</h2>
                <p className={styles.stageDesc}>
                  Choose the institutional school for this poster.
                </p>

                <div className={styles.optionGrid3}>
                  {schools.map((school, idx) => (
                    <motion.button
                      key={school.id}
                      type="button"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.03 }}
                      whileHover={{ y: -4, scale: 1.01 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => {
                        if (school.id !== schoolId) {
                          setDepartmentId('');
                        }
                        setSchoolId(school.id);
                        setStep(2);
                      }}
                      className={`${styles.selectCard} ${
                        schoolId === school.id ? styles.selectCardActive : ''
                      }`}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div
                          style={{
                            width: 36,
                            height: 36,
                            borderRadius: 10,
                            background: 'linear-gradient(135deg, #159BD0, #0EA5E9)',
                            color: '#FFFFFF',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Building2 size={18} />
                        </div>
                        {school.code && <span className="rixa-badge rixa-badge-blue">{school.code}</span>}
                      </div>
                      <strong style={{ fontSize: 15 }}>{school.name}</strong>
                      {school.description && (
                        <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                          {school.description}
                        </span>
                      )}
                    </motion.button>
                  ))}
                </div>
              </div>
            )}

            {/* STEP 2: SELECT DEPARTMENT */}
            {step === 2 && (
              <div>
                <h2 className={styles.stageTitle}>Step 2: Select Department</h2>
                <p className={styles.stageDesc}>
                  Departments associated with <strong>{selectedSchool?.name}</strong>.
                </p>

                {departments.length === 0 ? (
                  <div style={{ padding: 24, color: 'var(--text-secondary)' }}>
                    No active departments found for this school.
                  </div>
                ) : (
                  <div className={styles.optionGrid3}>
                    {departments.map((dept, idx) => (
                      <motion.button
                        key={dept.id}
                        type="button"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.03 }}
                        whileHover={{ y: -4, scale: 1.01 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => {
                          setDepartmentId(dept.id);
                          setStep(3);
                        }}
                        className={`${styles.selectCard} ${
                          departmentId === dept.id ? styles.selectCardActive : ''
                        }`}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <strong style={{ fontSize: 15 }}>{dept.name}</strong>
                          {dept.code && <span className="rixa-badge rixa-badge-orange">{dept.code}</span>}
                        </div>
                        {dept.description && (
                          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                            {dept.description}
                          </span>
                        )}
                      </motion.button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* STEP 3: POSTER FOR WHOM? */}
            {step === 3 && (
              <div>
                <h2 className={styles.stageTitle}>Step 3: Poster For Whom?</h2>
                <p className={styles.stageDesc}>
                  Select the target audience category to tailor purpose options and layout structure.
                </p>

                <div className={styles.optionGrid4}>
                  {audiences.map((aud, idx) => {
                    const Icon = AUDIENCE_ICONS[aud.icon] || Users;
                    const iconGradient = AUDIENCE_GRADIENTS[idx % AUDIENCE_GRADIENTS.length];
                    return (
                      <motion.button
                        key={aud.id}
                        type="button"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.04 }}
                        whileHover={{ y: -5, scale: 1.015 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => {
                          if (aud.id !== audienceId) {
                            setPurposeId('');
                          }
                          setPurposeSearch('');
                          setAudienceId(aud.id);
                          setStep(4);
                        }}
                        className={`${styles.selectCard} ${
                          audienceId === aud.id ? styles.selectCardActive : ''
                        }`}
                      >
                        <div
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: 12,
                            background: iconGradient,
                            color: '#FFFFFF',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            boxShadow: '0 6px 14px rgba(21, 155, 208, 0.22)',
                          }}
                        >
                          <Icon size={22} />
                        </div>
                        <strong style={{ fontSize: 16, marginTop: 4 }}>{aud.name}</strong>
                        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                          {aud.description}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STEP 4: SELECT PURPOSE */}
            {step === 4 && (
              <div>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                  <div>
                    <h2 className={styles.stageTitle}>Step 4: Select Poster Purpose</h2>
                    <p className={styles.stageDesc} style={{ marginBottom: 0 }}>
                      Choose a purpose configured for <strong>{selectedAudience?.name}</strong>.
                    </p>
                  </div>
                  <div style={{ position: 'relative', minWidth: 220 }}>
                    <Search
                      size={15}
                      style={{
                        position: 'absolute',
                        left: 11,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: 'var(--text-muted)',
                      }}
                    />
                    <input
                      type="search"
                      className="rixa-input"
                      style={{ paddingLeft: 34 }}
                      placeholder="Filter purposes..."
                      value={purposeSearch}
                      onChange={(e) => setPurposeSearch(e.target.value)}
                    />
                  </div>
                </div>

                <div className={styles.optionGrid3}>
                  {purposes.map((purpose, idx) => (
                    <motion.button
                      key={purpose.id}
                      type="button"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(idx * 0.02, 0.25) }}
                      whileHover={{ y: -3, scale: 1.01 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => {
                        setPurposeId(purpose.id);
                        setStep(5);
                      }}
                      className={`${styles.selectCard} ${
                        purposeId === purpose.id ? styles.selectCardActive : ''
                      }`}
                    >
                      <strong style={{ fontSize: 15 }}>{purpose.name}</strong>
                      {purpose.description && (
                        <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                          {purpose.description}
                        </span>
                      )}
                    </motion.button>
                  ))}
                </div>
              </div>
            )}

            {/* STEP 5: POSTER DETAILS */}
            {step === 5 && (
              <div>
                <h2 className={styles.stageTitle}>Step 5: Poster Details</h2>
                <p className={styles.stageDesc}>
                  Enter details for <strong>{selectedPurpose?.name}</strong>. Skip any optional field —
                  AI never invents unprovided facts.
                </p>

                <div style={{ display: 'grid', gap: 16 }}>
                  <div>
                    <label className="rixa-label">Poster Document Title (Internal Name)</label>
                    <input
                      className="rixa-input"
                      placeholder={`e.g. ${selectedPurpose?.name} - ${selectedDepartment?.name}`}
                      value={posterTitle}
                      onChange={(e) => setPosterTitle(e.target.value)}
                    />
                  </div>

                  <div className={styles.optionGrid2}>
                    {dynamicFields.map((field) => (
                      <div
                        key={field.key}
                        style={field.type === 'textarea' ? { gridColumn: '1 / -1' } : undefined}
                      >
                        <label className="rixa-label">
                          {field.label}{' '}
                          {!field.required && (
                            <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>
                              (Optional)
                            </span>
                          )}
                        </label>
                        {field.type === 'textarea' ? (
                          <textarea
                            rows={3}
                            className="rixa-textarea"
                            placeholder={field.placeholder || ''}
                            value={detailsData[field.key] || ''}
                            onChange={(e) =>
                              setDetailsData((prev) => ({ ...prev, [field.key]: e.target.value }))
                            }
                          />
                        ) : (
                          <input
                            type="text"
                            className="rixa-input"
                            placeholder={field.placeholder || ''}
                            value={detailsData[field.key] || ''}
                            onChange={(e) =>
                              setDetailsData((prev) => ({ ...prev, [field.key]: e.target.value }))
                            }
                          />
                        )}
                      </div>
                    ))}
                  </div>

                  <div>
                    <label className="rixa-label">Custom Text / Extra Poster Note (Optional)</label>
                    <textarea
                      rows={2}
                      className="rixa-textarea"
                      placeholder="Any custom quote, tagline, registration URL, or footer callout..."
                      value={detailsData.customNote || ''}
                      onChange={(e) =>
                        setDetailsData((prev) => ({ ...prev, customNote: e.target.value }))
                      }
                    />
                  </div>
                </div>
              </div>
            )}

            {/* STEP 6: UPLOAD BRANDING AND SUPPORTING ASSETS */}
            {step === 6 && (
              <div>
                <h2 className={styles.stageTitle}>Step 6: Upload Photos &amp; Logos</h2>
                <p className={styles.stageDesc}>
                  Recommended media slots for <strong>{selectedPurpose?.name}</strong> are shown
                  first. Uploaded faces and logos stay authentic on the canvas.
                </p>

                {uploadError && (
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 8,
                      background: 'var(--danger-soft)',
                      color: 'var(--danger)',
                      fontSize: 13,
                      fontWeight: 600,
                      marginBottom: 16,
                    }}
                  >
                    {uploadError}
                  </div>
                )}

                <div className={showAllAssetSlots ? styles.assetGrid : styles.assetGridRecommended}>
                  {visibleAssetSlots.map((slot) => {
                    const slotAssets = uploadedAssets.filter((a) => a.assetType === slot.type);
                    const isBusy = uploadingSlot === slot.type;
                    const isRecommended = recommendedAssetTypes.includes(slot.type);
                    return (
                      <div
                        key={slot.type}
                        className={`${styles.assetSlot} ${isRecommended ? styles.assetSlotHighlight : ''}`}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                          <strong style={{ fontSize: 13 }}>{slot.label}</strong>
                          {slotAssets.length > 0 ? (
                            <CheckCircle2 size={16} color="#8DBB2B" />
                          ) : isRecommended ? (
                            <span className="rixa-badge rixa-badge-blue" style={{ fontSize: 10 }}>
                              Recommended
                            </span>
                          ) : null}
                        </div>

                        {slotAssets.length > 0 && (
                          <div className={styles.uploadedThumb}>
                            <img
                              src={slotAssets[0].secureUrl}
                              alt={slotAssets[0].fileName}
                              style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                            />
                          </div>
                        )}

                        <div style={{ display: 'flex', gap: 6, marginTop: 'auto' }}>
                          <label
                            className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                            style={{ flex: 1, cursor: isBusy ? 'wait' : 'pointer' }}
                          >
                            <Upload size={14} />
                            {isBusy ? 'Uploading...' : slotAssets.length > 0 ? 'Replace' : 'Upload'}
                            <input
                              type="file"
                              accept=".jpg,.jpeg,.png,.webp,.svg"
                              style={{ display: 'none' }}
                              disabled={isBusy}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                handleFilePicked(file, slot.type);
                              }}
                            />
                          </label>
                          {slotAssets.length > 0 && (
                            <button
                              type="button"
                              className="rixa-btn rixa-btn-danger rixa-btn-sm"
                              onClick={() =>
                                setUploadedAssets((prev) =>
                                  prev.filter((a) => a.assetType !== slot.type)
                                )
                              }
                              aria-label={`Remove ${slot.label}`}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div style={{ marginTop: 14 }}>
                  <button
                    type="button"
                    className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                    onClick={() => setShowAllAssetSlots((v) => !v)}
                  >
                    {showAllAssetSlots ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    {showAllAssetSlots
                      ? 'Show Only Recommended Upload Slots'
                      : 'Show All Asset Slots (Logos, Signatures, Backgrounds)'}
                  </button>
                </div>

                {existingAssets.length > 0 && (
                  <div style={{ marginTop: 20 }}>
                    <div className="rixa-label">Or Pick From Your Asset Library</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                      {existingAssets.slice(0, 12).map((asset) => {
                        const picked = uploadedAssets.some((a) => a.id === asset.id);
                        return (
                          <button
                            key={asset.id}
                            type="button"
                            onClick={() => toggleExistingAsset(asset)}
                            style={{
                              padding: 6,
                              borderRadius: 10,
                              border: picked ? '2px solid #159BD0' : '1px solid var(--border-color)',
                              background: picked ? 'var(--rixa-blue-soft)' : '#fff',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                              fontSize: 12,
                            }}
                          >
                            <img
                              src={asset.secureUrl}
                              alt={asset.fileName}
                              style={{ width: 32, height: 32, objectFit: 'cover', borderRadius: 6 }}
                            />
                            <span>{asset.fileName.slice(0, 20)}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* STEP 7: DESIGN PREFERENCES & GENERATE */}
            {step === 7 && (
              <div>
                <h2 className={styles.stageTitle}>Step 7: Style, Size &amp; AI Generation</h2>
                <p className={styles.stageDesc}>
                  Explore visual styles and colour directions — watch the live mood card update on
                  the right.
                </p>

                {genError && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 10,
                      padding: 14,
                      borderRadius: 10,
                      background: 'var(--danger-soft)',
                      border: '1px solid #FECACA',
                      color: 'var(--danger)',
                      fontSize: 13,
                      fontWeight: 600,
                      marginBottom: 18,
                    }}
                  >
                    <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
                    <div>
                      <div>{genError}</div>
                      <div style={{ fontWeight: 400, marginTop: 4 }}>
                        Your configuration and uploaded assets are preserved. You can retry, switch
                        provider, or open a starter template in the manual editor.
                      </div>
                    </div>
                  </div>
                )}

                <div style={{ display: 'grid', gap: 22 }}>
                  <div>
                    <div className="rixa-label">Creative Poster Style</div>
                    <div className={styles.optionGrid4}>
                      {DESIGN_STYLES.map((st) => {
                        const active = designStyle === st.name;
                        return (
                          <motion.button
                            key={st.name}
                            type="button"
                            whileTap={{ scale: 0.97 }}
                            onClick={() => setDesignStyle(st.name)}
                            className={`${styles.selectCard} ${active ? styles.selectCardActive : ''}`}
                            style={{ padding: 12, gap: 4 }}
                          >
                            <strong style={{ fontSize: 13 }}>{st.name}</strong>
                            <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                              {st.hint}
                            </span>
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="rixa-label">Color Direction</div>
                    <div className={styles.optionGrid3}>
                      {COLOR_DIRECTIONS.map((dir) => (
                        <motion.button
                          key={dir.id}
                          type="button"
                          whileHover={{ y: -2 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => setColorDirection(dir.id)}
                          className={`${styles.selectCard} ${
                            colorDirection === dir.id ? styles.selectCardActive : ''
                          }`}
                          style={{ padding: 12 }}
                        >
                          <div style={{ display: 'flex', gap: 6 }}>
                            {dir.swatch.map((hex) => (
                              <span
                                key={hex}
                                style={{
                                  width: 18,
                                  height: 18,
                                  borderRadius: 5,
                                  background: hex,
                                  border: '1px solid #D0D7E2',
                                }}
                              />
                            ))}
                          </div>
                          <span style={{ fontSize: 13, fontWeight: 600 }}>{dir.label}</span>
                        </motion.button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="rixa-label">Poster Dimensions</div>
                    <div className={styles.optionGrid3}>
                      {Object.values(POSTER_DIMENSION_PRESETS).map((preset) => (
                        <motion.button
                          key={preset.id}
                          type="button"
                          whileHover={{ y: -2 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => setDimensionPreset(preset.id)}
                          className={`${styles.selectCard} ${
                            dimensionPreset === preset.id ? styles.selectCardActive : ''
                          }`}
                          style={{ padding: 14 }}
                        >
                          <strong style={{ fontSize: 14 }}>{preset.label}</strong>
                          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                            {preset.description}
                          </span>
                        </motion.button>
                      ))}
                    </div>

                    {dimensionPreset === 'custom' && (
                      <div style={{ display: 'flex', gap: 12, marginTop: 12, maxWidth: 360 }}>
                        <div>
                          <label className="rixa-label">Width (px)</label>
                          <input
                            type="number"
                            min={400}
                            max={2400}
                            className="rixa-input"
                            value={customWidth}
                            onChange={(e) => setCustomWidth(e.target.value)}
                          />
                        </div>
                        <div>
                          <label className="rixa-label">Height (px)</label>
                          <input
                            type="number"
                            min={400}
                            max={2400}
                            className="rixa-input"
                            value={customHeight}
                            onChange={(e) => setCustomHeight(e.target.value)}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className={styles.optionGrid2}>
                    <div>
                      <label className="rixa-label">AI Provider Routing</label>
                      <select
                        className="rixa-select"
                        value={preferredProvider}
                        onChange={(e) => setPreferredProvider(e.target.value)}
                      >
                        <option value="">
                          Automatic ({aiStatus?.envStatus?.ai?.providerOrder?.join(' → ') || 'gemini → openai'} with fallback)
                        </option>
                        <option value="gemini">
                          Prefer Google Gemini ({aiStatus?.envStatus?.ai?.gemini?.configured ? 'Configured' : 'Not configured'})
                        </option>
                        <option value="openai">
                          Prefer OpenAI ({aiStatus?.envStatus?.ai?.openai?.configured ? 'Configured' : 'Not configured'})
                        </option>
                      </select>
                    </div>

                    <div>
                      <label className="rixa-label">Starter Template (For Manual / Template Start)</label>
                      <select
                        className="rixa-select"
                        value={selectedTemplateId}
                        onChange={(e) => setSelectedTemplateId(e.target.value)}
                      >
                        <option value="">Fresh AI Layered Design</option>
                        {templates.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} ({t.category})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="rixa-label">Creative Direction Notes for AI (Optional)</label>
                    <textarea
                      rows={2}
                      className="rixa-textarea"
                      placeholder="e.g. Energetic tech summit vibe, warm congratulatory tagline, or minimalist executive look..."
                      value={designNotes}
                      onChange={(e) => setDesignNotes(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Footer Navigation */}
            <div className={styles.footerNav}>
              <button
                type="button"
                className="rixa-btn rixa-btn-secondary"
                disabled={step === 1 || generating}
                onClick={() => setStep((s) => Math.max(1, s - 1))}
              >
                <ArrowLeft size={16} />
                Back
              </button>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                {step < 7 ? (
                  <button
                    type="button"
                    className="rixa-btn rixa-btn-primary"
                    disabled={!canProceedFromStep(step)}
                    onClick={() => setStep((s) => Math.min(7, s + 1))}
                  >
                    Continue
                    <ArrowRight size={16} />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className="rixa-btn rixa-btn-secondary"
                      disabled={generating}
                      onClick={handleCreateFromTemplateOrBlank}
                    >
                      <LayoutTemplate size={16} />
                      {selectedTemplateId ? 'Open Selected Template' : 'Open Blank Canvas'}
                    </button>
                    <button
                      type="button"
                      className="rixa-btn rixa-btn-creative"
                      disabled={generating}
                      onClick={handleGenerateAiPoster}
                    >
                      <Sparkles size={17} />
                      {generating ? 'Composing Creative Poster...' : 'Generate Creative Poster'}
                    </button>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Live Poster Mood & Style Preview Card (visible on Steps 5-7) */}
        {step >= 5 && (
          <aside className={styles.livePreviewCard} aria-label="Live Poster Style Preview">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Wand2 size={15} color="#F36C21" /> Live Style Preview
              </strong>
              <span className="rixa-badge rixa-badge-blue" style={{ fontSize: 11 }}>
                {designStyle}
              </span>
            </div>

            <div
              className={styles.previewPosterMock}
              style={{
                background: isDarkPreview
                  ? 'linear-gradient(145deg, #071426 0%, #0E2B4B 60%, #159BD0 140%)'
                  : `linear-gradient(145deg, ${activeColorDir.swatch[0]}18 0%, #FFFFFF 55%, ${activeColorDir.swatch[1]}18 100%)`,
                color: isDarkPreview ? '#FFFFFF' : '#162230',
                aspectRatio:
                  dimensionPreset === 'landscape_a4'
                    ? '1.414 / 1'
                    : dimensionPreset === 'square_1_1'
                    ? '1 / 1'
                    : dimensionPreset === 'social_4_5'
                    ? '4 / 5'
                    : '1 / 1.35',
              }}
            >
              <div style={{ fontSize: 10, fontWeight: 700, opacity: 0.78, textAlign: 'center' }}>
                {selectedSchool?.name || 'School'} • {selectedDepartment?.name || 'Department'}
              </div>

              <div style={{ textAlign: 'center', display: 'grid', gap: 6 }}>
                <span
                  style={{
                    display: 'inline-block',
                    margin: '0 auto',
                    padding: '3px 10px',
                    borderRadius: 999,
                    fontSize: 10,
                    fontWeight: 700,
                    background: activeColorDir.swatch[0],
                    color: '#FFFFFF',
                  }}
                >
                  {(selectedPurpose?.name || 'POSTER').toUpperCase()}
                </span>
                <div style={{ fontSize: 17, fontWeight: 800, lineHeight: 1.15 }}>
                  {String(previewHeadline).slice(0, 44)}
                </div>
                {uploadedAssets.length > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 4 }}>
                    {uploadedAssets.slice(0, 2).map((a) => (
                      <img
                        key={a.id}
                        src={a.secureUrl}
                        alt={a.fileName}
                        style={{
                          width: 44,
                          height: 44,
                          objectFit: 'cover',
                          borderRadius: 10,
                          border: `2px solid ${activeColorDir.swatch[1]}`,
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>

              <div
                style={{
                  fontSize: 10,
                  fontWeight: 600,
                  padding: '6px 8px',
                  borderRadius: 8,
                  background: isDarkPreview ? 'rgba(255,255,255,0.1)' : 'rgba(21,155,208,0.1)',
                  textAlign: 'center',
                }}
              >
                {POSTER_DIMENSION_PRESETS[dimensionPreset]?.label || 'Custom Size'} •{' '}
                {uploadedAssets.length} media attached
              </div>
            </div>

            <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
              Every generated poster opens directly in the interactive studio where all text,
              layers, photos, and colours stay 100% editable.
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
