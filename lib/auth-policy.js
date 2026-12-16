import { parseCsvList } from './env.js';

export function normalizeEmail(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase();
}

export function extractMicrosoftIdentity({ user, profile, account }) {
  const candidates = [
    profile?.email,
    profile?.preferred_username,
    profile?.upn,
    user?.email,
  ];
  let email = '';
  for (const candidate of candidates) {
    const normalized = normalizeEmail(candidate);
    if (normalized && normalized.includes('@')) {
      email = normalized;
      break;
    }
  }

  const name =
    String(profile?.name || user?.name || (email ? email.split('@')[0] : '')).trim() ||
    'College User';

  const microsoftOid = String(
    profile?.oid || profile?.sub || account?.providerAccountId || ''
  ).trim() || null;

  return { email, name, microsoftOid };
}

export function normalizeStringArray(val) {
  if (Array.isArray(val)) {
    return val.map((item) => normalizeEmail(String(item))).filter(Boolean);
  }
  if (typeof val === 'string') {
    return parseCsvList(val);
  }
  return [];
}

/**
 * Evaluates whether a Microsoft account email is authorized by configured
 * college domains or explicit account allowlists.
 * If neither domain nor email lists are configured anywhere, access defaults to open
 * for the configured Entra ID tenant (single-tenant issuer restricts to that college).
 */
export function isMicrosoftEmailAllowed({
  email,
  envDomains = [],
  envEmails = [],
  dbDomains = [],
  dbEmails = [],
  initialAdminEmail = '',
}) {
  const normalized = normalizeEmail(email);
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    return { allowed: false, reason: 'No valid email address returned by Microsoft.' };
  }

  const adminEmail = normalizeEmail(initialAdminEmail);
  if (adminEmail && normalized === adminEmail) {
    return { allowed: true, reason: 'Initial administrator email' };
  }

  const domains = [...new Set([...normalizeStringArray(envDomains), ...normalizeStringArray(dbDomains)])];
  const emails = [...new Set([...normalizeStringArray(envEmails), ...normalizeStringArray(dbEmails)])];

  if (domains.length === 0 && emails.length === 0) {
    return { allowed: true, reason: 'No domain restriction configured' };
  }

  if (emails.includes(normalized)) {
    return { allowed: true, reason: 'Explicitly allowlisted email' };
  }

  const domain = normalized.split('@')[1] || '';
  if (domains.some((d) => d.replace(/^@/, '') === domain)) {
    return { allowed: true, reason: 'Approved institutional domain' };
  }

  return {
    allowed: false,
    reason: `The domain "@${domain}" is not on the approved college domain list.`,
  };
}
