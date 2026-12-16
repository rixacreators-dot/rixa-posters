import OpenAI, { toFile } from 'openai';
import { getOpenAIImageModel, isNonEmptyEnv } from '@/lib/env';
import { classifyOpenAIError } from '@/lib/ai/providers/openai';

export const PROVIDER_ID = 'openai';

export function isConfigured() {
  return isNonEmptyEnv('OPENAI_API_KEY');
}

export function getImageModelName() {
  return getOpenAIImageModel();
}

export { classifyOpenAIError as classifyImageError };

function getCandidateImageModels() {
  return Array.from(
    new Set([
      getImageModelName(),
      'gpt-image-2.5-flare',
      'gpt-image-2',
      'gpt-image-1.5',
      'gpt-image-1',
    ])
  );
}

/**
 * Generates a high-resolution image via OpenAI Images API (images.generate).
 */
export async function generateBackgroundImage({
  prompt,
  size = '1024x1536',
  quality = 'medium',
  background = 'opaque',
  timeoutMs = 40000,
}) {
  if (!isConfigured()) {
    const err = new Error('OpenAI API key is not configured.');
    err.category = 'not_configured';
    err.fallbackEligible = true;
    err.retryable = false;
    throw err;
  }

  const client = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    timeout: timeoutMs,
    maxRetries: 0,
  });

  let lastErr = null;
  for (const model of getCandidateImageModels()) {
    try {
      const response = await client.images.generate({
        model,
        prompt,
        n: 1,
        size,
        quality,
        background,
        output_format: 'png',
      });

      const b64 = response?.data?.[0]?.b64_json;
      if (!b64) {
        throw new Error('OpenAI Images API returned no image payload.');
      }

      return {
        provider: PROVIDER_ID,
        model,
        buffer: Buffer.from(b64, 'base64'),
        mimeType: 'image/png',
        format: 'png',
      };
    } catch (err) {
      lastErr = err;
      const status = err?.status || err?.statusCode;
      const code = err?.code || err?.error?.code || '';
      const isModelIssue = status === 404 || code === 'model_not_found' || /invalid model/i.test(err?.message || '');
      if (!isModelIssue) {
        throw err;
      }
    }
  }

  throw lastErr || new Error('OpenAI image generation failed.');
}

/**
 * Edits or restyles an image using OpenAI Images API (images.edit).
 */
export async function editImageWithPrompt({
  imageBuffer,
  mimeType = 'image/png',
  prompt,
  size = '1024x1536',
  quality = 'medium',
  timeoutMs = 40000,
}) {
  if (!isConfigured()) {
    const err = new Error('OpenAI API key is not configured.');
    err.category = 'not_configured';
    err.fallbackEligible = true;
    err.retryable = false;
    throw err;
  }

  const client = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    timeout: timeoutMs,
    maxRetries: 0,
  });

  const ext = mimeType.includes('jpeg') || mimeType.includes('jpg') ? 'jpg' : 'png';
  const fileObj = await toFile(imageBuffer, `reference.${ext}`, { type: mimeType });

  let lastErr = null;
  for (const model of getCandidateImageModels()) {
    try {
      const response = await client.images.edit({
        model,
        image: fileObj,
        prompt,
        n: 1,
        size,
        quality,
        output_format: 'png',
      });

      const b64 = response?.data?.[0]?.b64_json;
      if (!b64) {
        throw new Error('OpenAI image edit returned no image payload.');
      }

      return {
        provider: PROVIDER_ID,
        model,
        buffer: Buffer.from(b64, 'base64'),
        mimeType: 'image/png',
        format: 'png',
      };
    } catch (err) {
      lastErr = err;
      const status = err?.status || err?.statusCode;
      const code = err?.code || err?.error?.code || '';
      const isModelIssue = status === 404 || code === 'model_not_found' || /invalid model/i.test(err?.message || '');
      if (!isModelIssue) {
        throw err;
      }
    }
  }

  throw lastErr || new Error('OpenAI image edit failed.');
}
