import * as geminiProvider from '@/lib/ai/providers/gemini';
import * as openaiProvider from '@/lib/ai/providers/openai';
import { getAiProviderOrder, isAiAutoFallbackEnabled } from '@/lib/env';

const PROVIDERS = {
  gemini: {
    module: geminiProvider,
    classifyError: geminiProvider.classifyGeminiError,
  },
  openai: {
    module: openaiProvider,
    classifyError: openaiProvider.classifyOpenAIError,
  },
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function getAvailableProviders() {
  const order = getAiProviderOrder();
  const ordered = order.length > 0 ? order : ['openai', 'gemini'];

  return ordered
    .filter((id) => PROVIDERS[id])
    .map((id) => ({
      id,
      configured: PROVIDERS[id].module.isConfigured(),
      model: PROVIDERS[id].module.getModelName(),
    }));
}

/**
 * Runs structured JSON generation across configured AI providers with exponential backoff
 * for transient errors and automatic fallback when enabled.
 */
export async function executeWithFallback({
  systemPrompt,
  userPrompt,
  imageUrls = [],
  temperature = 0.7,
  preferredProvider = null,
  timeoutMs = undefined,
}) {
  const configuredOrder = getAiProviderOrder();
  let sequence = configuredOrder.length > 0 ? [...configuredOrder] : ['openai', 'gemini'];

  if (preferredProvider && PROVIDERS[preferredProvider]) {
    sequence = [preferredProvider, ...sequence.filter((p) => p !== preferredProvider)];
  }

  const autoFallback = isAiAutoFallbackEnabled();
  const available = sequence.filter((id) => PROVIDERS[id]?.module.isConfigured());

  if (available.length === 0) {
    const err = new Error(
      'No AI providers are configured. Please configure GEMINI_API_KEY or OPENAI_API_KEY in environment variables.'
    );
    err.code = 'NO_AI_PROVIDERS_CONFIGURED';
    throw err;
  }

  const attemptErrors = [];
  const providersToTry = autoFallback ? available : [available[0]];

  for (const providerId of providersToTry) {
    const entry = PROVIDERS[providerId];
    const maxAttempts = 2; // 1 initial attempt + 1 exponential backoff retry for transient errors only

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const result = await entry.module.generateStructuredJson({
          systemPrompt,
          userPrompt,
          imageUrls,
          temperature,
          ...(timeoutMs ? { timeoutMs } : {}),
        });
        return {
          ...result,
          fallbackUsed: providerId !== available[0],
          attemptedProviders: [...attemptErrors.map((e) => e.provider), providerId],
        };
      } catch (rawErr) {
        const classified = entry.classifyError(rawErr);

        // Do not retry invalid credentials or hard quota failures
        if (!classified.retryable || attempt === maxAttempts) {
          attemptErrors.push({
            provider: providerId,
            category: classified.category,
            message: classified.message,
          });
          break;
        }

        // Exponential backoff with jitter before retryable retry
        const delayMs = 800 * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 250);
        await sleep(delayMs);
      }
    }
  }

  const summary = attemptErrors.map((e) => `${e.provider}: ${e.message}`).join(' | ');
  const combinedError = new Error(`All configured AI providers failed. ${summary}`);
  combinedError.code = 'ALL_AI_PROVIDERS_FAILED';
  combinedError.details = attemptErrors;
  throw combinedError;
}

export async function testAllProviders() {
  const [geminiStatus, openaiStatus] = await Promise.all([
    geminiProvider.testConnection(),
    openaiProvider.testConnection(),
  ]);
  return {
    providerOrder: getAiProviderOrder(),
    autoFallback: isAiAutoFallbackEnabled(),
    gemini: geminiStatus,
    openai: openaiStatus,
  };
}
