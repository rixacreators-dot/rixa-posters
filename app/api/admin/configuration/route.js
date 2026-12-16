import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireApiAdmin } from '@/lib/auth-guards';
import { getEnvConfigurationStatus } from '@/lib/env';
import { testStorageConnection } from '@/lib/storage';

const configPatchSchema = z.object({
  key: z.string().trim().min(2).max(80),
  value: z.any(),
  description: z.string().trim().max(300).optional(),
});

export async function GET(request) {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const live = searchParams.get('live') === 'true';

  const [configs, envStatus] = await Promise.all([
    prisma.systemConfiguration.findMany({ orderBy: { key: 'asc' } }),
    Promise.resolve(getEnvConfigurationStatus()),
  ]);

  let diagnostics = null;
  if (live) {
    let dbConnected = false;
    let dbMessage = 'PostgreSQL connection failed.';
    try {
      await prisma.$queryRaw`SELECT 1`;
      dbConnected = true;
      dbMessage = 'PostgreSQL connected cleanly.';
    } catch (err) {
      dbMessage = err?.message || dbMessage;
    }

    const storageCheck = await testStorageConnection();
    diagnostics = {
      checkedAt: new Date().toISOString(),
      database: { connected: dbConnected, message: dbMessage },
      storage: storageCheck,
    };
  }

  return NextResponse.json({ configs, envStatus, diagnostics });
}

export async function PATCH(request) {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = configPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid configuration payload.' },
        { status: 400 }
      );
    }

    const config = await prisma.systemConfiguration.upsert({
      where: { key: parsed.data.key },
      update: {
        value: parsed.data.value,
        description: parsed.data.description,
      },
      create: {
        key: parsed.data.key,
        value: parsed.data.value,
        description: parsed.data.description,
      },
    });
    return NextResponse.json({ config });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to save configuration.' },
      { status: 500 }
    );
  }
}
