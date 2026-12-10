import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth-guards';
import { getAvailableProviders, testAllProviders } from '@/lib/ai/provider-manager';
import { getEnvConfigurationStatus } from '@/lib/env';
import { testCloudinaryConnection } from '@/lib/cloudinary';
import prisma from '@/lib/prisma';

export async function GET(request) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const runLiveTest = searchParams.get('live') === 'true';

  const envStatus = getEnvConfigurationStatus();
  const providers = getAvailableProviders();

  if (!runLiveTest) {
    return NextResponse.json({
      envStatus,
      providers,
      liveTested: false,
    });
  }

  if (user.role !== 'ADMIN') {
    return NextResponse.json(
      { error: 'Only Admin (RIXA) can trigger live system connectivity tests.' },
      { status: 403 }
    );
  }

  let dbResult = { configured: envStatus.database.configured, connected: false, message: '' };
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbResult = { configured: true, connected: true, message: 'Connected to PostgreSQL' };
  } catch (err) {
    dbResult = {
      configured: envStatus.database.configured,
      connected: false,
      message: err?.message || 'PostgreSQL connection failed.',
    };
  }

  const [aiResults, cloudinaryResult] = await Promise.all([
    testAllProviders(),
    testCloudinaryConnection(),
  ]);

  return NextResponse.json({
    liveTested: true,
    checkedAt: new Date().toISOString(),
    database: dbResult,
    ai: aiResults,
    cloudinary: cloudinaryResult,
    auth: envStatus.auth,
  });
}
