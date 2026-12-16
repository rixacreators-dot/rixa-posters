import sharp from 'sharp';

/**
 * Adaptive identity-preserving photographic enhancement using Sharp (libvips).
 * Preserves RGBA transparency masks completely intact so background-removed cutouts
 * keep smooth, halo-free edges.
 */
export async function enhanceImageBuffer({
  buffer,
  mimeType = 'image/jpeg',
  preset = 'portrait',
  targetMinWidth = 960,
}) {
  const rotated = sharp(buffer).rotate();
  const baseBuffer = await rotated.toBuffer();
  const meta = await sharp(baseBuffer).metadata();

  const origW = meta.width || 800;
  const origH = meta.height || 800;
  const hasAlpha = Boolean(meta.hasAlpha) || meta.channels === 4;

  // Separate alpha channel before color/contrast transforms so transparent hair/cutout edges never halo
  let alphaBuffer = null;
  let rgbInput = baseBuffer;
  if (hasAlpha) {
    rgbInput = await sharp(baseBuffer).removeAlpha().toBuffer();
    const rawAlpha = await sharp(baseBuffer)
      .ensureAlpha()
      .extractChannel(3)
      .raw()
      .toBuffer({ resolveWithObject: true });
    alphaBuffer = rawAlpha;
  }

  const stats = await sharp(rgbInput).stats();
  const rMean = stats.channels?.[0]?.mean ?? 128;
  const gMean = stats.channels?.[1]?.mean ?? 128;
  const bMean = stats.channels?.[2]?.mean ?? 128;
  const luma = 0.299 * rMean + 0.587 * gMean + 0.114 * bMean;

  let gammaVal = 1.0;
  let brightness = 1.02;
  if (luma < 100) {
    gammaVal = 1.18;
    brightness = 1.09;
  } else if (luma < 126) {
    gammaVal = 1.08;
    brightness = 1.04;
  } else if (luma > 188) {
    brightness = 0.95;
  }

  const saturation = preset === 'portrait' ? 1.07 : 1.09;

  // Determine smart upscale if low resolution
  const shouldUpscale = origW < targetMinWidth && origW > 60;
  const targetWidth = shouldUpscale
    ? Math.min(1200, Math.max(targetMinWidth, Math.round(origW * 1.5)))
    : Math.min(1800, origW);
  const scaleRatio = targetWidth / origW;
  const targetHeight = Math.max(1, Math.round(origH * scaleRatio));

  let rgbPipeline = sharp(rgbInput);

  // Subtle edge-preserving noise smoothing on noisy/small sources
  const noiseReduced = origW < 760;
  if (noiseReduced) {
    rgbPipeline = rgbPipeline.median(3);
  }

  if (targetWidth !== origW) {
    rgbPipeline = rgbPipeline.resize(targetWidth, targetHeight, {
      kernel: sharp.kernel.lanczos3,
      fit: 'fill',
    });
  }

  if (gammaVal !== 1.0) {
    rgbPipeline = rgbPipeline.gamma(gammaVal);
  }

  rgbPipeline = rgbPipeline
    .modulate({
      brightness,
      saturation,
    })
    .clahe({
      width: 4,
      height: 4,
      maxSlope: preset === 'portrait' ? 2 : 3,
    })
    .sharpen({
      sigma: 0.95,
      m1: 0.7,
      m2: 1.25,
    });

  let finalBuffer;
  let outMime = mimeType === 'image/jpg' ? 'image/jpeg' : mimeType;
  let outFormat = meta.format || 'jpeg';

  if (hasAlpha && alphaBuffer) {
    let resizedAlpha = alphaBuffer.data;
    if (targetWidth !== origW) {
      const scaled = await sharp(alphaBuffer.data, {
        raw: {
          width: alphaBuffer.info.width,
          height: alphaBuffer.info.height,
          channels: 1,
        },
      })
        .resize(targetWidth, targetHeight, { kernel: sharp.kernel.lanczos3, fit: 'fill' })
        .raw()
        .toBuffer();
      resizedAlpha = scaled;
    }

    const enhancedRgbRaw = await rgbPipeline.removeAlpha().raw().toBuffer();
    finalBuffer = await sharp(enhancedRgbRaw, {
      raw: {
        width: targetWidth,
        height: targetHeight,
        channels: 3,
      },
    })
      .joinChannel(resizedAlpha, {
        raw: {
          width: targetWidth,
          height: targetHeight,
          channels: 1,
        },
      })
      .png({ compressionLevel: 8 })
      .toBuffer();

    outMime = 'image/png';
    outFormat = 'png';
  } else if (outMime === 'image/png') {
    finalBuffer = await rgbPipeline.png({ compressionLevel: 8 }).toBuffer();
    outFormat = 'png';
  } else if (outMime === 'image/webp') {
    finalBuffer = await rgbPipeline.webp({ quality: 92 }).toBuffer();
    outFormat = 'webp';
  } else {
    finalBuffer = await rgbPipeline.jpeg({ quality: 92, mozjpeg: true }).toBuffer();
    outMime = 'image/jpeg';
    outFormat = 'jpeg';
  }

  const finalMeta = await sharp(finalBuffer).metadata();

  return {
    buffer: finalBuffer,
    mimeType: outMime,
    format: outFormat,
    width: finalMeta.width || targetWidth,
    height: finalMeta.height || targetHeight,
    statsSummary: {
      originalWidth: origW,
      originalHeight: origH,
      enhancedWidth: finalMeta.width || targetWidth,
      enhancedHeight: finalMeta.height || targetHeight,
      upscaled: shouldUpscale,
      noiseReduced,
      brightnessAdjusted: brightness !== 1,
      exposureBeforeLuma: Math.round(luma),
      sharpened: true,
      alphaPreserved: hasAlpha,
    },
  };
}
