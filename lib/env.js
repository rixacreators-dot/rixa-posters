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
  const raw = process.env.AI_PROVIDER_ORDER || 'gemini,openai';
  return raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s === 'gemini' || s === 'openai');
}

export function isAiAutoFallbackEnabled() {
  return (process.env.AI_PROVIDER_AUTO_FALLBACK || 'true').toLowerCase() !== 'false';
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
      gemini: {
        configured: geminiConfigured,
        model: process.env.GEMINI_TEXT_MODEL || 'gemini-3-flash-preview',
      },
      openai: {
        configured: openaiConfigured,
        model: process.env.OPENAI_TEXT_MODEL || 'gpt-4o-mini',
      },
    },
    storage: {
      provider: process.env.STORAGE_PROVIDER || 'cloudinary',
      configured: cloudinaryConfigured,
      cloudName: isNonEmptyEnv('CLOUDINARY_CLOUD_NAME')
        ? process.env.CLOUDINARY_CLOUD_NAME
        : null,
    },
    app: {
      name: process.env.NEXT_PUBLIC_APP_NAME || 'RIXA Poster Studio',
      url: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
    },
  };
}
