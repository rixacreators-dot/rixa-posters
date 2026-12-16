'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  LayoutTemplate,
  Megaphone,
  PartyPopper,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  Wand2,
} from 'lucide-react';
import ImageCropModal from '@/components/ImageCropModal';
import AiProgressBar from '@/components/AiProgressBar';
import PosterThumbnail from '@/components/PosterThumbnail';
import { POSTER_DIMENSION_PRESETS } from '@/lib/poster/dimensions';
import { DEFAULT_RGU_HEADER_URL } from '@/lib/poster/branding-defaults';
import { removePersonBackgroundClient } from '@/lib/image/client-bg-removal';
import styles from './create.module.css';

const SIMPLE_PURPOSES = [
  {
    id: 'achievement',
    label: 'Achievement',
    desc: 'Student placement, competition win, sports honor, or faculty award',
    icon: Trophy,
    gradient: 'linear-gradient(135deg, #6D28D9, #F59E0B)',
    audienceSlug: 'student',
    purposeSlug: 'placement-achievement',
    defaultStyle: 'Bold Achievement',
    hasSchedule: false,
  },
  {
    id: 'congratulations',
    label: 'Congratulations',
    desc: 'Appreciation, ambassador selection, milestone, or work anniversary',
    icon: Award,
    gradient: 'linear-gradient(135deg, #159BD0, #6D28D9)',
    audienceSlug: 'student',
    purposeSlug: 'congratulations-poster',
    defaultStyle: 'Elegant Editorial',
    hasSchedule: false,
  },
  {
    id: 'event',
    label: 'Event',
    desc: 'Competitions, seminars, workshops, cultural meets, or guest talks',
    icon: Calendar,
    gradient: 'linear-gradient(135deg, #F36C21, #E11D48)',
    audienceSlug: 'college-branding',
    purposeSlug: 'event-promotion',
    defaultStyle: 'Creative Promotional',
    hasSchedule: true,
  },
  {
    id: 'announcement',
    label: 'Announcement',
    desc: 'Official institutional notice, circular, or academic broadcast',
    icon: Megaphone,
    gradient: 'linear-gradient(135deg, #0F4C81, #159BD0)',
    audienceSlug: 'college-branding',
    purposeSlug: 'college-announcement',
    defaultStyle: 'Premium Institutional',
    hasSchedule: true,
  },
  {
    id: 'promotional',
    label: 'Promotional',
    desc: 'Admissions drive, education partner expo, or campus campaign',
    icon: PartyPopper,
    gradient: 'linear-gradient(135deg, #8DBB2B, #159BD0)',
    audienceSlug: 'college-branding',
    purposeSlug: 'general-promotion',
    defaultStyle: 'Modern Corporate',
    hasSchedule: true,
  },
  {
    id: 'institutional',
    label: 'General Institutional',
    desc: 'Flexible university communication tailored to your content',
    icon: Building2,
    gradient: 'linear-gradient(135deg, #0E4D7B, #64748B)',
    audienceSlug: 'college-branding',
    purposeSlug: 'other-branding',
    defaultStyle: 'Premium Institutional',
    hasSchedule: true,
  },
];

const SIMPLE_FORMATS = [
  { id: 'a4_portrait', label: 'Portrait', desc: '794 × 1123 px • Posters & Notices' },
  { id: 'landscape_a4', label: 'Landscape', desc: '1123 × 794 px • Wide Displays' },
  { id: 'square_1_1', label: 'Square', desc: '1080 × 1080 px • Social Feed' },
];

const DESIGN_DIRECTIONS = [
  { name: 'Bold Achievement', hint: 'Dynamic spotlight, high-impact title & vibrant gradient accents', accent: '#6D28D9', secondary: '#F59E0B' },
  { name: 'Premium Institutional', hint: 'Balanced RGU heritage layout with crisp structure & gold/blue depth', accent: '#0F4C81', secondary: '#D4AF37' },
  { name: 'Dynamic Sports', hint: 'High-energy diagonal ribbons, athletic slant cards & motion feel', accent: '#7C3AED', secondary: '#F36C21' },
  { name: 'Modern Corporate', hint: 'Executive navy/slate layout built for partners, expos & placements', accent: '#0B1F4A', secondary: '#159BD0' },
  { name: 'Elegant Editorial', hint: 'Refined magazine hierarchy, clean waves & breathing room', accent: '#159BD0', secondary: '#F36C21' },
  { name: 'Creative Promotional', hint: 'Expressive multi-ribbon color framing with standout visual flair', accent: '#9F1239', secondary: '#F59E0B' },
];

const ASSET_SLOTS = [
  { type: 'STUDENT_PHOTO', label: 'Student Photograph' },
  { type: 'STAFF_PHOTO', label: 'Staff / Faculty Photograph' },
  { type: 'GROUP_PHOTO', label: 'Group Photograph' },
  { type: 'COMPANY_LOGO', label: 'Company / Partner Logo' },
  { type: 'COLLEGE_LOGO', label: 'Institution / College Logo' },
  { type: 'DEPARTMENT_LOGO', label: 'Department Logo' },
  { type: 'SIGNATURE', label: 'Authorized Signature' },
  { type: 'BACKGROUND', label: 'Custom Background Image' },
  { type: 'GRAPHIC', label: 'Reference / Graphic' },
];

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
  const aiStatus = initialData.aiStatus || null;

  // Defaults resolved seamlessly from PostgreSQL without forcing 7 clicks first
  const defaultAudience = useMemo(() => {
    if (initialAudienceSlug) {
      const m = audiences.find((a) => a.slug === initialAudienceSlug);
      if (m) return m;
    }
    return audiences.find((a) => a.slug === 'student') || audiences[0] || null;
  }, [audiences, initialAudienceSlug]);

  const defaultPurpose = useMemo(() => {
    if (!defaultAudience) return allPurposes[0] || null;
    return allPurposes.find((p) => p.audienceCategoryId === defaultAudience.id) || allPurposes[0] || null;
  }, [allPurposes, defaultAudience]);

  const defaultSchoolId = schools[0]?.id || '';
  const defaultDeptId = useMemo(
    () => allDepartments.find((d) => d.schoolId === defaultSchoolId)?.id || allDepartments[0]?.id || '',
    [allDepartments, defaultSchoolId]
  );

  // Primary simple controls
  const [simplePurposeId, setSimplePurposeId] = useState('achievement');
  const [dimensionPreset, setDimensionPreset] = useState('a4_portrait');
  const [mainHeadline, setMainHeadline] = useState('');
  const [supportingInfo, setSupportingInfo] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [eventTime, setEventTime] = useState('');
  const [eventVenue, setEventVenue] = useState('');
  const [organizersText, setOrganizersText] = useState('');
  const [designStyle, setDesignStyle] = useState('Bold Achievement');

  // Smart Photo & Logo Uploads
  const [autoRemoveBg, setAutoRemoveBg] = useState(true);
  const [autoEnhancePhoto, setAutoEnhancePhoto] = useState(true);
  const [personComparison, setPersonComparison] = useState(null); // { originalUrl, processedAsset, rawFile, statusSummary }
  const [uploadedAssets, setUploadedAssets] = useState([]);
  const [referenceAsset, setReferenceAsset] = useState(null);
  const [existingAssets, setExistingAssets] = useState(initialData.assets || []);

  // Upload processing status
  const [pendingCrop, setPendingCrop] = useState(null); // { file, assetType }
  const [uploadingSlot, setUploadingSlot] = useState('');
  const [uploadStageText, setUploadStageText] = useState('');
  const [uploadError, setUploadError] = useState('');

  // Collapsed Advanced Settings state
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [schoolId, setSchoolId] = useState(defaultSchoolId);
  const [departmentId, setDepartmentId] = useState(defaultDeptId);
  const [audienceId, setAudienceId] = useState(defaultAudience?.id || '');
  const [purposeId, setPurposeId] = useState(defaultPurpose?.id || '');
  const [posterTitle, setPosterTitle] = useState('');
  const [extraDetails, setExtraDetails] = useState({});
  const [customWidth, setCustomWidth] = useState(800);
  const [customHeight, setCustomHeight] = useState(1100);
  const [selectedTemplateId, setSelectedTemplateId] = useState(initialTemplateId || '');
  const [preferredProvider, setPreferredProvider] = useState('');
  const [generateAiBackground, setGenerateAiBackground] = useState(true);
  const [multiConceptReview, setMultiConceptReview] = useState(true);
  const [designNotes, setDesignNotes] = useState('');

  // Generation & Review Stage
  const [generating, setGenerating] = useState(false);
  const [savingConceptId, setSavingConceptId] = useState('');
  const [genError, setGenError] = useState('');
  const [generatedConcepts, setGeneratedConcepts] = useState(null);
  const [bgWarning, setBgWarning] = useState('');

  const activeSimplePurpose =
    SIMPLE_PURPOSES.find((p) => p.id === simplePurposeId) || SIMPLE_PURPOSES[0];

  const departments = useMemo(
    () => (schoolId ? allDepartments.filter((d) => d.schoolId === schoolId) : []),
    [allDepartments, schoolId]
  );

  const purposesForAudience = useMemo(
    () => (audienceId ? allPurposes.filter((p) => p.audienceCategoryId === audienceId) : allPurposes),
    [allPurposes, audienceId]
  );

  const selectedSchool = useMemo(() => schools.find((s) => s.id === schoolId), [schools, schoolId]);
  const selectedDepartment = useMemo(
    () => departments.find((d) => d.id === departmentId) || allDepartments.find((d) => d.id === departmentId),
    [departments, allDepartments, departmentId]
  );
  const selectedAudience = useMemo(() => audiences.find((a) => a.id === audienceId), [audiences, audienceId]);
  const selectedPurpose = useMemo(() => allPurposes.find((p) => p.id === purposeId), [allPurposes, purposeId]);

  const dynamicFields = useMemo(
    () => (Array.isArray(selectedPurpose?.fieldsConfig) ? selectedPurpose.fieldsConfig : []),
    [selectedPurpose]
  );

  function selectSimplePurpose(card) {
    setSimplePurposeId(card.id);
    if (card.defaultStyle) setDesignStyle(card.defaultStyle);
    const matchedAud = audiences.find((a) => a.slug === card.audienceSlug);
    if (matchedAud) {
      setAudienceId(matchedAud.id);
      const matchedPurp =
        allPurposes.find((p) => p.audienceCategoryId === matchedAud.id && p.slug === card.purposeSlug) ||
        allPurposes.find((p) => p.audienceCategoryId === matchedAud.id);
      if (matchedPurp) setPurposeId(matchedPurp.id);
    }
  }

  function buildPayloadDetails() {
    const merged = { ...extraDetails };
    const headline = mainHeadline.trim();
    const support = supportingInfo.trim();

    if (headline) {
      if (selectedAudience?.slug === 'student' && !merged.studentName) {
        merged.studentName = headline;
      } else if (selectedAudience?.slug === 'staff' && !merged.facultyName) {
        merged.facultyName = headline;
      } else if (selectedAudience?.slug === 'group' && !merged.teamName) {
        merged.teamName = headline;
      } else if (!merged.eventName && !merged.mainHeading) {
        merged.eventName = headline;
        merged.mainHeading = headline;
      }
      if (!merged.mainHeading) merged.mainHeading = headline;
    }

    if (support) {
      if (!merged.supportingContent && !merged.additionalDetails) {
        merged.supportingContent = support;
      } else if (!merged.additionalDetails) {
        merged.additionalDetails = support;
      }
    }

    if (eventDate.trim() && !merged.date) merged.date = eventDate.trim();
    if (eventTime.trim() && !merged.time) merged.time = eventTime.trim();
    if (eventVenue.trim() && !merged.venue) merged.venue = eventVenue.trim();
    if (organizersText.trim() && !merged.convenor) merged.convenor = organizersText.trim();

    return merged;
  }

  function handleFilePicked(file, assetType) {
    if (!file) return;
    setUploadError('');
    if (file.type === 'image/svg+xml') {
      processAndUploadFile(file, assetType);
      return;
    }
    setPendingCrop({ file, assetType });
  }

  async function processAndUploadFile(file, assetType, { skipBgRemoval = false } = {}) {
    setUploadingSlot(assetType);
    setUploadError('');
    setUploadStageText('');

    const isPersonSlot = ['STUDENT_PHOTO', 'STAFF_PHOTO', 'GROUP_PHOTO'].includes(assetType);
    const localOriginalUrl = URL.createObjectURL(file);

    try {
      let fileToUpload = file;
      let didCutout = false;

      if (isPersonSlot && autoRemoveBg && !skipBgRemoval && file.type !== 'image/svg+xml') {
        setUploadStageText('Removing person background cleanly (neural cutout)...');
        fileToUpload = await removePersonBackgroundClient(file, {
          onProgress: (pct) =>
            setUploadStageText(`Extracting foreground person (${pct}%)...`),
        });
        didCutout = true;
      }

      setUploadStageText(
        autoEnhancePhoto
          ? 'Enhancing clarity, lighting & uploading to Cloudinary...'
          : 'Uploading asset to Cloudinary...'
      );

      const formData = new FormData();
      formData.append('file', fileToUpload);
      formData.append('assetType', assetType);
      formData.append('autoEnhance', autoEnhancePhoto ? 'true' : 'false');

      const res = await fetch('/api/assets/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error || 'Asset upload failed.');
        URL.revokeObjectURL(localOriginalUrl);
        return;
      }

      if (assetType === 'REFERENCE_IMAGE') {
        setReferenceAsset(data.asset);
      } else {
        setUploadedAssets((prev) => [
          ...prev.filter((a) => a.assetType !== assetType || assetType === 'GRAPHIC'),
          data.asset,
        ]);
        setExistingAssets((prev) => [data.asset, ...prev]);

        if (isPersonSlot) {
          setPersonComparison({
            originalUrl: localOriginalUrl,
            processedAsset: data.asset,
            rawFile: file,
            assetType,
            didCutout,
            didEnhance: Boolean(data.enhanced),
            enhancementMeta: data.enhancementMeta || null,
            usingOriginal: false,
          });
        } else {
          URL.revokeObjectURL(localOriginalUrl);
        }
      }
    } catch (err) {
      URL.revokeObjectURL(localOriginalUrl);
      setUploadError(err?.message || 'Error while processing & uploading image.');
    } finally {
      setUploadingSlot('');
      setUploadStageText('');
    }
  }

  async function switchPersonToOriginal() {
    if (!personComparison?.rawFile) return;
    setUploadingSlot(personComparison.assetType);
    setUploadStageText('Uploading original unedited photograph...');
    try {
      const formData = new FormData();
      formData.append('file', personComparison.rawFile);
      formData.append('assetType', personComparison.assetType);
      formData.append('autoEnhance', 'false');
      const res = await fetch('/api/assets/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.error || 'Unable to upload original image.');
        return;
      }
      setUploadedAssets((prev) => [
        ...prev.filter((a) => a.id !== personComparison.processedAsset?.id),
        data.asset,
      ]);
      setPersonComparison((prev) =>
        prev
          ? {
              ...prev,
              processedAsset: data.asset,
              usingOriginal: true,
            }
          : null
      );
    } finally {
      setUploadingSlot('');
      setUploadStageText('');
    }
  }

  async function switchPersonBackToProcessed() {
    if (!personComparison?.rawFile) return;
    await processAndUploadFile(personComparison.rawFile, personComparison.assetType, {
      skipBgRemoval: !autoRemoveBg,
    });
  }

  function toggleExistingAsset(asset) {
    setUploadedAssets((prev) => {
      const exists = prev.some((a) => a.id === asset.id);
      if (exists) return prev.filter((a) => a.id !== asset.id);
      return [...prev, asset];
    });
  }

  async function handleGenerateAiPoster(seedOverride = 0) {
    setGenError('');
    setBgWarning('');
    if (!schoolId || !departmentId || !audienceId || !purposeId) {
      setGenError('Institution configuration (School / Department / Purpose) is still missing. Check Advanced Settings.');
      return;
    }

    setGenerating(true);
    try {
      const detailsPayload = buildPayloadDetails();
      const useMultiConcept = Boolean(multiConceptReview && !selectedTemplateId);

      const res = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: posterTitle.trim() || mainHeadline.trim() || undefined,
          schoolId,
          departmentId,
          audienceCategoryId: audienceId,
          purposeId,
          detailsData: detailsPayload,
          assetIds: uploadedAssets.map((a) => a.id),
          referenceImageUrl: referenceAsset?.secureUrl || null,
          generateAiBackground,
          previewOnly: useMultiConcept,
          conceptCount: useMultiConcept ? 2 : 1,
          regenerateSeed: Number(seedOverride) || Math.floor(Date.now() % 10000),
          designPreferences: {
            style: designStyle,
            colorDirection: 'auto',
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
        setGenError(data.error || 'AI generation failed. Your inputs and uploads are preserved.');
        setGenerating(false);
        return;
      }

      if (useMultiConcept && Array.isArray(data.concepts) && data.concepts.length > 0) {
        setGeneratedConcepts(data.concepts);
        setBgWarning(data.backgroundWarning || '');
        setGenerating(false);
      } else {
        router.push(`/editor/${data.poster.id}`);
      }
    } catch {
      setGenError('Network interruption during generation. Your entries and uploads are preserved.');
      setGenerating(false);
    }
  }

  async function handleOpenConceptInEditor(concept) {
    setSavingConceptId(concept.conceptId);
    setGenError('');
    try {
      const detailsPayload = buildPayloadDetails();
      const res = await fetch('/api/posters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: (
            posterTitle.trim() ||
            concept.headline ||
            mainHeadline.trim() ||
            `${selectedPurpose?.name || 'Poster'} - ${selectedDepartment?.name || ''}`
          ).slice(0, 190),
          status: 'DRAFT',
          schoolId,
          departmentId,
          audienceCategoryId: audienceId,
          purposeId,
          detailsData: detailsPayload,
          designPreferences: { style: designStyle, colorDirection: 'auto', notes: designNotes },
          dimensions: {
            preset: dimensionPreset,
            width: Number(customWidth),
            height: Number(customHeight),
          },
          canvasJson: concept.canvasJson,
          aiProvider: concept.aiMeta?.provider
            ? `${concept.aiMeta.provider} (${concept.aiMeta.model})`
            : 'ai',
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
        setGenError(data.error || 'Could not save selected poster concept.');
        setSavingConceptId('');
        return;
      }
      router.push(`/editor/${data.poster.id}`);
    } catch {
      setGenError('Network error while opening editor.');
      setSavingConceptId('');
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
            mainHeadline.trim() ||
            `${selectedPurpose?.name || 'Poster'} - ${selectedDepartment?.name || ''}`,
          schoolId,
          departmentId,
          audienceCategoryId: audienceId,
          purposeId,
          templateId: selectedTemplateId || null,
          detailsData: buildPayloadDetails(),
          designPreferences: { style: designStyle, colorDirection: 'auto', notes: designNotes },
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

  const headerBannerUrl = initialData.branding?.officialLogoUrl || DEFAULT_RGU_HEADER_URL;
  const personAssetSlotType =
    selectedAudience?.slug === 'staff'
      ? 'STAFF_PHOTO'
      : selectedAudience?.slug === 'group'
      ? 'GROUP_PHOTO'
      : 'STUDENT_PHOTO';
  const personAssets = uploadedAssets.filter((a) =>
    ['STUDENT_PHOTO', 'STAFF_PHOTO', 'GROUP_PHOTO'].includes(a.assetType)
  );
  const logoAssets = uploadedAssets.filter((a) =>
    ['COMPANY_LOGO', 'COLLEGE_LOGO', 'DEPARTMENT_LOGO'].includes(a.assetType)
  );
  const activeStyleMeta =
    DESIGN_DIRECTIONS.find((d) => d.name === designStyle) || DESIGN_DIRECTIONS[0];

  // REVIEW GENERATED DESIGNS VIEW (Step 4 of workflow)
  if (generatedConcepts) {
    return (
      <div className={styles.wizardShell}>
        <div className={styles.header}>
          <div>
            <h1 className={styles.title}>Review Generated Poster Concepts</h1>
            <p className={styles.subtitle}>
              Pick the design direction you like best and open it in the studio to customize any
              text, layer, photo cutout, or color.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="rixa-btn rixa-btn-secondary"
              disabled={generating || Boolean(savingConceptId)}
              onClick={() => setGeneratedConcepts(null)}
            >
              <ArrowLeft size={15} />
              Edit Content &amp; Uploads
            </button>
            <button
              type="button"
              className="rixa-btn rixa-btn-primary"
              disabled={generating || Boolean(savingConceptId)}
              onClick={() => handleGenerateAiPoster(Math.floor(Math.random() * 10000))}
            >
              <Sparkles size={15} />
              {generating ? 'Generating Fresh Designs...' : 'Generate New Variations'}
            </button>
          </div>
        </div>

        {generating && (
          <div style={{ marginBottom: 18 }}>
            <AiProgressBar active={generating} mode="generate" />
          </div>
        )}

        {bgWarning && (
          <div
            style={{
              padding: '12px 16px',
              borderRadius: 12,
              background: '#FEF3C7',
              border: '1px solid #FDE68A',
              color: '#92400E',
              fontSize: 13,
              fontWeight: 600,
              marginBottom: 18,
            }}
          >
            AI Image Background Notice: {bgWarning}
          </div>
        )}

        {genError && (
          <div
            style={{
              padding: 14,
              borderRadius: 10,
              background: 'var(--danger-soft)',
              color: 'var(--danger)',
              fontSize: 13,
              fontWeight: 600,
              marginBottom: 18,
            }}
          >
            {genError}
          </div>
        )}

        <div className={styles.optionGrid2} style={{ gap: 22 }}>
          {generatedConcepts.map((concept) => {
            const dims = concept.canvasJson || { width: 794, height: 1123 };
            const isSaving = savingConceptId === concept.conceptId;
            return (
              <motion.div
                key={concept.conceptId}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className={styles.stageCard}
                style={{ padding: 20, display: 'grid', gap: 14 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <strong style={{ fontSize: 16 }}>{concept.label}</strong>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      Archetype: <code>{concept.archetype}</code> • Engine: {concept.aiMeta?.provider} (
                      {concept.aiMeta?.model})
                    </div>
                  </div>
                  <span className="rixa-badge rixa-badge-green">Editable Layers</span>
                </div>

                <div
                  style={{
                    borderRadius: 12,
                    overflow: 'hidden',
                    border: '1px solid var(--border-color)',
                    background: '#F0F4F8',
                    aspectRatio: `${dims.width || 794} / ${dims.height || 1123}`,
                    maxHeight: 540,
                    margin: '0 auto',
                    width: '100%',
                  }}
                >
                  <PosterThumbnail
                    canvasJson={concept.canvasJson}
                    dimensions={dims}
                    alt={concept.headline}
                  />
                </div>

                {concept.summary && (
                  <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    {concept.summary}
                  </p>
                )}

                <button
                  type="button"
                  className="rixa-btn rixa-btn-creative"
                  disabled={Boolean(savingConceptId) || generating}
                  onClick={() => handleOpenConceptInEditor(concept)}
                >
                  <Wand2 size={16} />
                  {isSaving ? 'Opening Studio Editor...' : 'Open This Design in Editor'}
                  <ArrowRight size={16} />
                </button>
              </motion.div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.wizardShell}>
      {pendingCrop && (
        <ImageCropModal
          file={pendingCrop.file}
          onCancel={() => setPendingCrop(null)}
          onConfirm={(croppedFile) => {
            const type = pendingCrop.assetType;
            setPendingCrop(null);
            processAndUploadFile(croppedFile, type);
          }}
        />
      )}

      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Create Institutional Poster</h1>
          <p className={styles.subtitle}>
            Enter your content, upload a photo (background auto-removed &amp; enhanced), and let AI
            compose studio-quality editable designs.
          </p>
        </div>
        <span className="rixa-badge rixa-badge-blue">
          RGU Official Header Included Automatically
        </span>
      </div>

      <div className={styles.stageSplit}>
        <div style={{ display: 'grid', gap: 20 }}>
          {/* A. POSTER PURPOSE & B. POSTER FORMAT */}
          <div className={styles.stageCard}>
            <div className={styles.stageAccent} />
            <h2 className={styles.stageTitle}>1. Choose Purpose &amp; Format</h2>
            <p className={styles.stageDesc}>
              Pick what you are announcing and the poster orientation.
            </p>

            <div className={styles.optionGrid3} style={{ marginBottom: 20 }}>
              {SIMPLE_PURPOSES.map((card) => {
                const Icon = card.icon;
                const active = simplePurposeId === card.id;
                return (
                  <motion.button
                    key={card.id}
                    type="button"
                    whileHover={{ y: -3 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => selectSimplePurpose(card)}
                    className={`${styles.selectCard} ${active ? styles.selectCardActive : ''}`}
                    style={{ padding: 14, gap: 6 }}
                  >
                    <div
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 10,
                        background: card.gradient,
                        color: '#FFFFFF',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Icon size={18} />
                    </div>
                    <strong style={{ fontSize: 14 }}>{card.label}</strong>
                    <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                      {card.desc}
                    </span>
                  </motion.button>
                );
              })}
            </div>

            <div className="rixa-label">Poster Format</div>
            <div className={styles.optionGrid3}>
              {SIMPLE_FORMATS.map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => setDimensionPreset(fmt.id)}
                  className={`${styles.selectCard} ${
                    dimensionPreset === fmt.id ? styles.selectCardActive : ''
                  }`}
                  style={{ padding: 12, gap: 3 }}
                >
                  <strong style={{ fontSize: 14 }}>{fmt.label}</strong>
                  <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{fmt.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* C. CONTENT */}
          <div className={styles.stageCard}>
            <h2 className={styles.stageTitle}>2. Poster Content</h2>
            <p className={styles.stageDesc}>
              Provide exact names, titles, and details. AI never invents missing facts.
            </p>

            <div style={{ display: 'grid', gap: 14 }}>
              <div>
                <label className="rixa-label">
                  {activeSimplePurpose.id === 'achievement'
                    ? 'Achiever Name / Main Headline'
                    : activeSimplePurpose.id === 'congratulations'
                    ? 'Honoree Name / Main Headline'
                    : 'Main Headline / Event Title'}
                </label>
                <input
                  className="rixa-input"
                  placeholder={
                    activeSimplePurpose.id === 'achievement'
                      ? 'e.g. V. Vismaya — All India Inter-University Archery Championship'
                      : 'e.g. National Innovation Conclave 2026'
                  }
                  value={mainHeadline}
                  onChange={(e) => setMainHeadline(e.target.value)}
                />
              </div>

              <div>
                <label className="rixa-label">Supporting Information</label>
                <textarea
                  rows={2}
                  className="rixa-textarea"
                  placeholder="Role, company/award, class & reg no, achievements, highlights, or tagline..."
                  value={supportingInfo}
                  onChange={(e) => setSupportingInfo(e.target.value)}
                />
              </div>

              {activeSimplePurpose.hasSchedule && (
                <div className={styles.optionGrid3}>
                  <div>
                    <label className="rixa-label">Date (Optional)</label>
                    <input
                      className="rixa-input"
                      placeholder="e.g. 12th December, 2026"
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="rixa-label">Time (Optional)</label>
                    <input
                      className="rixa-input"
                      placeholder="e.g. 10:00 AM Onwards"
                      value={eventTime}
                      onChange={(e) => setEventTime(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="rixa-label">Venue (Optional)</label>
                    <input
                      className="rixa-input"
                      placeholder="e.g. Rathinam Auditorium"
                      value={eventVenue}
                      onChange={(e) => setEventVenue(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {activeSimplePurpose.hasSchedule && (
                <div>
                  <label className="rixa-label">Convenor / Coordinator Names (Optional)</label>
                  <input
                    className="rixa-input"
                    placeholder="e.g. Convenor: Dr. S. Venkatachalam | Coordinator: Mr. Rm. Chockalingam"
                    value={organizersText}
                    onChange={(e) => setOrganizersText(e.target.value)}
                  />
                </div>
              )}
            </div>
          </div>

          {/* D. SMART UPLOADS (PERSON BG REMOVAL + ENHANCEMENT + LOGO + REFERENCE) */}
          <div className={styles.stageCard}>
            <h2 className={styles.stageTitle}>3. Upload Photos &amp; Logos</h2>
            <p className={styles.stageDesc}>
              Person photographs are automatically extracted into crisp transparent cutouts and
              enhanced for sharpness and studio lighting. Logos stay untouched.
            </p>

            {uploadError && (
              <div
                style={{
                  padding: 12,
                  borderRadius: 10,
                  background: 'var(--danger-soft)',
                  color: 'var(--danger)',
                  fontSize: 13,
                  fontWeight: 600,
                  marginBottom: 14,
                }}
              >
                {uploadError}
              </div>
            )}

            {uploadStageText && (
              <div style={{ marginBottom: 14 }}>
                <AiProgressBar active mode="edit" customLabel={uploadStageText} compact />
              </div>
            )}

            <div className={styles.optionGrid3}>
              {/* 1. Person Photo Upload + BG Removal & Auto-Enhance Toggles */}
              <div className={`${styles.assetSlot} ${styles.assetSlotHighlight}`}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 13.5 }}>Person Photograph</strong>
                  {personAssets.length > 0 && <CheckCircle2 size={16} color="#8DBB2B" />}
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={autoRemoveBg}
                    onChange={(e) => setAutoRemoveBg(e.target.checked)}
                  />
                  <span>
                    <Scissors size={12} style={{ verticalAlign: 'middle', marginRight: 3 }} />
                    Auto-remove background
                  </span>
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={autoEnhancePhoto}
                    onChange={(e) => setAutoEnhancePhoto(e.target.checked)}
                  />
                  <span>Auto-enhance photo clarity</span>
                </label>

                {personAssets.length > 0 && (
                  <div
                    className={styles.uploadedThumb}
                    style={{
                      background:
                        'repeating-conic-gradient(#e2e8f0 0% 25%, #ffffff 0% 50%) 50% / 14px 14px',
                    }}
                  >
                    <img
                      src={personAssets[0].secureUrl}
                      alt={personAssets[0].fileName}
                      style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                    />
                  </div>
                )}

                <div style={{ display: 'flex', gap: 6, marginTop: 'auto' }}>
                  <label
                    className="rixa-btn rixa-btn-creative rixa-btn-sm"
                    style={{ flex: 1, cursor: uploadingSlot ? 'wait' : 'pointer' }}
                  >
                    <Upload size={14} />
                    {uploadingSlot === personAssetSlotType
                      ? 'Processing...'
                      : personAssets.length > 0
                      ? 'Replace Photo'
                      : 'Upload Person'}
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp"
                      style={{ display: 'none' }}
                      disabled={Boolean(uploadingSlot)}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        handleFilePicked(f, personAssetSlotType);
                      }}
                    />
                  </label>
                  {personAssets.length > 0 && (
                    <button
                      type="button"
                      className="rixa-btn rixa-btn-danger rixa-btn-sm"
                      onClick={() => {
                        setUploadedAssets((prev) =>
                          prev.filter((a) => !['STUDENT_PHOTO', 'STAFF_PHOTO', 'GROUP_PHOTO'].includes(a.assetType))
                        );
                        setPersonComparison(null);
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>

              {/* 2. Institution / Organisation Logo */}
              <div className={styles.assetSlot}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 13.5 }}>Partner / Event Logo</strong>
                  {logoAssets.length > 0 && <CheckCircle2 size={16} color="#8DBB2B" />}
                </div>
                <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  Company, club, or partner logo (proportions &amp; transparency preserved).
                </span>

                {logoAssets.length > 0 && (
                  <div className={styles.uploadedThumb}>
                    <img
                      src={logoAssets[0].secureUrl}
                      alt={logoAssets[0].fileName}
                      style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                    />
                  </div>
                )}

                <div style={{ display: 'flex', gap: 6, marginTop: 'auto' }}>
                  <label
                    className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                    style={{ flex: 1, cursor: uploadingSlot ? 'wait' : 'pointer' }}
                  >
                    <Upload size={14} />
                    {uploadingSlot === 'COMPANY_LOGO'
                      ? 'Uploading...'
                      : logoAssets.length > 0
                      ? 'Replace Logo'
                      : 'Upload Logo'}
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,.svg"
                      style={{ display: 'none' }}
                      disabled={Boolean(uploadingSlot)}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        handleFilePicked(f, 'COMPANY_LOGO');
                      }}
                    />
                  </label>
                  {logoAssets.length > 0 && (
                    <button
                      type="button"
                      className="rixa-btn rixa-btn-danger rixa-btn-sm"
                      onClick={() =>
                        setUploadedAssets((prev) =>
                          prev.filter((a) => !['COMPANY_LOGO', 'COLLEGE_LOGO', 'DEPARTMENT_LOGO'].includes(a.assetType))
                        )
                      }
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>

              {/* 3. Optional Reference Image */}
              <div className={styles.assetSlot}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 13.5 }}>Reference Image (Optional)</strong>
                  {referenceAsset && <CheckCircle2 size={16} color="#8DBB2B" />}
                </div>
                <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  AI matches this sample&apos;s visual mood &amp; composition without copying text.
                </span>

                {referenceAsset && (
                  <div className={styles.uploadedThumb}>
                    <img
                      src={referenceAsset.secureUrl}
                      alt={referenceAsset.fileName}
                      style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                    />
                  </div>
                )}

                <div style={{ display: 'flex', gap: 6, marginTop: 'auto' }}>
                  <label
                    className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                    style={{ flex: 1, cursor: uploadingSlot ? 'wait' : 'pointer' }}
                  >
                    <ImageIcon size={14} />
                    {uploadingSlot === 'REFERENCE_IMAGE'
                      ? 'Uploading...'
                      : referenceAsset
                      ? 'Change Reference'
                      : 'Add Reference'}
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp"
                      style={{ display: 'none' }}
                      disabled={Boolean(uploadingSlot)}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        handleFilePicked(f, 'REFERENCE_IMAGE');
                      }}
                    />
                  </label>
                  {referenceAsset && (
                    <button
                      type="button"
                      className="rixa-btn rixa-btn-danger rixa-btn-sm"
                      onClick={() => setReferenceAsset(null)}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* ORIGINAL vs PROCESSED CUTOUT/ENHANCED COMPARISON PREVIEW */}
            {personComparison && (
              <div
                style={{
                  marginTop: 16,
                  padding: 14,
                  borderRadius: 12,
                  border: '1px solid rgba(21,155,208,0.28)',
                  background: '#F8FAFC',
                  display: 'grid',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <strong style={{ fontSize: 13 }}>
                    Photo Enhancement &amp; Background Removal Preview
                  </strong>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {!personComparison.usingOriginal ? (
                      <button
                        type="button"
                        className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                        disabled={Boolean(uploadingSlot)}
                        onClick={switchPersonToOriginal}
                      >
                        Use Original Instead
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="rixa-btn rixa-btn-primary rixa-btn-sm"
                        disabled={Boolean(uploadingSlot)}
                        onClick={switchPersonBackToProcessed}
                      >
                        Restore Cutout &amp; Enhanced
                      </button>
                    )}
                  </div>
                </div>

                <div className={styles.optionGrid2}>
                  <div style={{ textAlign: 'center', background: '#FFFFFF', borderRadius: 10, padding: 10, border: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
                      ORIGINAL UPLOAD
                    </div>
                    <img
                      src={personComparison.originalUrl}
                      alt="Original photo"
                      style={{ height: 120, objectFit: 'contain', margin: '0 auto', display: 'block' }}
                    />
                  </div>
                  <div
                    style={{
                      textAlign: 'center',
                      borderRadius: 10,
                      padding: 10,
                      border: '1px solid #159BD0',
                      background:
                        'repeating-conic-gradient(#e2e8f0 0% 25%, #ffffff 0% 50%) 50% / 14px 14px',
                    }}
                  >
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#0D2D4E', marginBottom: 6 }}>
                      {personComparison.usingOriginal
                        ? 'ACTIVE: ORIGINAL'
                        : `${personComparison.didCutout ? 'CUTOUT + ' : ''}${
                            personComparison.didEnhance ? 'ENHANCED' : 'PROCESSED'
                          }`}
                    </div>
                    <img
                      src={personComparison.processedAsset?.secureUrl}
                      alt="Enhanced cutout"
                      style={{ height: 120, objectFit: 'contain', margin: '0 auto', display: 'block' }}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* E. DESIGN DIRECTION & ADVANCED SETTINGS & GENERATE */}
          <div className={styles.stageCard}>
            <h2 className={styles.stageTitle}>4. Choose Visual Style &amp; Generate</h2>
            <p className={styles.stageDesc}>
              AI selects color harmony, background art, typography, and layout variations
              automatically with zero repetition.
            </p>

            <div className={styles.optionGrid3} style={{ marginBottom: 18 }}>
              {DESIGN_DIRECTIONS.map((dir) => {
                const active = designStyle === dir.name;
                return (
                  <button
                    key={dir.name}
                    type="button"
                    onClick={() => setDesignStyle(dir.name)}
                    className={`${styles.selectCard} ${active ? styles.selectCardActive : ''}`}
                    style={{ padding: 12, gap: 4 }}
                  >
                    <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                      <span
                        style={{
                          width: 12,
                          height: 12,
                          borderRadius: 999,
                          background: dir.accent,
                        }}
                      />
                      <span
                        style={{
                          width: 12,
                          height: 12,
                          borderRadius: 999,
                          background: dir.secondary,
                        }}
                      />
                      <strong style={{ fontSize: 13 }}>{dir.name}</strong>
                    </div>
                    <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{dir.hint}</span>
                  </button>
                );
              })}
            </div>

            {/* COLLAPSED ADVANCED SETTINGS ACCORDION */}
            <div
              style={{
                border: '1px solid var(--border-color)',
                borderRadius: 12,
                background: '#F8FAFC',
                marginBottom: 18,
              }}
            >
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  background: 'transparent',
                  border: 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  cursor: 'pointer',
                  fontSize: 13,
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <SlidersHorizontal size={15} color="#159BD0" />
                  Advanced Settings (School, Department, Specific Purpose, Custom Size, AI Options)
                </span>
                {showAdvanced ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>

              <AnimatePresence>
                {showAdvanced && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    style={{ overflow: 'hidden', borderTop: '1px solid var(--border-color)' }}
                  >
                    <div style={{ padding: 16, display: 'grid', gap: 16 }}>
                      <div className={styles.optionGrid2}>
                        <div>
                          <label className="rixa-label">School</label>
                          <select
                            className="rixa-select"
                            value={schoolId}
                            onChange={(e) => {
                              const nextS = e.target.value;
                              setSchoolId(nextS);
                              const firstD = allDepartments.find((d) => d.schoolId === nextS)?.id || '';
                              setDepartmentId(firstD);
                            }}
                          >
                            {schools.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="rixa-label">Department</label>
                          <select
                            className="rixa-select"
                            value={departmentId}
                            onChange={(e) => setDepartmentId(e.target.value)}
                          >
                            {departments.map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className={styles.optionGrid2}>
                        <div>
                          <label className="rixa-label">Audience Category</label>
                          <select
                            className="rixa-select"
                            value={audienceId}
                            onChange={(e) => {
                              const nextA = e.target.value;
                              setAudienceId(nextA);
                              const firstP = allPurposes.find((p) => p.audienceCategoryId === nextA)?.id || '';
                              setPurposeId(firstP);
                            }}
                          >
                            {audiences.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="rixa-label">Specific Database Purpose</label>
                          <select
                            className="rixa-select"
                            value={purposeId}
                            onChange={(e) => setPurposeId(e.target.value)}
                          >
                            {purposesForAudience.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {dynamicFields.length > 0 && (
                        <div>
                          <div className="rixa-label">Granular Purpose Fields ({selectedPurpose?.name})</div>
                          <div className={styles.optionGrid2}>
                            {dynamicFields.map((field) => (
                              <div key={field.key}>
                                <label className="rixa-label" style={{ fontSize: 11.5 }}>
                                  {field.label}
                                </label>
                                <input
                                  type="text"
                                  className="rixa-input"
                                  placeholder={field.placeholder || ''}
                                  value={extraDetails[field.key] || ''}
                                  onChange={(e) =>
                                    setExtraDetails((prev) => ({
                                      ...prev,
                                      [field.key]: e.target.value,
                                    }))
                                  }
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className={styles.optionGrid3}>
                        <div>
                          <label className="rixa-label">Dimension Preset</label>
                          <select
                            className="rixa-select"
                            value={dimensionPreset}
                            onChange={(e) => setDimensionPreset(e.target.value)}
                          >
                            {Object.values(POSTER_DIMENSION_PRESETS).map((preset) => (
                              <option key={preset.id} value={preset.id}>
                                {preset.label} ({preset.description})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="rixa-label">AI Provider Routing</label>
                          <select
                            className="rixa-select"
                            value={preferredProvider}
                            onChange={(e) => setPreferredProvider(e.target.value)}
                          >
                            <option value="">
                              Auto ({aiStatus?.envStatus?.ai?.providerOrder?.join(' → ') || 'openai → gemini'})
                            </option>
                            <option value="openai">Prefer OpenAI</option>
                            <option value="gemini">Prefer Google Gemini</option>
                          </select>
                        </div>
                        <div>
                          <label className="rixa-label">Starter Template (Manual)</label>
                          <select
                            className="rixa-select"
                            value={selectedTemplateId}
                            onChange={(e) => setSelectedTemplateId(e.target.value)}
                          >
                            <option value="">Fresh AI Design</option>
                            {templates.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {dimensionPreset === 'custom' && (
                        <div style={{ display: 'flex', gap: 12, maxWidth: 320 }}>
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

                      <div className={styles.optionGrid2}>
                        <div>
                          <label className="rixa-label">Document Title</label>
                          <input
                            className="rixa-input"
                            placeholder="Optional internal poster title"
                            value={posterTitle}
                            onChange={(e) => setPosterTitle(e.target.value)}
                          />
                        </div>
                        <div>
                          <label className="rixa-label">Extra Slot Upload (Signature / Dept Logo / BG)</label>
                          <label className="rixa-btn rixa-btn-secondary rixa-btn-sm" style={{ cursor: 'pointer', width: '100%' }}>
                            <Upload size={14} /> Upload Signature / Graphic
                            <input
                              type="file"
                              accept=".jpg,.jpeg,.png,.webp,.svg"
                              style={{ display: 'none' }}
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                e.target.value = '';
                                handleFilePicked(f, 'SIGNATURE');
                              }}
                            />
                          </label>
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12.5 }}>
                          <input
                            type="checkbox"
                            checked={generateAiBackground}
                            onChange={(e) => setGenerateAiBackground(e.target.checked)}
                          />
                          AI-Generated Subject Background Artwork
                        </label>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12.5 }}>
                          <input
                            type="checkbox"
                            checked={multiConceptReview}
                            onChange={(e) => setMultiConceptReview(e.target.checked)}
                          />
                          Generate 2 Concept Designs to Compare First
                        </label>
                      </div>

                      {existingAssets.length > 0 && (
                        <div>
                          <div className="rixa-label">Reuse Existing Assets ({ASSET_SLOTS.length} types supported)</div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                            {existingAssets.slice(0, 10).map((asset) => {
                              const picked = uploadedAssets.some((a) => a.id === asset.id);
                              return (
                                <button
                                  key={asset.id}
                                  type="button"
                                  onClick={() => toggleExistingAsset(asset)}
                                  style={{
                                    padding: '4px 8px',
                                    borderRadius: 8,
                                    border: picked ? '2px solid #159BD0' : '1px solid var(--border-color)',
                                    background: picked ? 'var(--rixa-blue-soft)' : '#fff',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 6,
                                    fontSize: 11.5,
                                    cursor: 'pointer',
                                  }}
                                >
                                  <img
                                    src={asset.secureUrl}
                                    alt={asset.fileName}
                                    style={{ width: 24, height: 24, objectFit: 'cover', borderRadius: 4 }}
                                  />
                                  <span>{asset.fileName.slice(0, 18)}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <div>
                        <label className="rixa-label">Creative Direction Notes for AI</label>
                        <textarea
                          rows={2}
                          className="rixa-textarea"
                          placeholder="e.g. Purple and gold university sports vibe, subtle campus skyline backdrop..."
                          value={designNotes}
                          onChange={(e) => setDesignNotes(e.target.value)}
                        />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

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
                  marginBottom: 14,
                }}
              >
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{genError}</span>
              </div>
            )}

            {generating && (
              <div style={{ marginBottom: 16 }}>
                <AiProgressBar active={generating} mode="generate" />
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="rixa-btn rixa-btn-secondary"
                disabled={generating}
                onClick={handleCreateFromTemplateOrBlank}
              >
                <LayoutTemplate size={16} />
                {selectedTemplateId ? 'Open Template in Editor' : 'Start Blank in Editor'}
              </button>

              <button
                type="button"
                className="rixa-btn rixa-btn-creative"
                style={{ padding: '12px 24px', fontSize: 15 }}
                disabled={generating || Boolean(uploadingSlot)}
                onClick={() => handleGenerateAiPoster(0)}
              >
                <Sparkles size={18} />
                {generating ? 'Generating Poster Designs...' : 'Generate Poster'}
              </button>
            </div>
          </div>
        </div>

        {/* LIVE SUMMARY & MOOD PREVIEW SIDEBAR */}
        <aside className={styles.livePreviewCard} aria-label="Live Poster Style Preview">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Wand2 size={15} color="#F36C21" /> Live Studio Summary
            </strong>
            <span className="rixa-badge rixa-badge-blue" style={{ fontSize: 11 }}>
              {activeSimplePurpose.label}
            </span>
          </div>

          <div
            className={styles.previewPosterMock}
            style={{
              background: `linear-gradient(145deg, ${activeStyleMeta.accent}18 0%, #FFFFFF 55%, ${activeStyleMeta.secondary}18 100%)`,
              color: '#162230',
              aspectRatio:
                dimensionPreset === 'landscape_a4'
                  ? '1.414 / 1'
                  : dimensionPreset === 'square_1_1'
                  ? '1 / 1'
                  : '1 / 1.35',
            }}
          >
            <div
              style={{
                background: '#FFFFFF',
                borderRadius: 6,
                padding: '4px 6px',
                boxShadow: '0 2px 6px rgba(15, 23, 42, 0.08)',
              }}
            >
              <img
                src={headerBannerUrl}
                alt="RGU Official Header"
                style={{ width: '100%', height: 28, objectFit: 'contain', display: 'block' }}
              />
            </div>

            <div style={{ fontSize: 10, fontWeight: 700, opacity: 0.85, textAlign: 'center' }}>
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
                  background: activeStyleMeta.accent,
                  color: '#FFFFFF',
                }}
              >
                {designStyle.toUpperCase()}
              </span>
              <div style={{ fontSize: 16, fontWeight: 800, lineHeight: 1.15 }}>
                {String(mainHeadline || selectedPurpose?.name || 'Your Poster Headline').slice(0, 48)}
              </div>
              {(eventDate || eventTime || eventVenue) && (
                <div style={{ fontSize: 10, opacity: 0.85 }}>
                  {[eventDate, eventTime, eventVenue].filter(Boolean).join(' • ')}
                </div>
              )}
              {uploadedAssets.length > 0 && (
                <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 4 }}>
                  {uploadedAssets.slice(0, 2).map((a) => (
                    <img
                      key={a.id}
                      src={a.secureUrl}
                      alt={a.fileName}
                      style={{
                        width: 48,
                        height: 48,
                        objectFit: 'contain',
                        borderRadius: 10,
                        background: 'rgba(255,255,255,0.65)',
                        padding: 2,
                        border: `1.5px solid ${activeStyleMeta.secondary}`,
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
                background: 'rgba(21,155,208,0.1)',
                textAlign: 'center',
              }}
            >
              {POSTER_DIMENSION_PRESETS[dimensionPreset]?.label || 'Custom Size'} •{' '}
              {uploadedAssets.length} media attached
            </div>
          </div>

          <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5, display: 'grid', gap: 6 }}>
            <div>
              <strong>BG Removal:</strong> {autoRemoveBg ? 'On (Transparent PNG)' : 'Off'}
            </div>
            <div>
              <strong>Photo Enhance:</strong> {autoEnhancePhoto ? 'On (Clarity & Lighting)' : 'Off'}
            </div>
            <div>
              <strong>AI Engine:</strong>{' '}
              {preferredProvider ||
                (aiStatus?.envStatus?.ai?.providerOrder || ['openai', 'gemini']).join(' → ')}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
