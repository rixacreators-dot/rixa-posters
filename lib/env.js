import dns from 'node:dns';

try {
  dns.setDefaultResultOrder('ipv4first');
} catch {
  // Ignore in non-Node runtimes
}

export function isNonEmptyEnv(key) {
  const val = process.env[key];
  return typeof val === 'string' && val.trim().length > 0;
}

export function getAiProviderOrder() {
  const raw = process.env.AI_PROVIDER_ORDER || 'openai,gemini';
  return raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s === 'gemini' || s === 'openai');
}

export function isAiAutoFallbackEnabled() {
  return (process.env.AI_PROVIDER_AUTO_FALLBACK || 'true').toLowerCase() !== 'false';
}

export function getOpenAITextModel() {
  return process.env.OPENAI_TEXT_MODEL || 'gpt-4.1-mini';
}

export function getOpenAIImageModel() {
  return process.env.OPENAI_IMAGE_MODEL || 'gpt-image-2.5-flare';
}

export function getGeminiTextModel() {
  return process.env.GEMINI_TEXT_MODEL || 'gemini-3-flash-preview';
}

export function getGeminiImageModel() {
  return process.env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image';
}

export function isServerBgRemovalConfigured() {
  return isNonEmptyEnv('REMOVE_BG_API_KEY');
}

export function getEnvConfigurationStatus() {
  const databaseConfigured = isNonEmptyEnv('DATABASE_URL');
  const authSecretConfigured = isNonEmptyEnv('AUTH_SECRET') || isNonEmptyEnv('NEXTAUTH_SECRET');

  const geminiConfigured = isNonEmptyEnv('GEMINI_API_KEY');
  const openaiConfigured = isNonEmptyEnv('OPENAI_API_KEY');

  const cloudinaryConfigured =
    isNonEmptyEnv('CLOUDINARY_CLOUD_NAME') &&
    isNonEmptyEnv('CLOUDINARY_API_KEY') &&
    isNonEmptyEnv('CLOUDINARY_API_SECRET');

  return {
    database: {
      configured: databaseConfigured,
      provider: 'postgresql',
    },
    auth: {
      configured: authSecretConfigured,
      url: process.env.AUTH_URL || process.env.NEXTAUTH_URL || null,
    },
    ai: {
      providerOrder: getAiProviderOrder(),
      autoFallback: isAiAutoFallbackEnabled(),
      openai: {
        configured: openaiConfigured,
        model: getOpenAITextModel(),
        imageModel: getOpenAIImageModel(),
      },
      gemini: {
        configured: geminiConfigured,
        model: getGeminiTextModel(),
        imageModel: getGeminiImageModel(),
      },
    },
    bgRemoval: {
      neuralClientEnabled: true,
      serverApiConfigured: isServerBgRemovalConfigured(),
    },
    storage: {
      provider: process.env.STORAGE_PROVIDER || 'cloudinary',
      configured: cloudinaryConfigured,
      cloudName: isNonEmptyEnv('CLOUDINARY_CLOUD_NAME')
        ? process.env.CLOUDINARY_CLOUD_NAME
        : null,
    },
    app: {
      name: process.env.NEXT_PUBLIC_APP_NAME || 'Rixa Posters',
      url: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
    },
  };
}
