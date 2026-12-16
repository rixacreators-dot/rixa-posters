import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getEnvConfigurationStatus } from '@/lib/env';

export async function GET() {
  const envStatus = getEnvConfigurationStatus();
  let dbConnected = false;
  let dbError = null;

  try {
    await prisma.$queryRaw`SELECT 1`;
    dbConnected = true;
  } catch (err) {
    dbError = err?.message || 'PostgreSQL connection failed.';
  }

  return NextResponse.json(
    {
      status: dbConnected ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      database: {
        configured: envStatus.database.configured,
        connected: dbConnected,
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
