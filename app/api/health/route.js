import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getEnvConfigurationStatus } from '@/lib/env';

export async function GET() {
  const envStatus = getEnvConfigurationStatus();
  let dbConnected = false;
  let schemaMigrated = false;
  let dbError = null;

  try {
    await prisma.$queryRaw`SELECT 1`;
    dbConnected = true;
    await prisma.user.findFirst({
      select: { id: true, username: true, mustChangePassword: true },
    });
    await prisma.posterRequest.count();
    schemaMigrated = true;
  } catch (err) {
    dbError = err?.message || 'PostgreSQL connection or schema check failed.';
  }

  return NextResponse.json(
    {
      status: dbConnected && schemaMigrated ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      database: {
        configured: envStatus.database.configured,
        connected: dbConnected,
        schemaMigrated,
        error: dbError,
      },
      services: {
        authSecretConfigured: envStatus.auth.secretConfigured,
        credentialsAuthEnabled: true,
        microsoftAuthEnabled: envStatus.auth.microsoftEnabled,
        microsoftEntraIdConfigured: envStatus.auth.microsoftConfigured,
        storageProvider: envStatus.storage.provider,
        storageConfigured: envStatus.storage.configured,
        emailNotificationsConfigured: envStatus.email.configured,
      },
    },
    { status: dbConnected ? 200 : 503 }
  );
}
