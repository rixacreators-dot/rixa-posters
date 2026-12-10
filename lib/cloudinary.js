import crypto from 'node:crypto';
import dns from 'node:dns';
import { v2 as cloudinary } from 'cloudinary';
import sharp from 'sharp';
import { isNonEmptyEnv } from './env.js';

try {
  dns.setDefaultResultOrder('ipv4first');
} catch {
  // Ignore in non-Node runtimes
}

export const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/svg+xml',
]);

export const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_SVG_SIZE_BYTES = 1 * 1024 * 1024; // 1 MB

export function isCloudinaryConfigured() {
  return (
    isNonEmptyEnv('CLOUDINARY_CLOUD_NAME') &&
    isNonEmptyEnv('CLOUDINARY_API_KEY') &&
    isNonEmptyEnv('CLOUDINARY_API_SECRET')
  );
}

function getConfiguredCloudinary() {
  if (!isCloudinaryConfigured()) {
    throw new Error(
      'Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.'
    );
  }
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
    timeout: 60000,
  });
  return cloudinary;
}

/**
 * Basic server-side SVG sanitizer removing active scripts and dangerous URI handlers.
 */
export function sanitizeSvgContent(rawSvg) {
  let cleaned = rawSvg
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi, '')
    .replace(/\son[a-z]+\s*=\s*[^\s>]+/gi, '')
    .replace(/javascript\s*:/gi, 'blocked:')
    .replace(/data\s*:\s*text\/html/gi, 'blocked:');

  if (!/<svg[\s>]/i.test(cleaned)) {
    throw new Error('Invalid SVG file: missing root <svg> element.');
  }
  return cleaned;
}

export async function validateAndProcessUpload({ buffer, mimeType, fileName }) {
  const normalizedMime = mimeType === 'image/jpg' ? 'image/jpeg' : mimeType;
  if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
    throw new Error(
      `Unsupported file format "${mimeType}". Allowed formats: JPG, JPEG, PNG, WEBP, SVG.`
    );
  }

  if (normalizedMime === 'image/svg+xml') {
    if (buffer.length > MAX_SVG_SIZE_BYTES) {
      throw new Error('SVG files must be 1 MB or smaller.');
    }
    const sanitized = sanitizeSvgContent(buffer.toString('utf8'));
    return {
      processedBuffer: Buffer.from(sanitized, 'utf8'),
      mimeType: 'image/svg+xml',
      width: null,
      height: null,
      resourceType: 'image',
      format: 'svg',
    };
  }

  if (buffer.length > MAX_IMAGE_SIZE_BYTES) {
    throw new Error('Image files must be 10 MB or smaller.');
  }

  // Validate real image structure and strip EXIF/metadata safely with Sharp
  let metadata;
  try {
    metadata = await sharp(buffer).metadata();
  } catch {
    throw new Error(`File "${fileName}" is not a valid image.`);
  }

  const pipeline = sharp(buffer).rotate();
  if (metadata.width && metadata.width > 1800) {
    pipeline.resize({ width: 1800, withoutEnlargement: true });
  }

  let outBuffer;
  let outMime = normalizedMime;
  if (normalizedMime === 'image/png') {
    outBuffer = await pipeline.png({ compressionLevel: 8 }).toBuffer();
  } else if (normalizedMime === 'image/webp') {
    outBuffer = await pipeline.webp({ quality: 90 }).toBuffer();
  } else {
    outBuffer = await pipeline.jpeg({ quality: 90, mozjpeg: true }).toBuffer();
    outMime = 'image/jpeg';
  }

  const finalMeta = await sharp(outBuffer).metadata();
  return {
    processedBuffer: outBuffer,
    mimeType: outMime,
    width: finalMeta.width || metadata.width || null,
    height: finalMeta.height || metadata.height || null,
    resourceType: 'image',
    format: finalMeta.format || undefined,
  };
}

export async function uploadBufferToCloudinary({
  buffer,
  folder = 'rixa-poster-studio/assets',
  publicId,
  format,
  mimeType = 'image/png',
}) {
  if (!isCloudinaryConfigured()) {
    throw new Error(
      'Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.'
    );
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET.trim();

  let lastError = null;

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const timestamp = Math.floor(Date.now() / 1000);
      const signParams = { folder, timestamp };
      if (publicId) signParams.public_id = publicId;

      const sortedKeys = Object.keys(signParams).sort();
      const toSign = sortedKeys.map((k) => `${k}=${signParams[k]}`).join('&') + apiSecret;
      const signature = crypto.createHash('sha1').update(toSign).digest('hex');

      const ext = format || (mimeType === 'image/jpeg' ? 'jpg' : mimeType === 'image/webp' ? 'webp' : mimeType === 'image/svg+xml' ? 'svg' : 'png');
      const form = new FormData();
      form.append('file', new Blob([buffer], { type: mimeType }), `upload.${ext}`);
      form.append('api_key', apiKey);
      form.append('timestamp', String(timestamp));
      form.append('folder', folder);
      if (publicId) form.append('public_id', publicId);
      form.append('signature', signature);

      const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(25000),
      });

      const data = await res.json();
      if (!res.ok) {
        const msg = data?.error?.message || `Cloudinary upload failed (${res.status}).`;
        // Retry once if Cloudinary returned a transient timeout
        if (attempt === 1 && (res.status >= 500 || res.status === 408 || /timeout/i.test(msg))) {
          lastError = new Error(msg);
          continue;
        }
        throw new Error(msg);
      }

      return data;
    } catch (err) {
      lastError = err;
      const isTimeoutOrNetwork =
        err?.name === 'TimeoutError' ||
        err?.name === 'AbortError' ||
        /fetch failed|timeout|ECONNRESET|ETIMEDOUT/i.test(err?.message || '') ||
        /UND_ERR_CONNECT_TIMEOUT/i.test(err?.cause?.code || '');
      if (attempt === 1 && isTimeoutOrNetwork) {
        continue;
      }
      throw new Error(
        isTimeoutOrNetwork
          ? 'Cloudinary upload timed out connecting to api.cloudinary.com. Please retry.'
          : err?.message || 'Cloudinary upload failed.'
      );
    }
  }

  throw lastError || new Error('Cloudinary upload failed.');
}

export async function deleteFromCloudinary(publicId) {
  if (!publicId || !isCloudinaryConfigured()) return false;
  try {
    const client = getConfiguredCloudinary();
    await client.uploader.destroy(publicId, { resource_type: 'image' });
    return true;
  } catch {
    return false;
  }
}

export async function testCloudinaryConnection() {
  if (!isCloudinaryConfigured()) {
    return {
      configured: false,
      connected: false,
      message: 'Cloudinary credentials are not configured.',
    };
  }
  try {
    const client = getConfiguredCloudinary();
    const ping = await client.api.ping();
    return {
      configured: true,
      connected: ping?.status === 'ok',
      message: ping?.status === 'ok' ? 'Connected to Cloudinary API' : 'Unexpected Cloudinary response',
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      message: err?.error?.message || err?.message || 'Failed to connect to Cloudinary API',
    };
  }
}
