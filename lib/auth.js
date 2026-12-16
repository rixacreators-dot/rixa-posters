import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import MicrosoftEntraID from 'next-auth/providers/microsoft-entra-id';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import {
  getMicrosoftClientId,
  getMicrosoftClientSecret,
  getMicrosoftIssuer,
  isMicrosoftAuthConfigured,
  isMicrosoftLoginEnabled,
  parseCsvList,
} from '@/lib/env';
import {
  extractMicrosoftIdentity,
  isMicrosoftEmailAllowed,
  normalizeEmail,
} from '@/lib/auth-policy';
import { normalizeUsername, verifyPassword } from '@/lib/password';
import { ensureAdminBootstrapOnce } from '@/lib/admin-bootstrap';
import { checkRateLimit } from '@/lib/rate-limit';

const credentialsLoginSchema = z.object({
  username: z.string().trim().min(1).max(120),
  password: z.string().min(1).max(200),
});

const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes

async function loadDbAuthPolicy() {
  try {
    const configs = await prisma.systemConfiguration.findMany({
      where: {
        key: { in: ['allowedEmailDomains', 'allowedEmails', 'defaultUserRole'] },
      },
    });
    const map = new Map(configs.map((c) => [c.key, c.value]));
    const rawRole = String(map.get('defaultUserRole') || 'STAFF').toUpperCase();
    const defaultRole = ['STAFF', 'HOD', 'DEAN'].includes(rawRole) ? rawRole : 'STAFF';
    return {
      dbDomains: Array.isArray(map.get('allowedEmailDomains')) ? map.get('allowedEmailDomains') : [],
      dbEmails: Array.isArray(map.get('allowedEmails')) ? map.get('allowedEmails') : [],
      defaultRole,
    };
  } catch {
    return { dbDomains: [], dbEmails: [], defaultRole: 'STAFF' };
  }
}

const providers = [
  Credentials({
    id: 'credentials',
    name: 'RIXA Credentials',
    credentials: {
      username: { label: 'Username', type: 'text' },
      password: { label: 'Password', type: 'password' },
    },
    async authorize(rawCredentials) {
      await ensureAdminBootstrapOnce(prisma);

      const parsed = credentialsLoginSchema.safeParse(rawCredentials);
      if (!parsed.success) {
        return null;
      }

      const rawIdentifier = parsed.data.username.trim().toLowerCase();
      const isEmailInput = rawIdentifier.includes('@');
      const username = isEmailInput ? '' : normalizeUsername(rawIdentifier);
      const password = parsed.data.password;
      if (!isEmailInput && !username) {
        return null;
      }

      const rateKey = isEmailInput ? rawIdentifier : username;
      const rl = checkRateLimit({
        key: `login:${rateKey}`,
        limit: 12,
        windowMs: 15 * 60 * 1000,
      });
      if (!rl.allowed) {
        return null;
      }

      const user = await prisma.user.findUnique({
        where: isEmailInput ? { email: rawIdentifier } : { username },
        include: {
          school: { select: { id: true, name: true } },
          department: { select: { id: true, name: true } },
        },
      });

      if (!user || !user.isActive || !user.passwordHash) {
        return null;
      }

      if (user.lockedUntil && user.lockedUntil > new Date()) {
        return null;
      }

      const passwordValid = await verifyPassword(password, user.passwordHash);
      if (!passwordValid) {
        const nextAttempts = (user.failedLoginAttempts || 0) + 1;
        const shouldLock = nextAttempts >= MAX_FAILED_LOGIN_ATTEMPTS;
        await prisma.user
          .update({
            where: { id: user.id },
            data: {
              failedLoginAttempts: nextAttempts,
              lockedUntil: shouldLock ? new Date(Date.now() + LOCKOUT_DURATION_MS) : null,
            },
          })
          .catch(() => {});
        return null;
      }

      await prisma.user
        .update({
          where: { id: user.id },
          data: {
            failedLoginAttempts: 0,
            lockedUntil: null,
            lastLoginAt: new Date(),
          },
        })
        .catch(() => {});

      return {
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        mustChangePassword: Boolean(user.mustChangePassword),
        isRixaDesigner: Boolean(user.isRixaDesigner),
        schoolId: user.schoolId || null,
        departmentId: user.departmentId || null,
        schoolName: user.school?.name || null,
        departmentName: user.department?.name || null,
      };
    },
  }),
];

// Keep Microsoft Entra ID integration ready behind ENABLE_MICROSOFT_AUTH feature flag
if (isMicrosoftLoginEnabled() && isMicrosoftAuthConfigured()) {
  providers.push(
    MicrosoftEntraID({
      clientId: getMicrosoftClientId(),
      clientSecret: getMicrosoftClientSecret(),
      issuer: getMicrosoftIssuer(),
      authorization: {
        params: {
          scope: 'openid profile email User.Read',
          prompt: 'select_account',
        },
      },
    })
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
  trustHost: true,
  session: {
    strategy: 'jwt',
    maxAge: 60 * 60 * 24 * 7, // 7 days
  },
  pages: {
    signIn: '/login',
    error: '/login',
  },
  providers,
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider === 'credentials') {
        return Boolean(user?.id);
      }

      if (!isMicrosoftLoginEnabled() || account?.provider !== 'microsoft-entra-id') {
        return '/login?error=AccessDenied';
      }

      const { email, name, microsoftOid } = extractMicrosoftIdentity({
        user,
        profile,
        account,
      });

      if (!email) {
        return '/login?error=MissingEmail';
      }

      const existingUser = await prisma.user.findUnique({
        where: { email },
        select: { id: true, isActive: true, role: true },
      });

      if (existingUser && !existingUser.isActive) {
        return '/login?error=AccountDisabled';
      }

      const policy = await loadDbAuthPolicy();
      const initialAdminEmail = normalizeEmail(process.env.INITIAL_ADMIN_EMAIL || '');

      if (existingUser?.role !== 'ADMIN') {
        const access = isMicrosoftEmailAllowed({
          email,
          envDomains: parseCsvList(process.env.ALLOWED_EMAIL_DOMAINS),
          envEmails: parseCsvList(process.env.ALLOWED_MICROSOFT_EMAILS),
          dbDomains: policy.dbDomains,
          dbEmails: policy.dbEmails,
          initialAdminEmail,
        });

        if (!access.allowed) {
          return '/login?error=DomainNotAllowed';
        }
      }

      const shouldGrantInitialAdmin = Boolean(initialAdminEmail && email === initialAdminEmail);

      await prisma.user.upsert({
        where: { email },
        update: {
          name,
          microsoftOid: microsoftOid || undefined,
          authProvider: 'microsoft-entra-id',
          lastLoginAt: new Date(),
          ...(shouldGrantInitialAdmin ? { role: 'ADMIN', isRixaDesigner: true } : {}),
        },
        create: {
          name,
          email,
          microsoftOid,
          authProvider: 'microsoft-entra-id',
          role: shouldGrantInitialAdmin ? 'ADMIN' : policy.defaultRole,
          isRixaDesigner: shouldGrantInitialAdmin,
          isActive: true,
          lastLoginAt: new Date(),
        },
      });

      return true;
    },

    async jwt({ token, user, account, profile }) {
      if (account?.provider === 'credentials' && user) {
        token.id = user.id;
        token.name = user.name;
        token.username = user.username || null;
        token.email = user.email || null;
        token.role = user.role;
        token.isActive = true;
        token.mustChangePassword = Boolean(user.mustChangePassword);
        token.isRixaDesigner = Boolean(user.isRixaDesigner);
        token.schoolId = user.schoolId || null;
        token.departmentId = user.departmentId || null;
        token.schoolName = user.schoolName || null;
        token.departmentName = user.departmentName || null;
        token.picture = null;
        return token;
      }

      if (account?.provider === 'microsoft-entra-id') {
        const { email } = extractMicrosoftIdentity({ user, profile, account });
        if (email) {
          const dbUser = await prisma.user.findUnique({
            where: { email },
            include: {
              school: { select: { id: true, name: true } },
              department: { select: { id: true, name: true } },
            },
          });
          if (dbUser) {
            token.id = dbUser.id;
            token.name = dbUser.name;
            token.username = dbUser.username || null;
            token.email = dbUser.email;
            token.role = dbUser.role;
            token.isActive = dbUser.isActive;
            token.mustChangePassword = Boolean(dbUser.mustChangePassword);
            token.isRixaDesigner = dbUser.isRixaDesigner;
            token.schoolId = dbUser.schoolId || null;
            token.departmentId = dbUser.departmentId || null;
            token.schoolName = dbUser.school?.name || null;
            token.departmentName = dbUser.department?.name || null;
            token.picture = null;
          }
        }
        return token;
      }

      if (token?.id) {
        const dbUser = await prisma.user
          .findUnique({
            where: { id: token.id },
            select: {
              role: true,
              isActive: true,
              mustChangePassword: true,
              isRixaDesigner: true,
              name: true,
              username: true,
              email: true,
              schoolId: true,
              departmentId: true,
              school: { select: { name: true } },
              department: { select: { name: true } },
            },
          })
          .catch(() => null);

        if (!dbUser || !dbUser.isActive) {
          token.isActive = false;
        } else {
          token.role = dbUser.role;
          token.isActive = true;
          token.mustChangePassword = Boolean(dbUser.mustChangePassword);
          token.isRixaDesigner = dbUser.isRixaDesigner;
          token.name = dbUser.name;
          token.username = dbUser.username || null;
          token.email = dbUser.email || null;
          token.schoolId = dbUser.schoolId || null;
          token.departmentId = dbUser.departmentId || null;
          token.schoolName = dbUser.school?.name || null;
          token.departmentName = dbUser.department?.name || null;
        }
      }
      return token;
    },

    async session({ session, token }) {
      if (session.user && token && token.isActive !== false) {
        session.user.id = token.id;
        session.user.name = token.name;
        session.user.username = token.username || null;
        session.user.email = token.email || null;
        session.user.role = token.role;
        session.user.mustChangePassword = Boolean(token.mustChangePassword);
        session.user.isRixaDesigner = Boolean(token.isRixaDesigner);
        session.user.schoolId = token.schoolId || null;
        session.user.departmentId = token.departmentId || null;
        session.user.schoolName = token.schoolName || null;
        session.user.departmentName = token.departmentName || null;
      } else {
        session.user = null;
      }
      return session;
    },
  },
});
