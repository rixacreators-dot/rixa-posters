import crypto from 'node:crypto';
import dns from 'node:dns';
import fs from 'node:fs/promises';
import path from 'node:path';
import { v2 as cloudinary } from 'cloudinary';
import sharp from 'sharp';
import { isNonEmptyEnv } from './env.js';

try {
  dns.setDefaultResultOrder('ipv4first');
} catch {
  // Ignore in non-Node runtimes
}

export const ALLOWED_ATTACHMENT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/svg+xml',
  'application/pdf',
]);

export const ALLOWED_DELIVERABLE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/pdf',
]);

export const MAX_IMAGE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_SVG_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_PDF_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

const LOCAL_STORAGE_ROOT = path.resolve(process.cwd(), '.rixa-private-storage');

export function getConfiguredStorageProvider() {
  return (process.env.STORAGE_PROVIDER || 'cloudinary').trim().toLowerCase();
}

export function isCloudinaryConfigured() {
  return (
    isNonEmptyEnv('CLOUDINARY_CLOUD_NAME') &&
    isNonEmptyEnv('CLOUDINARY_API_KEY') &&
    isNonEmptyEnv('CLOUDINARY_API_SECRET')
  );
}

export function isStorageConfigured() {
  const provider = getConfiguredStorageProvider();
  if (provider === 'local') return true;
  if (provider === 'cloudinary') return isCloudinaryConfigured();
  return false;
}

function getConfiguredCloudinary() {
  if (!isCloudinaryConfigured()) {
    throw new Error(
      'Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.'
    );
  }
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME.trim(),
    api_key: process.env.CLOUDINARY_API_KEY.trim(),
    api_secret: process.env.CLOUDINARY_API_SECRET.trim(),
    secure: true,
    timeout: 60000,
  });
  return cloudinary;
}

export function sanitizeSvgContent(rawSvg) {
  const cleaned = rawSvg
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

export function sanitizeFileName(name = 'file') {
  const base = path.basename(String(name || 'file')).replace(/[^\w.\-() ]+/g, '_');
  return (base || 'file').slice(0, 180);
}

export function inferMimeFromFileName(fileName = '') {
  const ext = path.extname(String(fileName)).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.svg') return 'image/svg+xml';
  if (ext === '.pdf') return 'application/pdf';
  return '';
}

export async function validateFileBuffer({
  buffer,
  mimeType,
  fileName,
  mode = 'attachment', // 'attachment' | 'deliverable'
}) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error('Uploaded file is empty.');
  }

  let normalizedMime = String(mimeType || '').trim().toLowerCase();
  if (!normalizedMime || normalizedMime === 'application/octet-stream') {
    normalizedMime = inferMimeFromFileName(fileName);
  }
  if (normalizedMime === 'image/jpg') normalizedMime = 'image/jpeg';

  const allowedSet =
    mode === 'deliverable' ? ALLOWED_DELIVERABLE_MIME_TYPES : ALLOWED_ATTACHMENT_MIME_TYPES;

  if (!allowedSet.has(normalizedMime)) {
    const allowedDesc =
      mode === 'deliverable' ? 'PNG, JPG, JPEG, PDF' : 'JPG, JPEG, PNG, WEBP, SVG, PDF';
    throw new Error(`Unsupported file format "${mimeType || fileName}". Allowed: ${allowedDesc}.`);
  }

  if (normalizedMime === 'application/pdf') {
    if (buffer.length > MAX_PDF_SIZE_BYTES) {
      throw new Error('PDF files must be 25 MB or smaller.');
    }
    const header = buffer.subarray(0, 1024).toString('ascii');
    if (!header.includes('%PDF-')) {
      throw new Error(`File "${fileName}" is not a valid PDF document.`);
    }
    return {
      processedBuffer: buffer,
      mimeType: 'application/pdf',
      format: 'pdf',
      fileFormat: 'PDF',
      resourceType: 'raw',
      width: null,
      height: null,
    };
  }

  if (normalizedMime === 'image/svg+xml') {
    if (buffer.length > MAX_SVG_SIZE_BYTES) {
      throw new Error('SVG files must be 2 MB or smaller.');
    }
    const sanitized = sanitizeSvgContent(buffer.toString('utf8'));
    return {
      processedBuffer: Buffer.from(sanitized, 'utf8'),
      mimeType: 'image/svg+xml',
      format: 'svg',
      fileFormat: 'SVG',
      resourceType: 'image',
      width: null,
      height: null,
    };
  }

  if (buffer.length > MAX_IMAGE_SIZE_BYTES) {
    throw new Error('Image files must be 15 MB or smaller.');
  }

  let metadata;
  try {
    metadata = await sharp(buffer).metadata();
  } catch {
    throw new Error(`File "${fileName}" is not a valid image.`);
  }

  // Strip EXIF metadata and normalize orientation; preserve full resolution for deliverables & high-res photos
  const pipeline = sharp(buffer).rotate();
  if (mode === 'attachment' && metadata.width && metadata.width > 4000) {
    pipeline.resize({ width: 4000, withoutEnlargement: true });
  }

  let outBuffer;
  let outMime = normalizedMime;
  let fileFormat = 'PNG';
  if (normalizedMime === 'image/png') {
    outBuffer = await pipeline.png({ compressionLevel: 8 }).toBuffer();
    fileFormat = 'PNG';
  } else if (normalizedMime === 'image/webp') {
    outBuffer = await pipeline.webp({ quality: 92 }).toBuffer();
    fileFormat = 'WEBP';
  } else {
    outBuffer = await pipeline.jpeg({ quality: 94, mozjpeg: true }).toBuffer();
    outMime = 'image/jpeg';
    fileFormat = 'JPG';
  }

  const finalMeta = await sharp(outBuffer).metadata();
  return {
    processedBuffer: outBuffer,
    mimeType: outMime,
    format: finalMeta.format || fileFormat.toLowerCase(),
    fileFormat,
    resourceType: 'image',
    width: finalMeta.width || metadata.width || null,
    height: finalMeta.height || metadata.height || null,
  };
}

async function uploadToCloudinaryAuthenticated({
  buffer,
  folder,
  resourceType,
  format,
  mimeType,
}) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET.trim();

  let lastError = null;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const timestamp = Math.floor(Date.now() / 1000);
      const deliveryType = 'authenticated';
      const signParams = {
        folder,
        timestamp,
        type: deliveryType,
      };

      const sortedKeys = Object.keys(signParams).sort();
      const toSign = sortedKeys.map((k) => `${k}=${signParams[k]}`).join('&') + apiSecret;
      const signature = crypto.createHash('sha1').update(toSign).digest('hex');

      const ext = format || (mimeType === 'application/pdf' ? 'pdf' : 'png');
      const form = new FormData();
      form.append('file', new Blob([buffer], { type: mimeType }), `upload.${ext}`);
      form.append('api_key', apiKey);
      form.append('timestamp', String(timestamp));
      form.append('folder', folder);
      form.append('type', deliveryType);
      form.append('signature', signature);

      const res = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`,
        {
          method: 'POST',
          body: form,
          signal: AbortSignal.timeout(30000),
        }
      );

      const data = await res.json();
      if (!res.ok) {
        const msg = data?.error?.message || `Cloudinary upload failed (${res.status}).`;
        if (attempt === 1 && (res.status >= 500 || res.status === 408 || /timeout/i.test(msg))) {
          lastError = new Error(msg);
          continue;
        }
        throw new Error(msg);
      }

      return {
        storageProvider: 'cloudinary',
        storageKey: data.public_id,
        resourceType,
        deliveryType,
        bytes: data.bytes || buffer.length,
        width: data.width || null,
        height: data.height || null,
      };
    } catch (err) {
      lastError = err;
      const isTimeoutOrNetwork =
        err?.name === 'TimeoutError' ||
        err?.name === 'AbortError' ||
        /fetch failed|timeout|ECONNRESET|ETIMEDOUT/i.test(err?.message || '');
      if (attempt === 1 && isTimeoutOrNetwork) {
        continue;
      }
      throw new Error(
        isTimeoutOrNetwork
          ? 'Storage upload timed out connecting to Cloudinary. Please retry.'
          : err?.message || 'Storage upload failed.'
      );
    }
  }

  throw lastError || new Error('Storage upload failed.');
}

async function uploadToLocalPrivateStorage({ buffer, folder, format, resourceType }) {
  const cleanFolder = folder.replace(/[^a-zA-Z0-9/_-]/g, '_');
  const ext = String(format || 'bin').replace(/[^a-zA-Z0-9]/g, '');
  const storageKey = `${cleanFolder}/${crypto.randomUUID()}.${ext}`;
  const destPath = path.resolve(LOCAL_STORAGE_ROOT, storageKey);

  if (!destPath.startsWith(LOCAL_STORAGE_ROOT + path.sep)) {
    throw new Error('Invalid local storage destination.');
  }

  await fs.mkdir(path.dirname(destPath), { recursive: true });
  await fs.writeFile(destPath, buffer);

  return {
    storageProvider: 'local',
    storageKey,
    resourceType,
    deliveryType: 'private',
    bytes: buffer.length,
    width: null,
    height: null,
  };
}

export async function storePrivateFile({
  buffer,
  folder = 'rixa-posters/requests',
  format,
  mimeType,
  resourceType = 'image',
}) {
  const provider = getConfiguredStorageProvider();

  if (provider === 'cloudinary') {
    if (!isCloudinaryConfigured()) {
      throw new Error(
        'Production storage (Cloudinary) is not configured. Please configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.'
      );
    }
    return uploadToCloudinaryAuthenticated({
      buffer,
      folder,
      resourceType,
      format,
      mimeType,
    });
  }

  if (provider === 'local') {
    return uploadToLocalPrivateStorage({
      buffer,
      folder,
      format,
      resourceType,
    });
  }

  throw new Error(`Unsupported storage provider "${provider}".`);
}

export async function readPrivateFileBuffer({
  storageProvider,
  storageKey,
  resourceType = 'image',
  deliveryType = 'authenticated',
}) {
  if (!storageKey) {
    throw new Error('Missing storage key.');
  }

  if (storageProvider === 'local') {
    const targetPath = path.resolve(LOCAL_STORAGE_ROOT, storageKey);
    if (!targetPath.startsWith(LOCAL_STORAGE_ROOT + path.sep)) {
      throw new Error('Invalid storage path.');
    }
    return fs.readFile(targetPath);
  }

  if (storageProvider === 'cloudinary') {
    const client = getConfiguredCloudinary();
    const signedUrl = client.url(storageKey, {
      resource_type: resourceType,
      type: deliveryType || 'authenticated',
      sign_url: true,
      secure: true,
    });

    const res = await fetch(signedUrl, { signal: AbortSignal.timeout(30000) });
    if (!res.ok) {
      throw new Error(`Unable to retrieve file from storage (${res.status}).`);
    }
    const arr = await res.arrayBuffer();
    return Buffer.from(arr);
  }

  throw new Error(`Unsupported storage provider "${storageProvider}".`);
}

export async function deletePrivateFile({
  storageProvider,
  storageKey,
  resourceType = 'image',
  deliveryType = 'authenticated',
}) {
  if (!storageKey) return false;
  try {
    if (storageProvider === 'local') {
      const targetPath = path.resolve(LOCAL_STORAGE_ROOT, storageKey);
      if (!targetPath.startsWith(LOCAL_STORAGE_ROOT + path.sep)) return false;
      await fs.unlink(targetPath);
      return true;
    }
    if (storageProvider === 'cloudinary' && isCloudinaryConfigured()) {
      const client = getConfiguredCloudinary();
      await client.uploader.destroy(storageKey, {
        resource_type: resourceType,
        type: deliveryType || 'authenticated',
      });
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function testStorageConnection() {
  const provider = getConfiguredStorageProvider();
  if (provider === 'local') {
    return {
      provider: 'local',
      configured: true,
      connected: true,
      isProductionReady: false,
      message: 'Local private disk storage active (development only; configure Cloudinary for production).',
    };
  }

  if (!isCloudinaryConfigured()) {
    return {
      provider: 'cloudinary',
      configured: false,
      connected: false,
      isProductionReady: false,
      message: 'Cloudinary credentials are not configured.',
    };
  }

  try {
    const client = getConfiguredCloudinary();
    const ping = await client.api.ping();
    return {
      provider: 'cloudinary',
      configured: true,
      connected: ping?.status === 'ok',
      isProductionReady: ping?.status === 'ok',
      message: ping?.status === 'ok' ? 'Connected to Cloudinary Authenticated Storage' : 'Unexpected Cloudinary response',
    };
  } catch (err) {
    return {
      provider: 'cloudinary',
      configured: true,
      connected: false,
      isProductionReady: false,
      message: err?.error?.message || err?.message || 'Failed to connect to Cloudinary API',
    };
  }
}
