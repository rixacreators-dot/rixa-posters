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

export function isMicrosoftLoginEnabled() {
  return String(process.env.ENABLE_MICROSOFT_AUTH || 'false').trim().toLowerCase() === 'true';
}

export function getMicrosoftClientId() {
  return (
    process.env.AUTH_MICROSOFT_ENTRA_ID_ID ||
    process.env.MICROSOFT_CLIENT_ID ||
    ''
  ).trim();
}

export function getMicrosoftClientSecret() {
  return (
    process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET ||
    process.env.MICROSOFT_CLIENT_SECRET ||
    ''
  ).trim();
}

export function getMicrosoftIssuer() {
  if (isNonEmptyEnv('AUTH_MICROSOFT_ENTRA_ID_ISSUER')) {
    return process.env.AUTH_MICROSOFT_ENTRA_ID_ISSUER.trim();
  }
  const tenantId = (process.env.MICROSOFT_TENANT_ID || 'common').trim();
  return `https://login.microsoftonline.com/${tenantId}/v2.0`;
}

export function isMicrosoftAuthConfigured() {
  return Boolean(getMicrosoftClientId() && getMicrosoftClientSecret());
}

export function isAdminBootstrapConfigured() {
  return isNonEmptyEnv('ADMIN_BOOTSTRAP_USERNAME') && isNonEmptyEnv('ADMIN_BOOTSTRAP_PASSWORD');
}

export function parseCsvList(raw) {
  if (!raw || typeof raw !== 'string') return [];
  return raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export function isSmtpConfigured() {
  return isNonEmptyEnv('SMTP_HOST') && isNonEmptyEnv('SMTP_FROM');
}

export function getEnvConfigurationStatus() {
  const databaseConfigured = isNonEmptyEnv('DATABASE_URL');
  const authSecretConfigured = isNonEmptyEnv('AUTH_SECRET') || isNonEmptyEnv('NEXTAUTH_SECRET');
  const microsoftEnabled = isMicrosoftLoginEnabled();
  const microsoftConfigured = isMicrosoftAuthConfigured();

  const cloudinaryConfigured =
    isNonEmptyEnv('CLOUDINARY_CLOUD_NAME') &&
    isNonEmptyEnv('CLOUDINARY_API_KEY') &&
    isNonEmptyEnv('CLOUDINARY_API_SECRET');

  const storageProvider = (process.env.STORAGE_PROVIDER || 'cloudinary').trim().toLowerCase();

  return {
    database: {
      configured: databaseConfigured,
      provider: 'postgresql',
    },
    auth: {
      mode: microsoftEnabled && microsoftConfigured ? 'credentials+microsoft' : 'credentials',
      configured: authSecretConfigured,
      secretConfigured: authSecretConfigured,
      credentialsEnabled: true,
      adminBootstrapConfigured: isAdminBootstrapConfigured(),
      microsoftEnabled,
      microsoftConfigured,
      issuer: getMicrosoftIssuer(),
      url: process.env.AUTH_URL || process.env.NEXTAUTH_URL || null,
      allowedDomainsEnv: parseCsvList(process.env.ALLOWED_EMAIL_DOMAINS),
      allowedEmailsEnvCount: parseCsvList(process.env.ALLOWED_MICROSOFT_EMAILS).length,
    },
    storage: {
      provider: storageProvider,
      configured: storageProvider === 'cloudinary' ? cloudinaryConfigured : storageProvider === 'local',
      cloudinaryConfigured,
      cloudName: isNonEmptyEnv('CLOUDINARY_CLOUD_NAME')
        ? process.env.CLOUDINARY_CLOUD_NAME.trim()
        : null,
    },
    email: {
      configured: isSmtpConfigured(),
      host: isNonEmptyEnv('SMTP_HOST') ? process.env.SMTP_HOST.trim() : null,
    },
    app: {
      name: process.env.NEXT_PUBLIC_APP_NAME || 'Rixa Posters',
      url: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
    },
  };
}
