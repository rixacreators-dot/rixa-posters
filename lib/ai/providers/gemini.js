import dns from 'node:dns';
import { GoogleGenAI } from '@google/genai';
import { isNonEmptyEnv } from '@/lib/env';

try {
  dns.setDefaultResultOrder('ipv4first');
} catch {
  // Ignore in non-Node runtimes
}

export const PROVIDER_ID = 'gemini';

export function isConfigured() {
  return isNonEmptyEnv('GEMINI_API_KEY');
}

export function getModelName() {
  return process.env.GEMINI_TEXT_MODEL || 'gemini-3-flash-preview';
}

export function classifyGeminiError(err) {
  const status = err?.status || err?.statusCode;
  const message = err?.message || 'Google Gemini API request failed.';

  if (status === 401 || status === 403 || /API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(message)) {
    return {
      retryable: false,
      fallbackEligible: true,
      category: 'auth',
      message: 'Gemini authentication failed (invalid or unauthorized API key).',
    };
  }
  if (status === 429 || /RESOURCE_EXHAUSTED|quota|rate limit/i.test(message)) {
    const isQuota = /quota|billing/i.test(message);
    return {
      retryable: !isQuota,
      fallbackEligible: true,
      category: isQuota ? 'quota' : 'rate_limit',
      message: isQuota ? 'Gemini quota exceeded.' : 'Gemini rate limit reached.',
    };
  }
  if (
    err?.name === 'AbortError' ||
    err?.name === 'TimeoutError' ||
    /aborted|timed out|DEADLINE_EXCEEDED/i.test(message)
  ) {
    return {
      retryable: false,
      fallbackEligible: true,
      category: 'timeout',
      message: 'Gemini request timed out.',
    };
  }
  if (status >= 500 || /UNAVAILABLE|timeout|fetch failed|ECONNRESET/i.test(message)) {
    return {
      retryable: true,
      fallbackEligible: true,
      category: 'service',
      message: `Gemini service unavailable: ${message}`,
    };
  }

  return {
    retryable: false,
    fallbackEligible: true,
    category: 'error',
    message,
  };
}

export async function generateStructuredJson({
  systemPrompt,
  userPrompt,
  imageUrls = [],
  temperature = 0.7,
  timeoutMs = 18000,
}) {
  if (!isConfigured()) {
    const err = new Error('Google Gemini API key is not configured.');
    err.category = 'not_configured';
    err.fallbackEligible = true;
    err.retryable = false;
    throw err;
  }

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const primaryModel = getModelName();
  const candidateModels = Array.from(
    new Set([primaryModel, 'gemini-3-flash-preview', 'gemini-3.1-flash-lite', 'gemini-2.5-pro'])
  );

  // Attach reference images as inlineData when supplied (best effort, 4s cap)
  let contents = userPrompt;
  const validUrls = (imageUrls || []).filter((u) => typeof u === 'string' && /^https?:\/\//i.test(u));
  if (validUrls.length > 0) {
    const parts = [{ text: userPrompt }];
    for (const url of validUrls.slice(0, 2)) {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
        if (res.ok) {
          const mimeType = res.headers.get('content-type') || 'image/jpeg';
          const buf = Buffer.from(await res.arrayBuffer());
          parts.push({ inlineData: { mimeType, data: buf.toString('base64') } });
        }
      } catch {
        // Skip unreachable reference image cleanly
      }
    }
    if (parts.length > 1) contents = parts;
  }

  let lastErr = null;
  for (const model of candidateModels) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error('Gemini request timed out')), timeoutMs);

    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction: systemPrompt,
          temperature,
          responseMimeType: 'application/json',
          abortSignal: controller.signal,
        },
      });

      const rawText = response?.text;
      if (!rawText) {
        throw new Error('Gemini returned an empty response.');
      }

      return {
        provider: PROVIDER_ID,
        model,
        rawText,
      };
    } catch (err) {
      lastErr = err;
      const status = err?.status || err?.statusCode;
      const msg = err?.message || '';
      const isModelOrTransient =
        status === 404 ||
        status === 503 ||
        err?.name === 'AbortError' ||
        err?.name === 'TimeoutError' ||
        /not found|high demand|aborted|timed out|UNAVAILABLE|DEADLINE_EXCEEDED/i.test(msg);
      if (!isModelOrTransient) {
        throw err;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastErr || new Error('Gemini generation failed.');
}

export async function testConnection() {
  if (!isConfigured()) {
    return {
      configured: false,
      connected: false,
      model: getModelName(),
      message: 'GEMINI_API_KEY is not configured.',
    };
  }
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const model = getModelName();
    await ai.models.get({ model });
    return {
      configured: true,
      connected: true,
      model,
      message: `Connected to Google Gemini (${model})`,
    };
  } catch (err) {
    const info = classifyGeminiError(err);
    return {
      configured: true,
      connected: false,
      model: getModelName(),
      message: info.message,
    };
  }
}
