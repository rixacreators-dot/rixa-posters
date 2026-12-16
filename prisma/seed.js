const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');

const envLocalPath = path.join(process.cwd(), '.env.local');
if (!process.env.DATABASE_URL && fs.existsSync(envLocalPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envLocalPath);
}

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding RIXA Posters Request Portal database...');

  const { ensureAdminBootstrap } = await import('../lib/admin-bootstrap.js');
  const bootstrapResult = await ensureAdminBootstrap(prisma);

  if (bootstrapResult.bootstrapped) {
    console.log(
      `Admin bootstrap (${bootstrapResult.mode}): username "${bootstrapResult.admin?.username}" ready.`
    );
  } else {
    const adminEmail = (process.env.INITIAL_ADMIN_EMAIL || 'admin@rixa.edu').trim().toLowerCase();
    const adminName = (process.env.INITIAL_ADMIN_NAME || 'RIXA Administrator').trim();

    const existingAdmin = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
    if (!existingAdmin) {
      await prisma.user.create({
        data: {
          name: adminName,
          email: adminEmail,
          role: 'ADMIN',
          isActive: true,
          isRixaDesigner: true,
          authProvider: 'credentials',
        },
      });
      console.log(`Created initial ADMIN record (${adminEmail}). Set ADMIN_BOOTSTRAP_USERNAME & ADMIN_BOOTSTRAP_PASSWORD to initialize login credentials.`);
    } else {
      console.log(`Preserved existing ADMIN record (${existingAdmin.username || existingAdmin.email || existingAdmin.id}).`);
    }
  }

  const adminEmail = (process.env.INITIAL_ADMIN_EMAIL || 'admin@rixa.edu').trim().toLowerCase();
  const defaultConfigs = [
    {
      key: 'allowedEmailDomains',
      value: [],
      description: 'Optional list of approved Microsoft 365 email domains when Microsoft login is enabled.',
    },
    {
      key: 'allowedEmails',
      value: [],
      description: 'Optional explicit allowlist of approved Microsoft email addresses.',
    },
    {
      key: 'defaultUserRole',
      value: 'STAFF',
      description: 'Default role assigned to newly authenticated users.',
    },
    {
      key: 'portalSettings',
      value: {
        institutionName: 'RIXA Design Office',
        supportEmail: adminEmail,
        emailNotificationsEnabled: true,
        maxAttachmentSizeMb: 15,
        maxDeliverableSizeMb: 25,
      },
      description: 'General RIXA Posters portal settings.',
    },
  ];

  for (const cfg of defaultConfigs) {
    await prisma.systemConfiguration.upsert({
      where: { key: cfg.key },
      update: {},
      create: cfg,
    });
  }

  console.log('Seed complete.');
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
