import prisma from '@/lib/prisma';
import { getEnvConfigurationStatus } from '@/lib/env';
import AdminSettingsClient from './AdminSettingsClient';

export const dynamic = 'force-dynamic';

export default async function AdminSettingsPage() {
  const [schools, departments, configs] = await Promise.all([
    prisma.school.findMany({
      include: { _count: { select: { departments: true, requests: true } } },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    }),
    prisma.department.findMany({
      include: {
        school: { select: { id: true, name: true } },
        _count: { select: { requests: true } },
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    }),
    prisma.systemConfiguration.findMany(),
  ]);

  const configMap = Object.fromEntries(configs.map((c) => [c.key, c.value]));
  const envStatus = getEnvConfigurationStatus();

  return (
    <AdminSettingsClient
      initialSchools={JSON.parse(JSON.stringify(schools))}
      initialDepartments={JSON.parse(JSON.stringify(departments))}
      initialConfigs={JSON.parse(JSON.stringify(configMap))}
      envStatus={JSON.parse(JSON.stringify(envStatus))}
    />
  );
}
