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

export function buildAssetUrlMap({ assets = [], branding = null, department = null }) {
  const map = new Map();

  for (const asset of assets) {
    if (asset?.id && (asset.secureUrl || asset.url)) {
      map.set(asset.id, asset.secureUrl || asset.url);
    }
  }

  if (branding?.officialLogoUrl) {
    map.set('official_college_logo', branding.officialLogoUrl);
  }
  if (branding?.secondaryLogoUrl) {
    map.set('secondary_college_logo', branding.secondaryLogoUrl);
  }
  if (department?.logoUrl) {
    map.set('department_logo', department.logoUrl);
  }

  return map;
}

export function designSpecToFabricJson({ design, dimensions, assetUrlMap }) {
  const objects = [];

  for (const el of design.elements) {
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
        width: Math.max(4, Number(el.width) || 100),
        height: Math.max(4, Number(el.height) || 100),
        fill: el.fill || '#159BD0',
        stroke: el.stroke || null,
        strokeWidth: el.strokeWidth || 0,
        rx: el.rx || 0,
        ry: el.ry || el.rx || 0,
      });
    } else if (el.type === 'circle') {
      const diameter = Math.max(8, Math.min(Number(el.width) || 80, Number(el.height) || 80));
      objects.push({
        type: 'Circle',
        ...baseProps,
        radius: diameter / 2,
        fill: el.fill || '#F36C21',
        stroke: el.stroke || null,
        strokeWidth: el.strokeWidth || 0,
      });
    } else if (el.type === 'triangle') {
      objects.push({
        type: 'Triangle',
        ...baseProps,
        width: Math.max(8, Number(el.width) || 80),
        height: Math.max(8, Number(el.height) || 80),
        fill: el.fill || '#8DBB2B',
        stroke: el.stroke || null,
        strokeWidth: el.strokeWidth || 0,
      });
    } else if (el.type === 'line') {
      const w = Math.max(4, Number(el.width) || 200);
      objects.push({
        type: 'Rect',
        ...baseProps,
        width: w,
        height: Math.max(1, Number(el.strokeWidth) || Number(el.height) || 3),
        fill: el.fill || el.stroke || '#E5E9EF',
        stroke: null,
        strokeWidth: 0,
      });
    } else if (el.type === 'textbox') {
      objects.push({
        type: 'Textbox',
        ...baseProps,
        width: Math.max(40, Number(el.width) || 320),
        text: el.text || '',
        fontFamily: el.fontFamily || design.typography?.headingFont || 'Plus Jakarta Sans',
        fontSize: Number(el.fontSize) || 24,
        fontWeight: String(el.fontWeight || '600'),
        fontStyle: el.fontStyle || 'normal',
        fill: el.fill || design.colorPalette?.textPrimary || '#20242A',
        textAlign: el.textAlign || 'left',
        lineHeight: Number(el.lineHeight) || 1.2,
        charSpacing: Number(el.charSpacing) || 0,
        splitByGrapheme: false,
      });
    } else if (el.type === 'image') {
      const resolvedUrl = el.assetKey ? assetUrlMap.get(el.assetKey) : null;
      if (resolvedUrl) {
        objects.push({
          type: 'Image',
          ...baseProps,
          src: resolvedUrl,
          crossOrigin: 'anonymous',
          rixaTargetWidth: Number(el.width) || 220,
          rixaTargetHeight: Number(el.height) || 220,
          rixaImageFit: el.imageFit || 'cover',
          rixaClipShape: el.clipShape || 'none',
          width: Number(el.width) || 220,
          height: Number(el.height) || 220,
          scaleX: 1,
          scaleY: 1,
        });
      } else {
        // Editable placeholder card instead of inventing or faking an image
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
    width: dimensions.width,
    height: dimensions.height,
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

      // Apply numeric/style updates safely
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
