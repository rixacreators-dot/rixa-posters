import { hashPassword, normalizeUsername } from './password.js';

const globalForBootstrap = globalThis;

/**
 * One-time safe admin bootstrap using ADMIN_BOOTSTRAP_USERNAME / ADMIN_BOOTSTRAP_PASSWORD
 * (falling back to INITIAL_ADMIN_EMAIL / INITIAL_ADMIN_PASSWORD if bootstrap vars are unset).
 * Never overwrites an existing admin's passwordHash if credentials already exist, and never creates
 * duplicate administrator accounts when an ADMIN record is already present.
 */
export async function ensureAdminBootstrap(prismaClient) {
  const rawUsername = process.env.ADMIN_BOOTSTRAP_USERNAME || 'rixa.admin';
  const rawPassword =
    process.env.ADMIN_BOOTSTRAP_PASSWORD || process.env.INITIAL_ADMIN_PASSWORD || '';
  const username = normalizeUsername(rawUsername);

  if (!username || !rawPassword || rawPassword.length < 8) {
    return { bootstrapped: false, reason: 'Bootstrap environment variables not configured.' };
  }

  try {
    // If any ADMIN already has both username and passwordHash, do not overwrite anything.
    const configuredAdmin = await prismaClient.user.findFirst({
      where: {
        role: 'ADMIN',
        username: { not: null },
        passwordHash: { not: null },
      },
      select: { id: true, username: true },
    });

    if (configuredAdmin) {
      return { bootstrapped: false, reason: 'Admin credentials already configured.' };
    }

    const passwordHash = await hashPassword(rawPassword);
    const adminEmail = (process.env.INITIAL_ADMIN_EMAIL || 'admin@rixa.edu').trim().toLowerCase();
    const adminName = (process.env.INITIAL_ADMIN_NAME || 'RIXA Administrator').trim();

    // Reuse existing ADMIN record (e.g. seeded initial admin) before creating a new row
    const existingAdmin =
      (await prismaClient.user.findUnique({ where: { email: adminEmail } })) ||
      (await prismaClient.user.findFirst({ where: { role: 'ADMIN' } }));

    if (existingAdmin) {
      const updated = await prismaClient.user.update({
        where: { id: existingAdmin.id },
        data: {
          username: existingAdmin.username || username,
          passwordHash: existingAdmin.passwordHash || passwordHash,
          role: 'ADMIN',
          isActive: true,
          isRixaDesigner: true,
          mustChangePassword: false,
          passwordUpdatedAt: existingAdmin.passwordUpdatedAt || new Date(),
        },
        select: { id: true, username: true, email: true },
      });
      return { bootstrapped: true, mode: 'updated_existing_admin', admin: updated };
    }

    const created = await prismaClient.user.create({
      data: {
        name: adminName,
        username,
        email: adminEmail,
        passwordHash,
        mustChangePassword: false,
        passwordUpdatedAt: new Date(),
        authProvider: 'credentials',
        role: 'ADMIN',
        isActive: true,
        isRixaDesigner: true,
      },
      select: { id: true, username: true, email: true },
    });
    return { bootstrapped: true, mode: 'created_admin', admin: created };
  } catch (err) {
    console.warn('[RIXA Bootstrap] Admin bootstrap skipped:', err?.message || err);
    return { bootstrapped: false, reason: err?.message || 'Bootstrap failed.' };
  }
}

export function ensureAdminBootstrapOnce(prismaClient) {
  if (!globalForBootstrap.__rixaAdminBootstrapPromise) {
    globalForBootstrap.__rixaAdminBootstrapPromise = ensureAdminBootstrap(prismaClient).catch(
      () => ({ bootstrapped: false })
    );
  }
  return globalForBootstrap.__rixaAdminBootstrapPromise;
}
