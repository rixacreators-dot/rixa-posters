import OpenAI from 'openai';
import { getOpenAITextModel, isNonEmptyEnv } from '@/lib/env';

export const PROVIDER_ID = 'openai';

export function isConfigured() {
  return isNonEmptyEnv('OPENAI_API_KEY');
}

export function getModelName() {
  return getOpenAITextModel();
}

export function classifyOpenAIError(err) {
  const status = err?.status || err?.statusCode || err?.response?.status;
  const code = err?.code || err?.error?.code || '';
  const message = err?.message || 'OpenAI API request failed.';

  if (status === 401 || code === 'invalid_api_key') {
    return {
      retryable: false,
      fallbackEligible: true,
      category: 'auth',
      message: 'OpenAI authentication failed (invalid API key).',
    };
  }
  if (
    status === 429 ||
    code === 'rate_limit_exceeded' ||
    code === 'insufficient_quota' ||
    code === 'credit_balance_exhausted'
  ) {
    const isQuota =
      code === 'insufficient_quota' ||
      code === 'credit_balance_exhausted' ||
      /quota|billing|credits/i.test(message);
    return {
      retryable: !isQuota,
      fallbackEligible: true,
      category: isQuota ? 'quota' : 'rate_limit',
      message: isQuota
        ? 'OpenAI credits exhausted (add billing credits at platform.openai.com).'
        : 'OpenAI rate limit reached.',
    };
  }
  if (
    status >= 500 ||
    err?.name === 'APIConnectionTimeoutError' ||
    /timeout|ECONNRESET|ETIMEDOUT/i.test(message)
  ) {
    return {
      retryable: true,
      fallbackEligible: true,
      category: 'service',
      message: `OpenAI service unavailable: ${message}`,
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
  timeoutMs = 35000,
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

  const primaryModel = getModelName();
  const candidateModels = Array.from(new Set([primaryModel, 'gpt-4.1-mini', 'gpt-4o-mini']));

  const validImageUrls = (imageUrls || []).filter(
    (u) => typeof u === 'string' && /^https?:\/\//i.test(u)
  );

  const userContent =
    validImageUrls.length > 0
      ? [
          { type: 'text', text: userPrompt },
          ...validImageUrls.slice(0, 2).map((url) => ({
            type: 'image_url',
            image_url: { url, detail: 'low' },
          })),
        ]
      : userPrompt;

  let lastErr = null;
  for (const model of candidateModels) {
    try {
      const completion = await client.chat.completions.create({
        model,
        temperature,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userContent },
        ],
      });

      const rawText = completion?.choices?.[0]?.message?.content;
      if (!rawText) {
        throw new Error('OpenAI returned an empty response.');
      }

      return {
        provider: PROVIDER_ID,
        model,
        rawText,
      };
    } catch (err) {
      lastErr = err;
      const status = err?.status || err?.statusCode;
      const code = err?.code || err?.error?.code || '';
      const isModelNotFound = status === 404 || code === 'model_not_found';
      if (!isModelNotFound) {
        throw err;
      }
    }
  }

  throw lastErr || new Error('OpenAI structured generation failed.');
}

export async function testConnection() {
  if (!isConfigured()) {
    return {
      configured: false,
      connected: false,
      model: getModelName(),
      message: 'OPENAI_API_KEY is not configured.',
    };
  }
  try {
    const client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      timeout: 10000,
      maxRetries: 0,
    });
    const model = getModelName();
    await client.models.retrieve(model);
    return {
      configured: true,
      connected: true,
      model,
      message: `Connected to OpenAI (${model})`,
    };
  } catch (err) {
    const info = classifyOpenAIError(err);
    return {
      configured: true,
      connected: false,
      model: getModelName(),
      message: info.message,
    };
  }
}
