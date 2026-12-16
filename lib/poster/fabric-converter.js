import { resolveBrandingWithDefaults } from './branding-defaults.js';

/**
 * Converts a validated AI posterDesignSchema object into a Fabric.js v7 JSON document
 * and maps assetKey references strictly to real uploaded Cloudinary / branding URLs.
 */

function toFabricShadow(shadow) {
  if (!shadow) return null;
  return {
    color: shadow.color || 'rgba(15, 23, 42, 0.14)',
    blur: shadow.blur ?? 16,
    offsetX: shadow.offsetX ?? 0,
    offsetY: shadow.offsetY ?? 6,
  };
}

export function sanitizeSvgPathData(d) {
  if (typeof d !== 'string') return '';
  const cleaned = d.trim();
  if (!cleaned || cleaned.length > 4000) return '';
  if (!/^[MmLlHhVvCcSsQqTtAaZz0-9.,+\-\s]+$/.test(cleaned)) {
    return '';
  }
  return cleaned;
}

export function toFabricFill(fillSpec, width = 200, height = 100) {
  if (!fillSpec) return '#159BD0';
  if (typeof fillSpec === 'string') {
    const trimmed = fillSpec.trim();
    if (/gradient\(/i.test(trimmed)) {
      const colors = trimmed.match(/rgba?\([^)]+\)|#[0-9a-fA-F]{3,8}/g);
      if (colors && colors.length >= 2) {
        const w = Math.max(10, Number(width) || 200);
        const h = Math.max(10, Number(height) || 100);
        const isVert = /180deg|to bottom|to top/i.test(trimmed);
        const isHoriz = /90deg|to right|to left/i.test(trimmed);
        const coords = isHoriz
          ? { x1: 0, y1: 0, x2: w, y2: 0 }
          : isVert
          ? { x1: 0, y1: 0, x2: 0, y2: h }
          : { x1: 0, y1: 0, x2: w, y2: h };
        return {
          type: 'linear',
          gradientUnits: 'pixels',
          coords,
          colorStops: colors.slice(0, 4).map((color, idx, arr) => ({
            offset: Number((idx / (arr.length - 1)).toFixed(2)),
            color,
          })),
        };
      }
      return colors?.[0] || '#159BD0';
    }
    return trimmed;
  }
  if (fillSpec.type === 'linear' && Array.isArray(fillSpec.colors) && fillSpec.colors.length >= 2) {
    const w = Math.max(10, Number(width) || 200);
    const h = Math.max(10, Number(height) || 100);
    let coords = { x1: 0, y1: 0, x2: w, y2: h };
    if (fillSpec.direction === 'horizontal') coords = { x1: 0, y1: 0, x2: w, y2: 0 };
    else if (fillSpec.direction === 'vertical') coords = { x1: 0, y1: 0, x2: 0, y2: h };
    else if (fillSpec.direction === 'diagonal_reverse') coords = { x1: w, y1: 0, x2: 0, y2: h };

    const colors = fillSpec.colors;
    return {
      type: 'linear',
      gradientUnits: 'pixels',
      coords,
      colorStops: colors.map((color, idx) => ({
        offset: colors.length === 1 ? 0 : Number((idx / (colors.length - 1)).toFixed(2)),
        color,
      })),
    };
  }
  return '#159BD0';
}

export function buildAssetUrlMap({
  assets = [],
  branding = null,
  department = null,
  backdropUrl = null,
}) {
  const map = new Map();
  const resolvedBranding = resolveBrandingWithDefaults(branding);

  for (const asset of assets) {
    if (asset?.id && (asset.secureUrl || asset.url)) {
      map.set(asset.id, asset.secureUrl || asset.url);
    }
  }

  if (resolvedBranding?.officialLogoUrl) {
    map.set('official_college_logo', resolvedBranding.officialLogoUrl);
  }
  if (resolvedBranding?.secondaryLogoUrl) {
    map.set('secondary_college_logo', resolvedBranding.secondaryLogoUrl);
  }
  if (department?.logoUrl) {
    map.set('department_logo', department.logoUrl);
  }
  if (backdropUrl) {
    map.set('ai_generated_backdrop', backdropUrl);
  }

  return map;
}

export function designSpecToFabricJson({ design, dimensions, assetUrlMap }) {
  const objects = [];
  const W = Number(dimensions?.width) || 794;
  const H = Number(dimensions?.height) || 1123;

  // Preserve hex string on canvas.background (required by Studio color picker) while supporting rich backdrop gradients
  if (design.backgroundFill && typeof design.backgroundFill === 'object') {
    objects.push({
      type: 'Rect',
      rixaId: 'canvas_gradient_bg',
      rixaRole: 'background',
      left: 0,
      top: 0,
      width: W,
      height: H,
      fill: toFabricFill(design.backgroundFill, W, H),
      stroke: null,
      strokeWidth: 0,
      rx: 0,
      ry: 0,
      originX: 'left',
      originY: 'top',
      selectable: true,
      evented: true,
    });
  }

  for (const el of design.elements) {
    const w = Math.max(4, Number(el.width) || 100);
    const h = Math.max(4, Number(el.height) || 100);

    const baseProps = {
      rixaId: el.id,
      rixaRole: el.role || 'element',
      left: Number(el.left) || 0,
      top: Number(el.top) || 0,
      angle: Number(el.angle) || 0,
      opacity: el.opacity ?? 1,
      originX: 'left',
      originY: 'top',
      selectable: true,
      evented: true,
    };

    if (el.shadow) {
      baseProps.shadow = toFabricShadow(el.shadow);
    }

    if (el.type === 'rect') {
      objects.push({
        type: 'Rect',
        ...baseProps,
        width: w,
        height: h,
        fill: toFabricFill(el.fill, w, h),
        stroke: el.stroke || null,
        strokeWidth: el.strokeWidth || 0,
        rx: el.rx || 0,
        ry: el.ry || el.rx || 0,
      });
    } else if (el.type === 'circle') {
      const diameter = Math.max(8, Math.min(w, h));
      objects.push({
        type: 'Circle',
        ...baseProps,
        radius: diameter / 2,
        fill: toFabricFill(el.fill || '#F36C21', diameter, diameter),
        stroke: el.stroke || null,
        strokeWidth: el.strokeWidth || 0,
      });
    } else if (el.type === 'triangle') {
      objects.push({
        type: 'Triangle',
        ...baseProps,
        width: Math.max(8, w),
        height: Math.max(8, h),
        fill: toFabricFill(el.fill || '#8DBB2B', w, h),
        stroke: el.stroke || null,
        strokeWidth: el.strokeWidth || 0,
      });
    } else if (el.type === 'line') {
      objects.push({
        type: 'Rect',
        ...baseProps,
        width: Math.max(4, w),
        height: Math.max(1, Number(el.strokeWidth) || Number(el.height) || 3),
        fill: typeof el.fill === 'string' ? el.fill : el.stroke || '#E5E9EF',
        stroke: null,
        strokeWidth: 0,
      });
    } else if (el.type === 'path') {
      const safeD = sanitizeSvgPathData(el.path);
      if (safeD) {
        objects.push({
          type: 'Path',
          ...baseProps,
          path: safeD,
          rixaPathSpace: 'local',
          fill: toFabricFill(el.fill, w, h),
          stroke: el.stroke || null,
          strokeWidth: el.strokeWidth || 0,
          strokeLineCap: 'round',
          strokeLineJoin: 'round',
          strokeUniform: true,
          scaleX: 1,
          scaleY: 1,
        });
      } else {
        objects.push({
          type: 'Rect',
          ...baseProps,
          width: w,
          height: h,
          fill: toFabricFill(el.fill, w, h),
          stroke: el.stroke || null,
          strokeWidth: el.strokeWidth || 0,
          rx: el.rx || 16,
          ry: el.ry || 16,
        });
      }
    } else if (el.type === 'textbox') {
      const resolvedTextColor =
        typeof el.fill === 'string'
          ? el.fill
          : design.colorPalette?.textPrimary || '#20242A';
      objects.push({
        type: 'Textbox',
        ...baseProps,
        width: Math.max(40, Number(el.width) || 320),
        text: el.text || '',
        fontFamily: el.fontFamily || design.typography?.headingFont || 'Plus Jakarta Sans',
        fontSize: Number(el.fontSize) || 24,
        fontWeight: String(el.fontWeight || '600'),
        fontStyle: el.fontStyle || 'normal',
        fill: resolvedTextColor,
        textAlign: el.textAlign || 'left',
        lineHeight: Number(el.lineHeight) || 1.2,
        charSpacing: Number(el.charSpacing) || 0,
        splitByGrapheme: false,
      });
    } else if (el.type === 'image') {
      const resolvedUrl = el.assetKey ? assetUrlMap.get(el.assetKey) : null;
      if (resolvedUrl) {
        const targetW = Number(el.width) || 220;
        const targetH = Number(el.height) || 220;
        const fit = el.imageFit || 'cover';
        const clip = el.clipShape || 'none';
        objects.push({
          type: 'Image',
          ...baseProps,
          src: resolvedUrl,
          crossOrigin: 'anonymous',
          rixaBox: {
            x: Number(el.left) || 0,
            y: Number(el.top) || 0,
            w: targetW,
            h: targetH,
            fit,
            clip,
          },
          rixaTargetWidth: targetW,
          rixaTargetHeight: targetH,
          rixaImageFit: fit,
          rixaClipShape: clip,
          width: targetW,
          height: targetH,
          scaleX: 1,
          scaleY: 1,
        });
      } else {
        objects.push({
          type: 'Rect',
          ...baseProps,
          rixaId: `${el.id}_frame`,
          width: Math.max(40, Number(el.width) || 220),
          height: Math.max(40, Number(el.height) || 220),
          fill: '#EEF3F8',
          stroke: '#CBD5E1',
          strokeWidth: 2,
          rx: el.clipShape === 'circle' ? 999 : 14,
          ry: el.clipShape === 'circle' ? 999 : 14,
        });
        objects.push({
          type: 'Textbox',
          rixaId: `${el.id}_label`,
          rixaRole: 'placeholder_label',
          left: (Number(el.left) || 0) + 16,
          top: (Number(el.top) || 0) + (Number(el.height) || 220) / 2 - 14,
          width: Math.max(40, (Number(el.width) || 220) - 32),
          text: `Upload ${el.role?.replace(/_/g, ' ') || 'image'}`,
          fontFamily: 'Inter',
          fontSize: 14,
          fontWeight: '600',
          fill: '#707780',
          textAlign: 'center',
        });
      }
    }
  }

  return {
    version: '7.0.0',
    width: W,
    height: H,
    background: design.colorPalette?.background || '#FFFFFF',
    meta: {
      layoutArchetype: design.layoutArchetype,
      colorPalette: design.colorPalette,
      typography: design.typography,
      headline: design.metadata?.headline || '',
    },
    objects,
  };
}

export function applyAiPatchToFabricJson(canvasJson, patch) {
  const next = JSON.parse(JSON.stringify(canvasJson || { version: '7.0.0', objects: [] }));
  if (!Array.isArray(next.objects)) next.objects = [];

  if (patch.backgroundColor) {
    next.background = patch.backgroundColor;
  }

  if (Array.isArray(patch.deletions) && patch.deletions.length > 0) {
    const deleteSet = new Set(patch.deletions);
    next.objects = next.objects.filter((obj) => !deleteSet.has(obj.rixaId));
  }

  if (Array.isArray(patch.updates)) {
    for (const upd of patch.updates) {
      const targetIndex = next.objects.findIndex((obj) => obj.rixaId === upd.id);
      if (targetIndex === -1) continue;
      const obj = next.objects[targetIndex];
      const changes = { ...upd.changes };
      const zAction = changes.zIndexAction;
      delete changes.zIndexAction;

      for (const [k, v] of Object.entries(changes)) {
        if (v !== undefined && v !== null) {
          if (obj.type === 'Circle' && (k === 'width' || k === 'height')) {
            obj.radius = Math.max(4, Number(v) / 2);
          } else if (k === 'shadow') {
            obj.shadow = toFabricShadow(v);
          } else {
            obj[k] = v;
          }
        }
      }

      if (zAction === 'bringToFront') {
        next.objects.splice(targetIndex, 1);
        next.objects.push(obj);
      } else if (zAction === 'sendToBack') {
        next.objects.splice(targetIndex, 1);
        next.objects.unshift(obj);
      } else if (zAction === 'bringForward' && targetIndex < next.objects.length - 1) {
        next.objects.splice(targetIndex, 1);
        next.objects.splice(targetIndex + 1, 0, obj);
      } else if (zAction === 'sendBackward' && targetIndex > 0) {
        next.objects.splice(targetIndex, 1);
        next.objects.splice(targetIndex - 1, 0, obj);
      }
    }
  }

  if (Array.isArray(patch.additions) && patch.additions.length > 0) {
    const addedSpec = {
      colorPalette: { textPrimary: '#20242A' },
      typography: { headingFont: 'Plus Jakarta Sans' },
      elements: patch.additions,
    };
    const converted = designSpecToFabricJson({
      design: addedSpec,
      dimensions: { width: next.width || 794, height: next.height || 1123 },
      assetUrlMap: new Map(),
    });
    next.objects.push(...converted.objects);
  }

  return next;
}
