import { GoogleGenAI } from '@google/genai';
import { getGeminiImageModel, isNonEmptyEnv } from '@/lib/env';
import { classifyGeminiError } from '@/lib/ai/providers/gemini';

export const PROVIDER_ID = 'gemini';

export function isConfigured() {
  return isNonEmptyEnv('GEMINI_API_KEY');
}

export function getImageModelName() {
  return getGeminiImageModel();
}

export { classifyGeminiError as classifyImageError };

export async function generateBackgroundImage({
  prompt,
  timeoutMs = 30000,
}) {
  if (!isConfigured()) {
    const err = new Error('Google Gemini API key is not configured.');
    err.category = 'not_configured';
    err.fallbackEligible = true;
    err.retryable = false;
    throw err;
  }

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const model = getImageModelName();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('Gemini image timed out')), timeoutMs);

  try {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseModalities: ['IMAGE'],
        abortSignal: controller.signal,
      },
    });

    const parts = response?.candidates?.[0]?.content?.parts || [];
    const imgPart = parts.find((p) => p?.inlineData?.data);
    if (!imgPart?.inlineData?.data) {
      throw new Error('Gemini returned no image data.');
    }

    const mimeType = imgPart.inlineData.mimeType || 'image/png';
    return {
      provider: PROVIDER_ID,
      model,
      buffer: Buffer.from(imgPart.inlineData.data, 'base64'),
      mimeType,
      format: mimeType.includes('jpeg') ? 'jpeg' : 'png',
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function editImageWithPrompt({
  imageBuffer,
  mimeType = 'image/png',
  prompt,
  timeoutMs = 30000,
}) {
  if (!isConfigured()) {
    const err = new Error('Google Gemini API key is not configured.');
    err.category = 'not_configured';
    err.fallbackEligible = true;
    err.retryable = false;
    throw err;
  }

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const model = getImageModelName();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('Gemini image edit timed out')), timeoutMs);

  try {
    const response = await ai.models.generateContent({
      model,
      contents: [
        { text: prompt },
        {
          inlineData: {
            mimeType,
            data: imageBuffer.toString('base64'),
          },
        },
      ],
      config: {
        responseModalities: ['IMAGE'],
        abortSignal: controller.signal,
      },
    });

    const parts = response?.candidates?.[0]?.content?.parts || [];
    const imgPart = parts.find((p) => p?.inlineData?.data);
    if (!imgPart?.inlineData?.data) {
      throw new Error('Gemini image edit returned no image data.');
    }

    const outMime = imgPart.inlineData.mimeType || 'image/png';
    return {
      provider: PROVIDER_ID,
      model,
      buffer: Buffer.from(imgPart.inlineData.data, 'base64'),
      mimeType: outMime,
      format: outMime.includes('jpeg') ? 'jpeg' : 'png',
    };
  } finally {
    clearTimeout(timer);
  }
}
