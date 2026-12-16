import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

const BCRYPT_ROUNDS = 12;

export async function hashPassword(plaintext) {
  return bcrypt.hash(String(plaintext), BCRYPT_ROUNDS);
}

export async function verifyPassword(plaintext, hash) {
  if (!plaintext || !hash) return false;
  return bcrypt.compare(String(plaintext), String(hash));
}

export function validatePasswordPolicy(password) {
  if (typeof password !== 'string') {
    return { valid: false, message: 'Password must be a text value.' };
  }
  if (password.length < 8) {
    return { valid: false, message: 'Password must be at least 8 characters long.' };
  }
  if (password.length > 100) {
    return { valid: false, message: 'Password must be 100 characters or fewer.' };
  }
  if (!/[A-Z]/.test(password)) {
    return { valid: false, message: 'Password must include at least one uppercase letter.' };
  }
  if (!/[a-z]/.test(password)) {
    return { valid: false, message: 'Password must include at least one lowercase letter.' };
  }
  if (!/[0-9]/.test(password)) {
    return { valid: false, message: 'Password must include at least one number.' };
  }
  return { valid: true, message: '' };
}

export function generateSecureTempPassword(length = 12) {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const digits = '23456789';
  const symbols = '@#$%!';
  const all = upper + lower + digits + symbols;

  const chars = [
    upper[crypto.randomInt(upper.length)],
    lower[crypto.randomInt(lower.length)],
    digits[crypto.randomInt(digits.length)],
    symbols[crypto.randomInt(symbols.length)],
  ];

  while (chars.length < length) {
    chars.push(all[crypto.randomInt(all.length)]);
  }

  // Fisher-Yates shuffle with cryptographic randomness
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}

export function normalizeUsername(raw) {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '');
}

export function buildUsernameBase(fullName, role = 'STAFF') {
  const tokens = String(fullName || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  // Skip academic honorifics like dr/prof/mr/ms/mrs when building readable prefix
  const honorifics = new Set(['dr', 'prof', 'mr', 'mrs', 'ms', 'miss', 'rev', 'fr']);
  const meaningful = tokens.filter((t) => !honorifics.has(t));
  const prefix = (meaningful[0] || tokens[0] || 'user').slice(0, 14);
  const roleTag = String(role || 'staff').trim().toLowerCase().replace(/[^a-z]/g, '') || 'staff';

  return `${prefix}.${roleTag}`;
}

export async function generateUniqueUsername(prismaClient, { fullName, role = 'STAFF' }) {
  const base = buildUsernameBase(fullName, role);

  const existing = await prismaClient.user.findMany({
    where: {
      username: { startsWith: base },
    },
    select: { username: true },
  });
  const taken = new Set(existing.map((u) => (u.username || '').toLowerCase()));

  for (let i = 1; i <= 9999; i++) {
    const suffix = String(i).padStart(2, '0');
    const candidate = `${base}${suffix}`;
    if (!taken.has(candidate)) {
      return candidate;
    }
  }

  return `${base}${crypto.randomInt(10000, 99999)}`;
}
