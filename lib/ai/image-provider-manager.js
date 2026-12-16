import * as openaiImage from '@/lib/ai/image-providers/openai-image';
import * as geminiImage from '@/lib/ai/image-providers/gemini-image';
import { getAiProviderOrder, isAiAutoFallbackEnabled } from '@/lib/env';

const IMAGE_PROVIDERS = {
  openai: openaiImage,
  gemini: geminiImage,
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function executeImageGeneration({
  prompt,
  size = '1024x1536',
  quality = 'medium',
  background = 'opaque',
  preferredProvider = null,
  timeoutMs = 38000,
}) {
  const configuredOrder = getAiProviderOrder();
  let sequence = configuredOrder.length > 0 ? [...configuredOrder] : ['openai', 'gemini'];
  if (preferredProvider && IMAGE_PROVIDERS[preferredProvider]) {
    sequence = [preferredProvider, ...sequence.filter((p) => p !== preferredProvider)];
  }

  const autoFallback = isAiAutoFallbackEnabled();
  const available = sequence.filter((id) => IMAGE_PROVIDERS[id]?.isConfigured());
  if (available.length === 0) {
    const err = new Error('No AI image generation provider is configured.');
    err.code = 'NO_IMAGE_PROVIDERS_CONFIGURED';
    throw err;
  }

  const providersToTry = autoFallback ? available : [available[0]];
  const errors = [];

  for (const id of providersToTry) {
    const mod = IMAGE_PROVIDERS[id];
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const res = await mod.generateBackgroundImage({
          prompt,
          size,
          quality,
          background,
          timeoutMs,
        });
        return {
          ...res,
          fallbackUsed: id !== available[0],
        };
      } catch (rawErr) {
        const info = mod.classifyImageError(rawErr);
        if (!info.retryable || attempt === 2) {
          errors.push({ provider: id, category: info.category, message: info.message });
          break;
        }
        await sleep(700);
      }
    }
  }

  const summary = errors.map((e) => `${e.provider}: ${e.message}`).join(' | ');
  const err = new Error(summary || 'All configured AI image providers failed.');
  err.code = 'ALL_IMAGE_PROVIDERS_FAILED';
  err.details = errors;
  throw err;
}

export async function executeImageEdit({
  imageBuffer,
  mimeType = 'image/png',
  prompt,
  size = '1024x1536',
  quality = 'medium',
  preferredProvider = null,
  timeoutMs = 38000,
}) {
  const configuredOrder = getAiProviderOrder();
  let sequence = configuredOrder.length > 0 ? [...configuredOrder] : ['openai', 'gemini'];
  if (preferredProvider && IMAGE_PROVIDERS[preferredProvider]) {
    sequence = [preferredProvider, ...sequence.filter((p) => p !== preferredProvider)];
  }

  const autoFallback = isAiAutoFallbackEnabled();
  const available = sequence.filter((id) => IMAGE_PROVIDERS[id]?.isConfigured());
  if (available.length === 0) {
    const err = new Error('No AI image editing provider is configured.');
    err.code = 'NO_IMAGE_PROVIDERS_CONFIGURED';
    throw err;
  }

  const providersToTry = autoFallback ? available : [available[0]];
  const errors = [];

  for (const id of providersToTry) {
    const mod = IMAGE_PROVIDERS[id];
    try {
      const res = await mod.editImageWithPrompt({
        imageBuffer,
        mimeType,
        prompt,
        size,
        quality,
        timeoutMs,
      });
      return {
        ...res,
        fallbackUsed: id !== available[0],
      };
    } catch (rawErr) {
      const info = mod.classifyImageError(rawErr);
      errors.push({ provider: id, category: info.category, message: info.message });
    }
  }

  const summary = errors.map((e) => `${e.provider}: ${e.message}`).join(' | ');
  const err = new Error(summary || 'All configured AI image edit providers failed.');
  err.code = 'ALL_IMAGE_PROVIDERS_FAILED';
  err.details = errors;
  throw err;
}
