'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import * as fabric from 'fabric';
import { jsPDF } from 'jspdf';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookmarkPlus,
  CheckCircle2,
  Copy,
  Crop,
  Download,
  Eye,
  Grid,
  History,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Lock,
  Maximize2,
  Palette,
  Redo2,
  RefreshCw,
  Save,
  Scissors,
  Shapes,
  Sparkles,
  Square,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Upload,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import AiProgressBar from '@/components/AiProgressBar';
import PosterThumbnail from '@/components/PosterThumbnail';
import { removePersonBackgroundClient } from '@/lib/image/client-bg-removal';
import styles from './editor.module.css';

const CUSTOM_FABRIC_PROPS = [
  'rixaId',
  'rixaRole',
  'rixaTargetWidth',
  'rixaTargetHeight',
  'rixaImageFit',
  'rixaClipShape',
  'rixaPathSpace',
  'rixaBox',
];

// Fits a composer-placed image into its target box (contain/cover) and applies an arch/circle/rounded clip.
function fitImageToBox(img) {
  const { x, y, w, h, fit, clip } = img.rixaBox;
  const el = img.getElement?.();
  const nw = el?.naturalWidth || el?.width || img.width;
  const nh = el?.naturalHeight || el?.height || img.height;
  if (!nw || !nh) return;
  const scale = fit === 'contain' ? Math.min(w / nw, h / nh) : Math.max(w / nw, h / nh);
  img.set({
    width: nw,
    height: nh,
    scaleX: scale,
    scaleY: scale,
    left: x + (w - nw * scale) / 2,
    top: y + (h - nh * scale) / 2,
  });
  let clipPath = null;
  if (clip === 'circle') {
    clipPath = new fabric.Circle({ radius: Math.min(w, h) / 2, left: x + (w - Math.min(w, h)) / 2, top: y + (h - Math.min(w, h)) / 2, absolutePositioned: true });
  } else if (clip === 'rounded') {
    clipPath = new fabric.Rect({ left: x, top: y, width: w, height: h, rx: 24, ry: 24, absolutePositioned: true });
  } else if (clip === 'arch') {
    const d = `M ${x} ${y + h} V ${y + w / 2} A ${w / 2} ${w / 2} 0 0 1 ${x + w} ${y + w / 2} V ${y + h} Z`;
    clipPath = new fabric.Path(d, { left: x, top: y, absolutePositioned: true });
  } else if (fit === 'cover') {
    clipPath = new fabric.Rect({ left: x, top: y, width: w, height: h, absolutePositioned: true });
  }
  if (clipPath) img.set({ clipPath });
}

const POSTER_FONTS = [
  'Plus Jakarta Sans',
  'Inter',
  'Montserrat',
  'Playfair Display',
  'Space Grotesk',
  'Poppins',
  'Dancing Script',
  'Georgia',
  'Arial',
];

const AI_QUICK_PROMPTS = [
  'Remove the background of the person',
  'Improve the lighting of the uploaded photograph',
  'Make the background more professional',
  'Give the poster a premium university design',
  'Change the colour palette to purple and gold',
  'Make the headline larger and bolder',
];

const BG_PRESETS = [
  '#FFFFFF',
  '#F7F9FB',
  '#E8F6FC',
  '#FFF6F0',
  '#F1F8E3',
  '#0F172A',
  '#134B70',
  '#20242A',
];

function makeId(prefix = 'el') {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export default function PosterEditor({
  initialPoster,
  templates = [],
  initialAssets = [],
  branding = null,
}) {
  const router = useRouter();
  const canvasDomRef = useRef(null);
  const viewportRef = useRef(null);
  const fabricRef = useRef(null);
  const suppressHistoryRef = useRef(false);
  const historyRef = useRef([]);
  const historyIdxRef = useRef(-1);
  const autosaveTimerRef = useRef(null);

  const posterWidth = Number(initialPoster.dimensions?.width || initialPoster.canvasJson?.width || 794);
  const posterHeight = Number(initialPoster.dimensions?.height || initialPoster.canvasJson?.height || 1123);
  const exportMultiplier = Number(initialPoster.dimensions?.exportMultiplier || 2);

  const [title, setTitle] = useState(initialPoster.title);
  const [status, setStatus] = useState(initialPoster.status);
  const [leftTab, setLeftTab] = useState('text');
  const [zoom, setZoom] = useState(0.62);
  const [showGrid, setShowGrid] = useState(false);
  const [snapGuide, setSnapGuide] = useState({ x: false, y: false });
  const [layers, setLayers] = useState([]);
  const [selectedProps, setSelectedProps] = useState(null);
  const [canvasBg, setCanvasBg] = useState(initialPoster.canvasJson?.background || '#FFFFFF');
  const [assets, setAssets] = useState(initialAssets);
  const [versions, setVersions] = useState(initialPoster.versions || []);

  // History buttons state
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  // Saving & status state
  const [saving, setSaving] = useState(false);
  const [saveLabel, setSaveLabel] = useState('All changes synced');
  const [banner, setBanner] = useState({ type: '', text: '' });

  // AI Prompt-Based Editing & Preview
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiStageLabel, setAiStageLabel] = useState('');
  const [regenBusy, setRegenBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState('');
  const [pendingAiPreview, setPendingAiPreview] = useState(null);

  // Modals
  const [showPreview, setShowPreview] = useState(false);
  const [previewSrc, setPreviewSrc] = useState('');
  const [showVersionsModal, setShowVersionsModal] = useState(false);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [tplName, setTplName] = useState(`${initialPoster.title} Template`);
  const [tplCategory, setTplCategory] = useState(initialPoster.audienceCategory?.name || 'General');
  const [showExportMenu, setShowExportMenu] = useState(false);

  const serializeCanvas = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return null;
    const raw = canvas.toObject(CUSTOM_FABRIC_PROPS);
    return {
      ...raw,
      width: posterWidth,
      height: posterHeight,
      background: canvas.backgroundColor || '#FFFFFF',
    };
  }, [posterWidth, posterHeight]);

  const syncLayersAndSelection = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    const objs = canvas.getObjects();
    setLayers(
      objs
        .map((obj, idx) => ({
          index: idx,
          rixaId: obj.rixaId || `layer_${idx}`,
          type: obj.type,
          label:
            obj.text?.slice(0, 24) ||
            obj.rixaRole?.replace(/_/g, ' ') ||
            obj.type,
          locked: Boolean(obj.lockMovementX),
          isSelected: obj === active,
          obj,
        }))
        .reverse()
    );
    if (!active) {
      setSelectedProps(null);
      return;
    }

    const isGroupSelection = active.type === 'activeselection' || active.type === 'activeSelection';
    const isGroup = active.type === 'group';
    const isText = ['textbox', 'i-text', 'text'].includes(String(active.type).toLowerCase());
    const isImage = String(active.type).toLowerCase() === 'image';

    setSelectedProps({
      type: active.type,
      isText,
      isImage,
      isGroup,
      isMulti: isGroupSelection,
      left: Math.round(active.left || 0),
      top: Math.round(active.top || 0),
      width: Math.round(active.getScaledWidth ? active.getScaledWidth() : active.width || 0),
      height: Math.round(active.getScaledHeight ? active.getScaledHeight() : active.height || 0),
      angle: Math.round(active.angle || 0),
      opacity: Number((active.opacity ?? 1).toFixed(2)),
      fill: typeof active.fill === 'string' ? active.fill : '#159BD0',
      stroke: typeof active.stroke === 'string' ? active.stroke : '#20242A',
      strokeWidth: Number(active.strokeWidth || 0),
      rx: Number(active.rx || 0),
      text: active.text || '',
      fontFamily: active.fontFamily || 'Plus Jakarta Sans',
      fontSize: Number(active.fontSize || 24),
      fontWeight: String(active.fontWeight || '600'),
      fontStyle: active.fontStyle || 'normal',
      textAlign: active.textAlign || 'left',
      lineHeight: Number(active.lineHeight || 1.2),
      hasShadow: Boolean(active.shadow),
      locked: Boolean(active.lockMovementX),
      cropX: Number(active.cropX || 0),
      cropY: Number(active.cropY || 0),
    });
  }, []);

  const pushHistorySnapshot = useCallback(() => {
    if (suppressHistoryRef.current) return;
    const snapshot = serializeCanvas();
    if (!snapshot) return;

    const jsonStr = JSON.stringify(snapshot);
    const current = historyRef.current[historyIdxRef.current];
    if (current === jsonStr) return;

    const sliced = historyRef.current.slice(0, historyIdxRef.current + 1);
    sliced.push(jsonStr);
    if (sliced.length > 35) sliced.shift();

    historyRef.current = sliced;
    historyIdxRef.current = sliced.length - 1;
    setCanUndo(historyIdxRef.current > 0);
    setCanRedo(false);
    setSaveLabel('Unsaved changes');
  }, [serializeCanvas]);

  const loadJsonIntoCanvas = useCallback(
    async (jsonObj, recordAsInitial = false) => {
      const canvas = fabricRef.current;
      if (!canvas || !jsonObj) return;

      suppressHistoryRef.current = true;
      try {
        const bg = jsonObj.background || '#FFFFFF';
        try {
          await Promise.race([
            Promise.all(
              ['800 24px Poppins', '700 16px Montserrat', '800 16px Montserrat', '700 24px "Dancing Script"'].map((f) =>
                document.fonts.load(f, 'Aa')
              )
            ),
            new Promise((resolve) => setTimeout(resolve, 450)),
          ]);
        } catch {
          // fonts are best-effort; canvas falls back gracefully
        }
        await canvas.loadFromJSON({
          ...jsonObj,
          background: bg,
        });
        canvas.backgroundColor = bg;
        setCanvasBg(bg);

        // Normalize target dimensions for newly placed AI images
        for (const obj of canvas.getObjects()) {
          if (!obj.rixaId) obj.rixaId = makeId(obj.type || 'obj');
          if (String(obj.type).toLowerCase() === 'image' && obj.rixaBox) {
            fitImageToBox(obj);
            delete obj.rixaBox;
            continue;
          }
          if (
            String(obj.type).toLowerCase() === 'image' &&
            obj.rixaTargetWidth &&
            obj.rixaTargetHeight &&
            obj.width
          ) {
            const targetW = Number(obj.rixaTargetWidth);
            const targetH = Number(obj.rixaTargetHeight);
            const scale = Math.min(targetW / obj.width, targetH / obj.height);
            obj.set({ scaleX: scale, scaleY: scale });
            delete obj.rixaTargetWidth;
            delete obj.rixaTargetHeight;
          }
        }

        canvas.renderAll();
        syncLayersAndSelection();

        if (recordAsInitial) {
          const initialSnap = JSON.stringify(serializeCanvas());
          historyRef.current = [initialSnap];
          historyIdxRef.current = 0;
          setCanUndo(false);
          setCanRedo(false);
        }
      } finally {
        suppressHistoryRef.current = false;
      }
    },
    [serializeCanvas, syncLayersAndSelection]
  );

  const computeFitZoom = useCallback(() => {
    const vp = viewportRef.current;
    const availW = vp ? Math.max(240, vp.clientWidth - 52) : Math.max(260, window.innerWidth - 880);
    const availH = vp ? Math.max(240, vp.clientHeight - 52) : Math.max(260, window.innerHeight - 280);
    const nextZoom = Math.min(availW / posterWidth, availH / posterHeight, 0.95);
    return Math.max(0.2, Number(nextZoom.toFixed(2)));
  }, [posterWidth, posterHeight]);

  // Initialize Fabric.js canvas once
  useEffect(() => {
    if (!canvasDomRef.current) return;

    const canvas = new fabric.Canvas(canvasDomRef.current, {
      width: posterWidth,
      height: posterHeight,
      backgroundColor: initialPoster.canvasJson?.background || '#FFFFFF',
      preserveObjectStacking: true,
      selection: true,
    });
    fabricRef.current = canvas;

    // Fit initial zoom accurately inside the real viewport container
    requestAnimationFrame(() => setZoom(computeFitZoom()));

    canvas.on('selection:created', syncLayersAndSelection);
    canvas.on('selection:updated', syncLayersAndSelection);
    canvas.on('selection:cleared', syncLayersAndSelection);
    canvas.on('object:modified', () => {
      setSnapGuide({ x: false, y: false });
      syncLayersAndSelection();
      pushHistorySnapshot();
    });
    canvas.on('object:added', () => {
      syncLayersAndSelection();
      pushHistorySnapshot();
    });
    canvas.on('object:removed', () => {
      syncLayersAndSelection();
      pushHistorySnapshot();
    });

    // Center alignment snapping
    canvas.on('object:moving', (e) => {
      const obj = e.target;
      if (!obj) return;
      const objCenter = obj.getCenterPoint();
      const canvasCenterX = posterWidth / 2;
      const canvasCenterY = posterHeight / 2;
      let snapX = false;
      let snapY = false;

      if (Math.abs(objCenter.x - canvasCenterX) < 8) {
        obj.setPositionByOrigin(new fabric.Point(canvasCenterX, objCenter.y), 'center', 'center');
        snapX = true;
      }
      const updatedCenter = obj.getCenterPoint();
      if (Math.abs(updatedCenter.y - canvasCenterY) < 8) {
        obj.setPositionByOrigin(
          new fabric.Point(updatedCenter.x, canvasCenterY),
          'center',
          'center'
        );
        snapY = true;
      }
      setSnapGuide({ x: snapX, y: snapY });
    });

    loadJsonIntoCanvas(initialPoster.canvasJson, true);

    return () => {
      canvas.dispose();
      fabricRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persistPoster = useCallback(
    async ({ nextStatus = status, createVersion = false, silent = false } = {}) => {
      const canvasJson = serializeCanvas();
      if (!canvasJson) return;
      if (!silent) setSaving(true);
      setSaveLabel('Saving...');

      let thumbnailUrl = null;
      try {
        thumbnailUrl = fabricRef.current.toDataURL({
          format: 'jpeg',
          quality: 0.7,
          multiplier: 0.35,
        });
      } catch {
        thumbnailUrl = null;
      }

      try {
        const res = await fetch(`/api/posters/${initialPoster.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: title.trim() || initialPoster.title,
            status: nextStatus,
            canvasJson,
            thumbnailUrl,
            createVersion,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          if (!silent) setBanner({ type: 'error', text: data.error || 'Save failed.' });
          setSaveLabel('Save failed');
          return;
        }

        setStatus(data.poster.status);
        setSaveLabel(createVersion ? 'Saved & versioned' : 'Saved');
        if (!silent && createVersion) {
          setBanner({ type: 'success', text: 'Poster saved and new version snapshot recorded.' });
          fetch(`/api/posters/${initialPoster.id}/versions`)
            .then((r) => r.json())
            .then((v) => setVersions(v.versions || []))
            .catch(() => {});
        }
      } catch {
        if (!silent) setBanner({ type: 'error', text: 'Network error while saving poster.' });
        setSaveLabel('Save failed');
      } finally {
        if (!silent) setSaving(false);
      }
    },
    [initialPoster.id, initialPoster.title, serializeCanvas, status, title]
  );

  // Debounced autosave when canvas has unsaved changes
  useEffect(() => {
    if (saveLabel !== 'Unsaved changes') return;
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      persistPoster({ nextStatus: status, createVersion: false, silent: true });
    }, 12000);
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, [saveLabel, persistPoster, status]);

  const handleUndo = useCallback(async () => {
    if (historyIdxRef.current <= 0) return;
    historyIdxRef.current -= 1;
    const snap = JSON.parse(historyRef.current[historyIdxRef.current]);
    await loadJsonIntoCanvas(snap, false);
    setCanUndo(historyIdxRef.current > 0);
    setCanRedo(historyIdxRef.current < historyRef.current.length - 1);
  }, [loadJsonIntoCanvas]);

  const handleRedo = useCallback(async () => {
    if (historyIdxRef.current >= historyRef.current.length - 1) return;
    historyIdxRef.current += 1;
    const snap = JSON.parse(historyRef.current[historyIdxRef.current]);
    await loadJsonIntoCanvas(snap, false);
    setCanUndo(historyIdxRef.current > 0);
    setCanRedo(historyIdxRef.current < historyRef.current.length - 1);
  }, [loadJsonIntoCanvas]);

  const deleteSelected = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const active = canvas.getActiveObjects();
    if (!active || active.length === 0) return;
    canvas.discardActiveObject();
    active.forEach((obj) => canvas.remove(obj));
    canvas.requestRenderAll();
    syncLayersAndSelection();
  }, [syncLayersAndSelection]);

  const duplicateSelected = useCallback(async () => {
    const canvas = fabricRef.current;
    const active = canvas?.getActiveObject();
    if (!canvas || !active) return;
    const cloned = await active.clone(CUSTOM_FABRIC_PROPS);
    cloned.set({
      left: (active.left || 0) + 24,
      top: (active.top || 0) + 24,
      rixaId: makeId('dup'),
    });
    canvas.add(cloned);
    canvas.setActiveObject(cloned);
    canvas.requestRenderAll();
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    function onKeyDown(e) {
      const tag = document.activeElement?.tagName?.toLowerCase();
      const editingCanvasText = fabricRef.current?.getActiveObject()?.isEditing;
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || editingCanvasText) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        persistPoster({ nextStatus: 'SAVED', createVersion: true });
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        duplicateSelected();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        deleteSelected();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteSelected, duplicateSelected, handleRedo, handleUndo, persistPoster]);

  // Add elements
  function addTextElement(preset) {
    const canvas = fabricRef.current;
    if (!canvas) return;
    const stylesMap = {
      heading: { text: 'ADD A HEADING', fontSize: 42, fontWeight: '800', top: 140 },
      subheading: { text: 'Supporting Subheadline', fontSize: 24, fontWeight: '600', top: 220 },
      body: { text: 'Add descriptive institutional details here.', fontSize: 16, fontWeight: '400', top: 300 },
      badge: { text: 'EXCELLENCE AWARD', fontSize: 14, fontWeight: '700', top: 100, fill: '#159BD0' },
    };
    const cfg = stylesMap[preset] || stylesMap.body;
    const tb = new fabric.Textbox(cfg.text, {
      rixaId: makeId('txt'),
      rixaRole: preset,
      left: 80,
      top: cfg.top,
      width: 480,
      fontFamily: 'Plus Jakarta Sans',
      fontSize: cfg.fontSize,
      fontWeight: cfg.fontWeight,
      fill: cfg.fill || '#20242A',
    });
    canvas.add(tb);
    canvas.setActiveObject(tb);
    canvas.requestRenderAll();
  }

  function addShapeElement(kind) {
    const canvas = fabricRef.current;
    if (!canvas) return;
    let obj;
    if (kind === 'rect') {
      obj = new fabric.Rect({
        rixaId: makeId('rect'),
        left: 120,
        top: 180,
        width: 260,
        height: 150,
        fill: '#159BD0',
        rx: 14,
        ry: 14,
      });
    } else if (kind === 'card') {
      obj = new fabric.Rect({
        rixaId: makeId('card'),
        left: 80,
        top: 260,
        width: 420,
        height: 220,
        fill: '#F7F9FB',
        stroke: '#E5E9EF',
        strokeWidth: 2,
        rx: 18,
        ry: 18,
      });
    } else if (kind === 'circle') {
      obj = new fabric.Circle({
        rixaId: makeId('circle'),
        left: 180,
        top: 220,
        radius: 80,
        fill: '#F36C21',
      });
    } else if (kind === 'triangle') {
      obj = new fabric.Triangle({
        rixaId: makeId('tri'),
        left: 200,
        top: 220,
        width: 150,
        height: 140,
        fill: '#8DBB2B',
      });
    } else {
      obj = new fabric.Rect({
        rixaId: makeId('line'),
        left: 60,
        top: 320,
        width: 400,
        height: 4,
        fill: '#159BD0',
      });
    }
    canvas.add(obj);
    canvas.setActiveObject(obj);
    canvas.requestRenderAll();
  }

  async function addImageFromUrl(url, label = 'image') {
    const canvas = fabricRef.current;
    if (!canvas || !url) return;
    try {
      const img = await fabric.FabricImage.fromURL(url, { crossOrigin: 'anonymous' });
      const maxDim = 280;
      const scale = Math.min(maxDim / (img.width || maxDim), maxDim / (img.height || maxDim), 1);
      img.set({
        rixaId: makeId('img'),
        rixaRole: label,
        left: 140,
        top: 200,
        scaleX: scale,
        scaleY: scale,
      });
      canvas.add(img);
      canvas.setActiveObject(img);
      canvas.requestRenderAll();
    } catch {
      setBanner({ type: 'error', text: 'Unable to load image onto canvas.' });
    }
  }

  async function handleDirectUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('assetType', 'GRAPHIC');
    formData.append('posterId', initialPoster.id);

    const res = await fetch('/api/assets/upload', { method: 'POST', body: formData });
    const data = await res.json();
    e.target.value = '';
    if (!res.ok) {
      setBanner({ type: 'error', text: data.error || 'Upload failed.' });
      return;
    }
    setAssets((prev) => [data.asset, ...prev]);
    await addImageFromUrl(data.asset.secureUrl, data.asset.fileName);
  }

  function updateActiveProperty(prop, value) {
    const canvas = fabricRef.current;
    const active = canvas?.getActiveObject();
    if (!canvas || !active) return;

    if (prop === 'width' && active.width) {
      active.set({ scaleX: Math.max(0.05, Number(value) / active.width) });
    } else if (prop === 'height' && active.height) {
      active.set({ scaleY: Math.max(0.05, Number(value) / active.height) });
    } else if (prop === 'shadow') {
      active.set(
        'shadow',
        value
          ? new fabric.Shadow({ color: 'rgba(15, 23, 42, 0.16)', blur: 18, offsetX: 0, offsetY: 6 })
          : null
      );
    } else if (prop === 'locked') {
      active.set({
        lockMovementX: value,
        lockMovementY: value,
        lockRotation: value,
        lockScalingX: value,
        lockScalingY: value,
      });
    } else {
      active.set(prop, value);
    }
    active.setCoords();
    canvas.requestRenderAll();
    syncLayersAndSelection();
    pushHistorySnapshot();
  }

  function handleGroupOrUngroup() {
    const canvas = fabricRef.current;
    const active = canvas?.getActiveObject();
    if (!canvas || !active) return;

    if (active.type === 'activeselection' || active.type === 'activeSelection') {
      const objs = active.getObjects();
      canvas.discardActiveObject();
      objs.forEach((o) => canvas.remove(o));
      const group = new fabric.Group(objs, { rixaId: makeId('grp') });
      canvas.add(group);
      canvas.setActiveObject(group);
      canvas.requestRenderAll();
    } else if (active.type === 'group') {
      const objs = active.removeAll();
      canvas.remove(active);
      objs.forEach((o) => canvas.add(o));
      const sel = new fabric.ActiveSelection(objs, { canvas });
      canvas.setActiveObject(sel);
      canvas.requestRenderAll();
    }
    syncLayersAndSelection();
    pushHistorySnapshot();
  }

  function handleLayerOrder(action) {
    const canvas = fabricRef.current;
    const active = canvas?.getActiveObject();
    if (!canvas || !active) return;
    if (action === 'front') canvas.bringObjectToFront(active);
    if (action === 'back') canvas.sendObjectToBack(active);
    if (action === 'forward') canvas.bringObjectForward(active);
    if (action === 'backward') canvas.sendObjectBackwards(active);
    canvas.requestRenderAll();
    syncLayersAndSelection();
    pushHistorySnapshot();
  }

  function handleBackgroundColor(hex) {
    const canvas = fabricRef.current;
    if (!canvas) return;
    canvas.backgroundColor = hex;
    setCanvasBg(hex);
    canvas.requestRenderAll();
    pushHistorySnapshot();
  }

  async function handleRegenerateVariation() {
    if (regenBusy || aiBusy) return;
    setRegenBusy(true);
    setBanner({ type: '', text: '' });
    try {
      const res = await fetch(`/api/posters/${initialPoster.id}/regenerate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ seed: Math.floor(Math.random() * 10000) }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: 'error', text: data.error || 'Could not generate variation.' });
        return;
      }
      await loadJsonIntoCanvas(data.canvasJson, false);
      pushHistorySnapshot();
      setBanner({
        type: 'success',
        text: `Generated fresh creative variation (${data.layoutVariant || 'styled'} via ${data.provider}).`,
      });
    } catch {
      setBanner({ type: 'error', text: 'Network error while generating variation.' });
    } finally {
      setRegenBusy(false);
    }
  }

  function findTargetPersonImageObject() {
    const canvas = fabricRef.current;
    if (!canvas) return null;
    const active = canvas.getActiveObject();
    if (active && String(active.type).toLowerCase() === 'image') {
      return active;
    }
    const imgs = canvas.getObjects().filter((o) => String(o.type).toLowerCase() === 'image');
    const nonHeaderImgs = imgs.filter((o) => {
      const src = String(o.src || o.getSrc?.() || '');
      return !src.includes('/branding/') && o.rixaId !== 'canvas_ai_backdrop';
    });
    return (
      nonHeaderImgs.find((o) => /student|staff|group|photo/i.test(o.rixaRole || o.rixaId || '')) ||
      nonHeaderImgs[0] ||
      null
    );
  }

  function replaceImageSrcInCanvasJson(canvasJson, targetRixaId, newAsset, options = {}) {
    const next = JSON.parse(JSON.stringify(canvasJson));
    const objs = Array.isArray(next.objects) ? next.objects : [];
    const idx = objs.findIndex((o) => o.rixaId === targetRixaId);
    if (idx === -1) return next;

    const old = objs[idx];
    const displayedW = Math.round((old.width || 240) * (old.scaleX || 1));
    const displayedH = Math.round((old.height || 260) * (old.scaleY || 1));
    const nextW = newAsset.width || displayedW;
    const nextH = newAsset.height || displayedH;
    const scale = options.fitContain
      ? Math.min(displayedW / nextW, displayedH / nextH)
      : Math.min(displayedW / nextW, displayedH / nextH);

    const updated = {
      ...old,
      src: newAsset.secureUrl,
      crossOrigin: 'anonymous',
      width: nextW,
      height: nextH,
      scaleX: Number(scale.toFixed(4)),
      scaleY: Number(scale.toFixed(4)),
    };

    if (options.clearClip) {
      delete updated.clipPath;
      delete updated.rixaBox;
      updated.rixaClipShape = 'none';
      updated.rixaImageFit = 'contain';
      updated.shadow = updated.shadow || {
        color: 'rgba(15, 23, 42, 0.25)',
        blur: 28,
        offsetX: 0,
        offsetY: 10,
      };
    }

    objs[idx] = updated;
    next.objects = objs;
    return next;
  }

  async function runImageBackgroundRemoval({ showPreviewModal = true, clearPrompt = false } = {}) {
    const target = findTargetPersonImageObject();
    if (!target) {
      setBanner({ type: 'error', text: 'Select or upload a person photograph first to remove its background.' });
      return;
    }

    const srcUrl = target.getSrc?.() || target.src;
    if (!srcUrl) {
      setBanner({ type: 'error', text: 'Selected image has no readable source URL.' });
      return;
    }

    const beforeJson = serializeCanvas();
    setPhotoBusy('bg');
    setAiBusy(true);
    setAiStageLabel('Detecting person & removing background via neural segmentation...');
    setBanner({ type: '', text: '' });

    try {
      const response = await fetch(srcUrl, { mode: 'cors' });
      const blob = await response.blob();
      const cutoutFile = await removePersonBackgroundClient(blob, {
        onProgress: (pct) =>
          setAiStageLabel(`Removing person background cleanly (${pct}%)...`),
      });

      setAiStageLabel('Enhancing cutout clarity & saving transparent PNG...');
      const formData = new FormData();
      formData.append('file', cutoutFile);
      formData.append('assetType', 'STUDENT_PHOTO');
      formData.append('autoEnhance', 'true');
      formData.append('posterId', initialPoster.id);

      const uploadRes = await fetch('/api/assets/upload', { method: 'POST', body: formData });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) {
        throw new Error(uploadData.error || 'Could not upload extracted transparent PNG.');
      }

      setAssets((prev) => [uploadData.asset, ...prev]);
      const afterJson = replaceImageSrcInCanvasJson(beforeJson, target.rixaId, uploadData.asset, {
        clearClip: true,
        fitContain: true,
      });

      if (showPreviewModal) {
        setPendingAiPreview({
          beforeJson,
          afterJson,
          summary: 'Extracted foreground person with clean transparent edges and subtle depth shadow.',
          metaText: 'Neural Portrait Cutout + Sharp Studio Enhancement',
          warning: null,
          clearPrompt,
        });
      } else {
        await loadJsonIntoCanvas(afterJson, false);
        pushHistorySnapshot();
        setBanner({ type: 'success', text: 'Person background removed cleanly.' });
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.message || 'Background removal failed.' });
    } finally {
      setPhotoBusy('');
      setAiBusy(false);
      setAiStageLabel('');
    }
  }

  async function runPhotoEnhancement({ showPreviewModal = true, clearPrompt = false } = {}) {
    const target = findTargetPersonImageObject();
    if (!target) {
      setBanner({ type: 'error', text: 'Select or upload a photograph first to enhance it.' });
      return;
    }

    const srcUrl = target.getSrc?.() || target.src;
    if (!srcUrl || !srcUrl.startsWith('https://res.cloudinary.com/')) {
      setBanner({
        type: 'error',
        text: 'Select a Cloudinary-hosted photograph to run automatic enhancement.',
      });
      return;
    }

    const beforeJson = serializeCanvas();
    setPhotoBusy('enhance');
    setAiBusy(true);
    setAiStageLabel('Improving clarity, lighting, sharpness, and color balance...');
    setBanner({ type: '', text: '' });

    try {
      const res = await fetch('/api/assets/enhance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageUrl: srcUrl, preset: 'portrait' }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Image enhancement failed.');
      }

      setAssets((prev) => [data.asset, ...prev]);
      const afterJson = replaceImageSrcInCanvasJson(beforeJson, target.rixaId, data.asset, {
        fitContain: true,
      });

      if (showPreviewModal) {
        setPendingAiPreview({
          beforeJson,
          afterJson,
          summary: 'Enhanced photo lighting, exposure balance, edge sharpness, and detail resolution while preserving identity.',
          metaText: 'Sharp Adaptive Photo Enhancement',
          warning: null,
          clearPrompt,
        });
      } else {
        await loadJsonIntoCanvas(afterJson, false);
        pushHistorySnapshot();
        setBanner({ type: 'success', text: 'Photograph enhanced cleanly.' });
      }
    } catch (err) {
      setBanner({ type: 'error', text: err?.message || 'Photo enhancement failed.' });
    } finally {
      setPhotoBusy('');
      setAiBusy(false);
      setAiStageLabel('');
    }
  }

  async function applyPendingAiPreview() {
    if (!pendingAiPreview) return;
    const { afterJson, summary, metaText, warning, clearPrompt } = pendingAiPreview;
    setPendingAiPreview(null);
    await loadJsonIntoCanvas(afterJson, false);
    pushHistorySnapshot();
    if (clearPrompt) setAiPrompt('');
    setBanner({
      type: 'success',
      text: warning ? `${summary} (${metaText} — Notice: ${warning})` : `${summary} (${metaText})`,
    });
  }

  async function handleAiEditSubmit(e) {
    e.preventDefault();
    const promptText = aiPrompt.trim();
    if (!promptText || aiBusy) return;

    // Route natural-language background removal & lighting improvement directly to real pixel pipelines
    if (/remove.*background|cut\s*out.*person|transparent.*background/i.test(promptText)) {
      await runImageBackgroundRemoval({ showPreviewModal: true, clearPrompt: true });
      return;
    }
    if (/improve.*lighting|enhance.*photo|sharpen.*photo|clarify.*photo|brighten.*photo/i.test(promptText)) {
      await runPhotoEnhancement({ showPreviewModal: true, clearPrompt: true });
      return;
    }

    setAiBusy(true);
    setAiStageLabel('');
    setBanner({ type: '', text: '' });

    try {
      const currentJson = serializeCanvas();
      const res = await fetch('/api/ai/edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          posterId: initialPoster.id,
          instruction: promptText,
          canvasJson: currentJson,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({
          type: 'error',
          text: data.error || 'AI edit failed. Your existing poster has been preserved.',
        });
        return;
      }

      setPendingAiPreview({
        beforeJson: currentJson,
        afterJson: data.canvasJson,
        summary: data.summary,
        metaText: `Handled by ${data.provider}${data.fallbackUsed ? ' via fallback' : ''}`,
        warning: data.backgroundWarning || null,
        clearPrompt: true,
      });
    } catch {
      setBanner({
        type: 'error',
        text: 'Network interruption during AI edit. Your poster was preserved.',
      });
    } finally {
      setAiBusy(false);
      setAiStageLabel('');
    }
  }

  function handleExport(format) {
    const canvas = fabricRef.current;
    if (!canvas) return;
    setShowExportMenu(false);
    canvas.discardActiveObject();
    canvas.renderAll();

    const safeFileName = (title || 'rixa-poster').replace(/[^a-z0-9-_]+/gi, '_').toLowerCase();

    try {
      if (format === 'png') {
        const dataUrl = canvas.toDataURL({ format: 'png', multiplier: exportMultiplier });
        triggerDownload(dataUrl, `${safeFileName}.png`);
      } else if (format === 'jpeg') {
        const dataUrl = canvas.toDataURL({
          format: 'jpeg',
          quality: 0.95,
          multiplier: exportMultiplier,
        });
        triggerDownload(dataUrl, `${safeFileName}.jpg`);
      } else if (format === 'pdf') {
        const dataUrl = canvas.toDataURL({ format: 'png', multiplier: exportMultiplier });
        const orientation = posterWidth > posterHeight ? 'l' : 'p';
        const pdf = new jsPDF({
          orientation,
          unit: 'px',
          format: [posterWidth, posterHeight],
          compress: true,
        });
        pdf.addImage(dataUrl, 'PNG', 0, 0, posterWidth, posterHeight);
        pdf.save(`${safeFileName}.pdf`);
      }
      setBanner({ type: 'success', text: `Exported ${format.toUpperCase()} successfully.` });
    } catch {
      setBanner({
        type: 'error',
        text: 'Export failed. Check that external images allow CORS.',
      });
    }
  }

  function triggerDownload(dataUrl, filename) {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  async function handleRestoreVersion(versionId) {
    const res = await fetch(`/api/posters/${initialPoster.id}/versions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'restore', versionId }),
    });
    const data = await res.json();
    if (res.ok) {
      await loadJsonIntoCanvas(data.poster.canvasJson, false);
      pushHistorySnapshot();
      setShowVersionsModal(false);
      setBanner({ type: 'success', text: 'Restored selected poster version.' });
    }
  }

  async function handleSaveAsTemplate(e) {
    e.preventDefault();
    const canvasJson = serializeCanvas();
    let previewUrl = null;
    try {
      previewUrl = fabricRef.current.toDataURL({ format: 'jpeg', quality: 0.72, multiplier: 0.4 });
    } catch {
      previewUrl = null;
    }

    const res = await fetch('/api/templates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: tplName,
        category: tplCategory,
        audienceCategoryId: initialPoster.audienceCategoryId,
        purposeId: initialPoster.purposeId,
        dimensions: initialPoster.dimensions,
        designStyle: initialPoster.designPreferences?.style || 'Modern',
        canvasJson,
        previewUrl,
      }),
    });
    if (res.ok) {
      setShowTemplateModal(false);
      setBanner({ type: 'success', text: `Saved "${tplName}" to reusable templates.` });
    }
  }

  async function handleDuplicatePoster() {
    const res = await fetch(`/api/posters/${initialPoster.id}/duplicate`, { method: 'POST' });
    const data = await res.json();
    if (res.ok) {
      router.push(`/editor/${data.poster.id}`);
    }
  }

  return (
    <div className={styles.studio}>
      {/* TOP TOOLBAR */}
      <header className={styles.toolbar}>
        <div className={styles.toolbarGroup}>
          <Link href="/posters" className="rixa-btn rixa-btn-secondary rixa-btn-sm" title="Back to My Posters">
            <ArrowLeft size={15} />
          </Link>
          <input
            className={styles.titleInput}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setSaveLabel('Unsaved changes');
            }}
            aria-label="Poster title"
          />
          <span className={styles.saveIndicator}>{saveLabel}</span>
        </div>

        <div className={styles.toolbarGroup}>
          <button
            type="button"
            className="rixa-btn rixa-btn-secondary rixa-btn-sm"
            disabled={!canUndo}
            onClick={handleUndo}
            title="Undo (Ctrl+Z)"
          >
            <Undo2 size={15} />
          </button>
          <button
            type="button"
            className="rixa-btn rixa-btn-secondary rixa-btn-sm"
            disabled={!canRedo}
            onClick={handleRedo}
            title="Redo (Ctrl+Y)"
          >
            <Redo2 size={15} />
          </button>

          <button
            type="button"
            className="rixa-btn rixa-btn-secondary rixa-btn-sm"
            onClick={() => setZoom((z) => Math.max(0.25, Number((z - 0.1).toFixed(2))))}
            title="Zoom out"
          >
            <ZoomOut size={15} />
          </button>
          <span style={{ fontSize: 12, fontWeight: 700, minWidth: 42, textAlign: 'center' }}>
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            className="rixa-btn rixa-btn-secondary rixa-btn-sm"
            onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))}
            title="Zoom in"
          >
            <ZoomIn size={15} />
          </button>

          <button
            type="button"
            className="rixa-btn rixa-btn-secondary rixa-btn-sm"
            onClick={() => setZoom(computeFitZoom())}
            title="Fit poster to screen"
          >
            <Maximize2 size={15} />
          </button>

          <button
            type="button"
            className={`rixa-btn rixa-btn-sm ${showGrid ? 'rixa-btn-primary' : 'rixa-btn-secondary'}`}
            onClick={() => setShowGrid((v) => !v)}
            title="Toggle Grid & Guides"
          >
            <Grid size={15} />
          </button>
        </div>

        <div className={styles.toolbarGroup}>
          <button
            type="button"
            className="rixa-btn rixa-btn-secondary rixa-btn-sm"
            onClick={() => setShowVersionsModal(true)}
            title="Version History"
          >
            <History size={15} />
            Versions
          </button>
          <button
            type="button"
            className="rixa-btn rixa-btn-secondary rixa-btn-sm"
            onClick={() => setShowTemplateModal(true)}
            title="Save as reusable template"
          >
            <BookmarkPlus size={15} />
          </button>
          <button
            type="button"
            className="rixa-btn rixa-btn-secondary rixa-btn-sm"
            onClick={handleDuplicatePoster}
            title="Duplicate Poster"
          >
            <Copy size={15} />
          </button>
          <button
            type="button"
            className="rixa-btn rixa-btn-secondary rixa-btn-sm"
            onClick={() => {
              const canvas = fabricRef.current;
              if (!canvas) return;
              canvas.discardActiveObject();
              canvas.renderAll();
              setPreviewSrc(canvas.toDataURL({ format: 'png', multiplier: 1.5 }));
              setShowPreview(true);
            }}
          >
            <Eye size={15} />
            Preview
          </button>

          <button
            type="button"
            className="rixa-btn rixa-btn-secondary rixa-btn-sm"
            disabled={saving}
            onClick={() => persistPoster({ nextStatus: 'DRAFT', createVersion: false })}
          >
            Save Draft
          </button>
          <button
            type="button"
            className="rixa-btn rixa-btn-primary rixa-btn-sm"
            disabled={saving}
            onClick={() => persistPoster({ nextStatus: 'SAVED', createVersion: true })}
          >
            <Save size={15} />
            Save
          </button>

          <div style={{ position: 'relative' }}>
            <button
              type="button"
              className="rixa-btn rixa-btn-creative rixa-btn-sm"
              onClick={() => setShowExportMenu((v) => !v)}
            >
              <Download size={15} />
              Export
            </button>
            {showExportMenu && (
              <div
                className="rixa-card"
                style={{
                  position: 'absolute',
                  right: 0,
                  top: '110%',
                  width: 180,
                  padding: 8,
                  zIndex: 50,
                  display: 'grid',
                  gap: 4,
                }}
              >
                <button
                  type="button"
                  className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                  style={{ justifyContent: 'flex-start' }}
                  onClick={() => handleExport('png')}
                >
                  Download PNG (Print)
                </button>
                <button
                  type="button"
                  className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                  style={{ justifyContent: 'flex-start' }}
                  onClick={() => handleExport('jpeg')}
                >
                  Download JPEG
                </button>
                <button
                  type="button"
                  className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                  style={{ justifyContent: 'flex-start' }}
                  onClick={() => handleExport('pdf')}
                >
                  Download PDF
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {banner.text && (
        <div
          style={{
            padding: '8px 18px',
            fontSize: 13,
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: banner.type === 'error' ? 'var(--danger-soft)' : 'var(--rixa-green-soft)',
            color: banner.type === 'error' ? 'var(--danger)' : '#4A680D',
            borderBottom: '1px solid var(--border-color)',
          }}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner({ type: '', text: '' })}
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'inherit' }}
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* MAIN STUDIO WORKSPACE */}
      <div className={styles.workspace}>
        {/* LEFT ICON RAIL */}
        <nav className={styles.iconRail} aria-label="Editor Tools">
          {[
            { id: 'templates', label: 'Templates', icon: LayoutTemplate },
            { id: 'text', label: 'Text', icon: Type },
            { id: 'uploads', label: 'Uploads', icon: Upload },
            { id: 'images', label: 'Images', icon: ImageIcon },
            { id: 'shapes', label: 'Shapes', icon: Shapes },
            { id: 'backgrounds', label: 'Backdrop', icon: Palette },
            { id: 'layers', label: 'Layers', icon: Layers },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                className={`${styles.railBtn} ${leftTab === tab.id ? styles.railBtnActive : ''}`}
                onClick={() => setLeftTab(tab.id)}
              >
                <Icon size={18} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* LEFT TOOL DRAWER */}
        <aside className={styles.leftDrawer}>
          <h2 className={styles.drawerTitle}>{leftTab}</h2>

          {leftTab === 'text' && (
            <div style={{ display: 'grid', gap: 10 }}>
              <button
                type="button"
                className="rixa-btn rixa-btn-primary"
                onClick={() => addTextElement('heading')}
              >
                + Add Heading
              </button>
              <button
                type="button"
                className="rixa-btn rixa-btn-secondary"
                onClick={() => addTextElement('subheading')}
              >
                + Add Subheading
              </button>
              <button
                type="button"
                className="rixa-btn rixa-btn-secondary"
                onClick={() => addTextElement('body')}
              >
                + Add Body Text
              </button>
              <button
                type="button"
                className="rixa-btn rixa-btn-secondary"
                onClick={() => addTextElement('badge')}
              >
                + Add Badge Label
              </button>
            </div>
          )}

          {leftTab === 'shapes' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                type="button"
                className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                onClick={() => addShapeElement('rect')}
              >
                <Square size={14} /> Rectangle
              </button>
              <button
                type="button"
                className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                onClick={() => addShapeElement('card')}
              >
                Card Box
              </button>
              <button
                type="button"
                className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                onClick={() => addShapeElement('circle')}
              >
                Circle
              </button>
              <button
                type="button"
                className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                onClick={() => addShapeElement('triangle')}
              >
                Triangle
              </button>
              <button
                type="button"
                className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                style={{ gridColumn: '1 / -1' }}
                onClick={() => addShapeElement('line')}
              >
                Divider Line
              </button>
            </div>
          )}

          {leftTab === 'uploads' && (
            <div style={{ display: 'grid', gap: 12 }}>
              <label className="rixa-btn rixa-btn-primary" style={{ cursor: 'pointer' }}>
                <Upload size={16} />
                Upload New Media
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.svg"
                  style={{ display: 'none' }}
                  onChange={handleDirectUpload}
                />
              </label>
              <p style={{ margin: 0, fontSize: 12, color: 'var(--text-secondary)' }}>
                Uploaded images are stored on Cloudinary and added directly to your canvas.
              </p>
            </div>
          )}

          {leftTab === 'images' && (
            <div style={{ display: 'grid', gap: 10 }}>
              {branding?.officialLogoUrl && (
                <button
                  type="button"
                  className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                  onClick={() => addImageFromUrl(branding.officialLogoUrl, 'official_logo')}
                >
                  Insert Official College Logo
                </button>
              )}
              {assets.length === 0 ? (
                <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  No uploaded assets yet. Switch to Uploads to add photos or logos.
                </p>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {assets.map((asset) => (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() => addImageFromUrl(asset.secureUrl, asset.assetType)}
                      style={{
                        border: '1px solid var(--border-color)',
                        borderRadius: 8,
                        padding: 4,
                        background: '#fff',
                        cursor: 'pointer',
                        height: 80,
                      }}
                      title={`Insert ${asset.fileName}`}
                    >
                      <img
                        src={asset.secureUrl}
                        alt={asset.fileName}
                        style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {leftTab === 'backgrounds' && (
            <div style={{ display: 'grid', gap: 12 }}>
              <div className="rixa-label">Canvas Background Color</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                {BG_PRESETS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => handleBackgroundColor(hex)}
                    style={{
                      height: 36,
                      borderRadius: 8,
                      background: hex,
                      border: canvasBg === hex ? '2.5px solid #159BD0' : '1px solid #D0D7E2',
                      cursor: 'pointer',
                    }}
                    title={hex}
                  />
                ))}
              </div>
              <input
                type="color"
                className="rixa-input"
                style={{ height: 42, padding: 4 }}
                value={canvasBg}
                onChange={(e) => handleBackgroundColor(e.target.value)}
              />
            </div>
          )}

          {leftTab === 'templates' && (
            <div style={{ display: 'grid', gap: 10 }}>
              {templates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  className="rixa-card"
                  style={{ padding: 10, textAlign: 'left', cursor: 'pointer' }}
                  onClick={async () => {
                    if (window.confirm(`Apply template "${tpl.name}" to canvas?`)) {
                      const srcW = Number(tpl.canvasJson?.width || tpl.dimensions?.width || posterWidth);
                      const srcH = Number(tpl.canvasJson?.height || tpl.dimensions?.height || posterHeight);
                      const scaleXRatio = posterWidth / srcW;
                      const scaleYRatio = posterHeight / srcH;
                      const scaledJson = {
                        ...tpl.canvasJson,
                        width: posterWidth,
                        height: posterHeight,
                        objects: (tpl.canvasJson?.objects || []).map((obj) => ({
                          ...obj,
                          left: Math.round((Number(obj.left) || 0) * scaleXRatio),
                          top: Math.round((Number(obj.top) || 0) * scaleYRatio),
                          scaleX: (Number(obj.scaleX) || 1) * scaleXRatio,
                          scaleY: (Number(obj.scaleY) || 1) * scaleYRatio,
                        })),
                      };
                      await loadJsonIntoCanvas(scaledJson, false);
                      pushHistorySnapshot();
                    }
                  }}
                >
                  <strong style={{ fontSize: 13, display: 'block' }}>{tpl.name}</strong>
                  <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                    {tpl.category} • {tpl.designStyle}
                  </span>
                </button>
              ))}
            </div>
          )}

          {leftTab === 'layers' && (
            <div style={{ display: 'grid', gap: 6 }}>
              {layers.length === 0 ? (
                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>No elements on canvas.</span>
              ) : (
                layers.map((layer) => (
                  <div
                    key={layer.rixaId}
                    className={`${styles.layerItem} ${
                      layer.isSelected ? styles.layerItemActive : ''
                    }`}
                    onClick={() => {
                      fabricRef.current?.setActiveObject(layer.obj);
                      fabricRef.current?.requestRenderAll();
                      syncLayersAndSelection();
                    }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {layer.label}
                    </span>
                    <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                      {layer.locked ? 'Locked' : layer.type}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </aside>

        {/* CENTER STAGE + AI PROMPT EDIT BAR */}
        <section className={styles.centerStage}>
          <div ref={viewportRef} className={styles.canvasViewport}>
            <div
              className={styles.canvasFrame}
              style={{
                width: posterWidth * zoom,
                height: posterHeight * zoom,
              }}
            >
              <div
                style={{
                  transform: `scale(${zoom})`,
                  transformOrigin: 'top left',
                  width: posterWidth,
                  height: posterHeight,
                }}
              >
                <canvas ref={canvasDomRef} />
              </div>
              {showGrid && <div className={styles.gridOverlay} />}
              {snapGuide.x && (
                <div
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: 0,
                    bottom: 0,
                    width: 1,
                    background: '#F36C21',
                    pointerEvents: 'none',
                  }}
                />
              )}
              {snapGuide.y && (
                <div
                  style={{
                    position: 'absolute',
                    top: '50%',
                    left: 0,
                    right: 0,
                    height: 1,
                    background: '#F36C21',
                    pointerEvents: 'none',
                  }}
                />
              )}
            </div>
          </div>

          <form onSubmit={handleAiEditSubmit} className={styles.aiPromptBar}>
            {(aiBusy || regenBusy) && (
              <AiProgressBar
                active={aiBusy || regenBusy}
                mode={regenBusy ? 'variation' : 'edit'}
                customLabel={aiStageLabel}
                compact
              />
            )}
            <div className={styles.chipRow}>
              {AI_QUICK_PROMPTS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  className={styles.chipBtn}
                  onClick={() => setAiPrompt(chip)}
                >
                  {chip}
                </button>
              ))}
            </div>
            <div className={styles.aiPromptRow}>
              <Sparkles size={18} color="#F36C21" style={{ flexShrink: 0 }} />
              <input
                className="rixa-input"
                placeholder='Ask AI to refine this poster (e.g. "Move the student photo to the right side" or "Make the headline larger")'
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
              />
              <button
                type="submit"
                disabled={aiBusy || regenBusy || !aiPrompt.trim()}
                className="rixa-btn rixa-btn-creative"
              >
                {aiBusy ? 'Applying AI Edit...' : 'Apply AI Edit'}
              </button>
              <button
                type="button"
                disabled={aiBusy || regenBusy}
                className="rixa-btn rixa-btn-secondary"
                onClick={handleRegenerateVariation}
                title="Generate a fresh creative layout variation using your poster details"
              >
                <RefreshCw size={15} />
                {regenBusy ? 'Varying...' : 'New Variation'}
              </button>
            </div>
          </form>
        </section>

        {/* RIGHT INSPECTOR PANEL */}
        <aside className={styles.rightInspector}>
          <h2 className={styles.drawerTitle}>Properties</h2>

          {!selectedProps ? (
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'grid', gap: 10 }}>
              <p style={{ margin: 0 }}>
                Select any text, image, or shape on the canvas to adjust position, size,
                typography, opacity, shadow, or layer order.
              </p>
              <div className="rixa-card" style={{ padding: 12, fontSize: 12 }}>
                <div><strong>Canvas:</strong> {posterWidth} × {posterHeight} px</div>
                <div><strong>School:</strong> {initialPoster.school?.name}</div>
                <div><strong>Dept:</strong> {initialPoster.department?.name}</div>
                {initialPoster.aiProvider && (
                  <div><strong>AI Engine:</strong> {initialPoster.aiProvider}</div>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className={styles.inspectorSection}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  <button
                    type="button"
                    className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                    onClick={duplicateSelected}
                    title="Duplicate"
                  >
                    <Copy size={14} />
                  </button>
                  <button
                    type="button"
                    className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                    onClick={() => updateActiveProperty('locked', !selectedProps.locked)}
                    title={selectedProps.locked ? 'Unlock' : 'Lock'}
                  >
                    {selectedProps.locked ? <Lock size={14} /> : <Unlock size={14} />}
                  </button>
                  <button
                    type="button"
                    className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                    onClick={() => handleLayerOrder('forward')}
                    title="Bring Forward"
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                    onClick={() => handleLayerOrder('backward')}
                    title="Send Backward"
                  >
                    <ArrowDown size={14} />
                  </button>
                  {(selectedProps.isMulti || selectedProps.isGroup) && (
                    <button
                      type="button"
                      className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                      onClick={handleGroupOrUngroup}
                    >
                      {selectedProps.isGroup ? 'Ungroup' : 'Group'}
                    </button>
                  )}
                  <button
                    type="button"
                    className="rixa-btn rixa-btn-danger rixa-btn-sm"
                    onClick={deleteSelected}
                    title="Delete"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              <div className={styles.inspectorSection}>
                <div className={styles.fieldRow2}>
                  <div>
                    <label className="rixa-label">X</label>
                    <input
                      type="number"
                      className="rixa-input"
                      value={selectedProps.left}
                      onChange={(e) => updateActiveProperty('left', Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <label className="rixa-label">Y</label>
                    <input
                      type="number"
                      className="rixa-input"
                      value={selectedProps.top}
                      onChange={(e) => updateActiveProperty('top', Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <label className="rixa-label">Width</label>
                    <input
                      type="number"
                      className="rixa-input"
                      value={selectedProps.width}
                      onChange={(e) => updateActiveProperty('width', Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <label className="rixa-label">Height</label>
                    <input
                      type="number"
                      className="rixa-input"
                      value={selectedProps.height}
                      onChange={(e) => updateActiveProperty('height', Number(e.target.value))}
                    />
                  </div>
                </div>

                <div className={styles.fieldRow2}>
                  <div>
                    <label className="rixa-label">Rotation ({selectedProps.angle}°)</label>
                    <input
                      type="range"
                      min="-180"
                      max="180"
                      value={selectedProps.angle}
                      onChange={(e) => updateActiveProperty('angle', Number(e.target.value))}
                      style={{ width: '100%' }}
                    />
                  </div>
                  <div>
                    <label className="rixa-label">
                      Opacity ({Math.round(selectedProps.opacity * 100)}%)
                    </label>
                    <input
                      type="range"
                      min="0.05"
                      max="1"
                      step="0.05"
                      value={selectedProps.opacity}
                      onChange={(e) => updateActiveProperty('opacity', Number(e.target.value))}
                      style={{ width: '100%' }}
                    />
                  </div>
                </div>
              </div>

              {!selectedProps.isImage && (
                <div className={styles.inspectorSection}>
                  <div className={styles.fieldRow2}>
                    <div>
                      <label className="rixa-label">Fill Color</label>
                      <input
                        type="color"
                        className="rixa-input"
                        style={{ height: 38, padding: 3 }}
                        value={selectedProps.fill.startsWith('#') ? selectedProps.fill : '#159BD0'}
                        onChange={(e) => updateActiveProperty('fill', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="rixa-label">Border Width</label>
                      <input
                        type="number"
                        min={0}
                        max={24}
                        className="rixa-input"
                        value={selectedProps.strokeWidth}
                        onChange={(e) => updateActiveProperty('strokeWidth', Number(e.target.value))}
                      />
                    </div>
                  </div>
                  {selectedProps.strokeWidth > 0 && (
                    <div>
                      <label className="rixa-label">Border Color</label>
                      <input
                        type="color"
                        className="rixa-input"
                        style={{ height: 36, padding: 3 }}
                        value={
                          selectedProps.stroke.startsWith('#') ? selectedProps.stroke : '#20242A'
                        }
                        onChange={(e) => updateActiveProperty('stroke', e.target.value)}
                      />
                    </div>
                  )}
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                    <input
                      type="checkbox"
                      checked={selectedProps.hasShadow}
                      onChange={(e) => updateActiveProperty('shadow', e.target.checked)}
                    />
                    Soft Drop Shadow
                  </label>
                </div>
              )}

              {selectedProps.isText && (
                <div className={styles.inspectorSection}>
                  <div>
                    <label className="rixa-label">Font Family</label>
                    <select
                      className="rixa-select"
                      value={selectedProps.fontFamily}
                      onChange={(e) => updateActiveProperty('fontFamily', e.target.value)}
                    >
                      {POSTER_FONTS.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className={styles.fieldRow2}>
                    <div>
                      <label className="rixa-label">Font Size</label>
                      <input
                        type="number"
                        min={8}
                        max={200}
                        className="rixa-input"
                        value={selectedProps.fontSize}
                        onChange={(e) => updateActiveProperty('fontSize', Number(e.target.value))}
                      />
                    </div>
                    <div>
                      <label className="rixa-label">Weight</label>
                      <select
                        className="rixa-select"
                        value={selectedProps.fontWeight}
                        onChange={(e) => updateActiveProperty('fontWeight', e.target.value)}
                      >
                        <option value="400">Regular</option>
                        <option value="500">Medium</option>
                        <option value="600">SemiBold</option>
                        <option value="700">Bold</option>
                        <option value="800">ExtraBold</option>
                      </select>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className={`rixa-btn rixa-btn-sm ${
                        selectedProps.textAlign === 'left' ? 'rixa-btn-primary' : 'rixa-btn-secondary'
                      }`}
                      onClick={() => updateActiveProperty('textAlign', 'left')}
                    >
                      <AlignLeft size={14} />
                    </button>
                    <button
                      type="button"
                      className={`rixa-btn rixa-btn-sm ${
                        selectedProps.textAlign === 'center' ? 'rixa-btn-primary' : 'rixa-btn-secondary'
                      }`}
                      onClick={() => updateActiveProperty('textAlign', 'center')}
                    >
                      <AlignCenter size={14} />
                    </button>
                    <button
                      type="button"
                      className={`rixa-btn rixa-btn-sm ${
                        selectedProps.textAlign === 'right' ? 'rixa-btn-primary' : 'rixa-btn-secondary'
                      }`}
                      onClick={() => updateActiveProperty('textAlign', 'right')}
                    >
                      <AlignRight size={14} />
                    </button>
                  </div>
                </div>
              )}

              {selectedProps.isImage && (
                <div className={styles.inspectorSection}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700 }}>
                    <Wand2 size={14} color="#F36C21" /> Smart Photo Studio
                  </div>
                  <div style={{ display: 'grid', gap: 8 }}>
                    <button
                      type="button"
                      className="rixa-btn rixa-btn-creative rixa-btn-sm"
                      disabled={aiBusy || Boolean(photoBusy)}
                      onClick={() => runImageBackgroundRemoval({ showPreviewModal: true })}
                    >
                      <Scissors size={14} />
                      {photoBusy === 'bg' ? 'Removing Background...' : 'Remove Background (Cutout)'}
                    </button>
                    <button
                      type="button"
                      className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                      disabled={aiBusy || Boolean(photoBusy)}
                      onClick={() => runPhotoEnhancement({ showPreviewModal: true })}
                    >
                      <Sparkles size={14} />
                      {photoBusy === 'enhance' ? 'Enhancing...' : 'Enhance Lighting & Clarity'}
                    </button>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, marginTop: 6 }}>
                    <Crop size={14} color="#159BD0" /> Image Crop Offset
                  </div>
                  <div className={styles.fieldRow2}>
                    <div>
                      <label className="rixa-label">Crop X</label>
                      <input
                        type="number"
                        min={0}
                        step={10}
                        className="rixa-input"
                        value={selectedProps.cropX}
                        onChange={(e) => updateActiveProperty('cropX', Number(e.target.value))}
                      />
                    </div>
                    <div>
                      <label className="rixa-label">Crop Y</label>
                      <input
                        type="number"
                        min={0}
                        step={10}
                        className="rixa-input"
                        value={selectedProps.cropY}
                        onChange={(e) => updateActiveProperty('cropY', Number(e.target.value))}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                    onClick={() => {
                      updateActiveProperty('cropX', 0);
                      updateActiveProperty('cropY', 0);
                    }}
                  >
                    Reset Crop
                  </button>
                </div>
              )}
            </>
          )}
        </aside>
      </div>

      {/* PREVIEW PROPOSED AI CHANGE MODAL */}
      {pendingAiPreview && (
        <div className={styles.modalOverlay} onClick={() => setPendingAiPreview(null)}>
          <div
            className={styles.modalCard}
            style={{ maxWidth: 820, display: 'grid', gap: 16 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong style={{ fontSize: 17 }}>Preview AI Changes Before Applying</strong>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                  {pendingAiPreview.summary} • {pendingAiPreview.metaText}
                </div>
              </div>
              <button
                type="button"
                className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                onClick={() => setPendingAiPreview(null)}
              >
                <X size={15} />
              </button>
            </div>

            {pendingAiPreview.warning && (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: '#FEF3C7',
                  color: '#92400E',
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                Note: {pendingAiPreview.warning}
              </div>
            )}

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 16,
              }}
            >
              <div className="rixa-card" style={{ padding: 12, display: 'grid', gap: 8 }}>
                <strong style={{ fontSize: 12, color: 'var(--text-secondary)' }}>BEFORE</strong>
                <div style={{ aspectRatio: `${posterWidth} / ${posterHeight}`, maxHeight: 360, overflow: 'hidden', borderRadius: 8 }}>
                  <PosterThumbnail
                    canvasJson={pendingAiPreview.beforeJson}
                    dimensions={{ width: posterWidth, height: posterHeight }}
                    alt="Before AI edit"
                  />
                </div>
              </div>
              <div
                className="rixa-card"
                style={{
                  padding: 12,
                  display: 'grid',
                  gap: 8,
                  borderColor: 'var(--rixa-blue)',
                  boxShadow: '0 0 0 2px rgba(21, 155, 208, 0.15)',
                }}
              >
                <strong style={{ fontSize: 12, color: 'var(--rixa-blue)' }}>PROPOSED AFTER</strong>
                <div style={{ aspectRatio: `${posterWidth} / ${posterHeight}`, maxHeight: 360, overflow: 'hidden', borderRadius: 8 }}>
                  <PosterThumbnail
                    canvasJson={pendingAiPreview.afterJson}
                    dimensions={{ width: posterWidth, height: posterHeight }}
                    alt="Proposed AI edit"
                  />
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                className="rixa-btn rixa-btn-secondary"
                onClick={() => setPendingAiPreview(null)}
              >
                Discard Changes
              </button>
              <button
                type="button"
                className="rixa-btn rixa-btn-creative"
                onClick={applyPendingAiPreview}
              >
                <CheckCircle2 size={16} />
                Apply Changes Permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PREVIEW MODAL */}
      {showPreview && (
        <div className={styles.modalOverlay} onClick={() => setShowPreview(false)}>
          <div
            className={styles.modalCard}
            style={{ maxWidth: 680, textAlign: 'center' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <strong>Poster Preview — {title}</strong>
              <button
                type="button"
                className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                onClick={() => setShowPreview(false)}
              >
                <X size={15} />
              </button>
            </div>
            <img
              src={previewSrc}
              alt="Poster Preview"
              style={{ maxWidth: '100%', maxHeight: '70vh', borderRadius: 10, border: '1px solid var(--border-color)' }}
            />
          </div>
        </div>
      )}

      {/* VERSION HISTORY MODAL */}
      {showVersionsModal && (
        <div className={styles.modalOverlay} onClick={() => setShowVersionsModal(false)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <strong style={{ fontSize: 17 }}>Poster Version History</strong>
              <button
                type="button"
                className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                onClick={() => setShowVersionsModal(false)}
              >
                <X size={15} />
              </button>
            </div>

            <div style={{ display: 'grid', gap: 10 }}>
              {versions.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)' }}>No saved versions yet.</p>
              ) : (
                versions.map((v) => (
                  <div
                    key={v.id}
                    className="rixa-card"
                    style={{ padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}
                  >
                    <div>
                      <strong style={{ fontSize: 14 }}>
                        v{v.versionNumber} — {v.label || 'Saved Version'}
                      </strong>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                        {v.changeSummary || 'Snapshot'} • {new Date(v.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="rixa-btn rixa-btn-primary rixa-btn-sm"
                      onClick={() => handleRestoreVersion(v.id)}
                    >
                      Restore
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* SAVE AS TEMPLATE MODAL */}
      {showTemplateModal && (
        <div className={styles.modalOverlay} onClick={() => setShowTemplateModal(false)}>
          <form
            className={styles.modalCard}
            style={{ maxWidth: 440, display: 'grid', gap: 14 }}
            onSubmit={handleSaveAsTemplate}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 16 }}>Save Design as Reusable Template</strong>
              <button
                type="button"
                className="rixa-btn rixa-btn-secondary rixa-btn-sm"
                onClick={() => setShowTemplateModal(false)}
              >
                <X size={15} />
              </button>
            </div>
            <div>
              <label className="rixa-label">Template Name</label>
              <input
                required
                className="rixa-input"
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
              />
            </div>
            <div>
              <label className="rixa-label">Category</label>
              <input
                required
                className="rixa-input"
                value={tplCategory}
                onChange={(e) => setTplCategory(e.target.value)}
              />
            </div>
            <button type="submit" className="rixa-btn rixa-btn-success">
              <CheckCircle2 size={16} />
              Save Template
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
