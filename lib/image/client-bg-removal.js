'use client';

/**
 * Browser-based real neural segmentation (ISNet/U2Net ONNX via @imgly/background-removal)
 * with post-segmentation edge defringing and tight foreground bounding-box crop.
 * Preserves the person's exact pixels (face, hairstyle, attire) with smooth alpha edges.
 */
export async function removePersonBackgroundClient(input, { onProgress } = {}) {
  if (typeof window === 'undefined') {
    throw new Error('Client neural background removal runs in the browser only.');
  }

  if (onProgress) onProgress(10);
  const { removeBackground } = await import('@imgly/background-removal');

  const rawResultBlob = await removeBackground(input, {
    output: {
      format: 'image/png',
      quality: 0.96,
    },
    progress: (key, current, total) => {
      if (!onProgress || !total) return;
      const ratio = Math.min(1, Math.max(0, current / total));
      const base = key?.includes('compute') ? 45 : 15;
      const span = key?.includes('compute') ? 40 : 30;
      onProgress(Math.min(88, Math.round(base + ratio * span)));
    },
  });

  if (onProgress) onProgress(92);
  const cleanBlob = await defringeAndCropTransparentPng(rawResultBlob);
  if (onProgress) onProgress(100);

  const origName = input instanceof File ? input.name : 'person-cutout';
  const baseName = origName.replace(/\.[^.]+$/, '') || 'person-cutout';
  return new File([cleanBlob], `${baseName}-cutout.png`, { type: 'image/png' });
}

/**
 * Cleans faint semi-transparent white background halo along hair/shoulder edges
 * and crops excess transparent padding tightly around the foreground subject.
 */
async function defringeAndCropTransparentPng(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode segmented PNG.'));
      el.src = url;
    });

    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    let minX = w;
    let minY = h;
    let maxX = 0;
    let maxY = 0;

    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const i = (y * w + x) * 4;
        const a = data[i + 3];
        if (a < 18) {
          data[i + 3] = 0;
          continue;
        }
        // Softly darken extreme high-luminance edge fringe on semi-transparent boundary pixels
        if (a < 180) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          if (r > 225 && g > 225 && b > 225) {
            data[i + 3] = Math.round(a * 0.55);
          }
        }
        if (data[i + 3] >= 18) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);

    if (maxX <= minX || maxY <= minY) {
      return blob;
    }

    const pad = 8;
    const sx = Math.max(0, minX - pad);
    const sy = Math.max(0, minY - pad);
    const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
    const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);

    const croppedCanvas = document.createElement('canvas');
    croppedCanvas.width = sw;
    croppedCanvas.height = sh;
    const outCtx = croppedCanvas.getContext('2d');
    outCtx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);

    return await new Promise((resolve) =>
      croppedCanvas.toBlob((outBlob) => resolve(outBlob || blob), 'image/png', 0.96)
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
