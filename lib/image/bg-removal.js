import { isNonEmptyEnv } from '../env.js';

export function isServerBgRemovalConfigured() {
  return isNonEmptyEnv('REMOVE_BG_API_KEY');
}

/**
 * Removes background server-side using remove.bg API when REMOVE_BG_API_KEY is configured.
 * Client-side neural segmentation (@imgly/background-removal) serves as the built-in zero-key engine.
 */
export async function removeBackgroundServer({ buffer, mimeType = 'image/jpeg', fileName = 'photo.jpg' }) {
  if (!isServerBgRemovalConfigured()) {
    const err = new Error(
      'Server background-removal API key (REMOVE_BG_API_KEY) is not configured; using built-in browser neural segmentation.'
    );
    err.code = 'REMOVE_BG_NOT_CONFIGURED';
    throw err;
  }

  const form = new FormData();
  form.append('image_file', new Blob([buffer], { type: mimeType }), fileName);
  form.append('size', 'auto');
  form.append('type', 'person');
  form.append('format', 'png');

  const res = await fetch('https://api.remove.bg/v1.0/removebg', {
    method: 'POST',
    headers: {
      'X-Api-Key': process.env.REMOVE_BG_API_KEY,
    },
    body: form,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Remove.bg API failed (${res.status}): ${text.slice(0, 200)}`);
  }

  const outBuf = Buffer.from(await res.arrayBuffer());
  return {
    buffer: outBuf,
    mimeType: 'image/png',
    format: 'png',
    provider: 'remove.bg',
  };
}
