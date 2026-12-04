import { Stack, Title } from '@mantine/core';
import { findAllWithKeyCounts } from '@/modules/organization/organization.repository';
import { OrganizationTable } from '@/widgets/OrganizationTable';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const organizations = await findAllWithKeyCounts();

  return (
    // 100dvh − header(60) − padding-top(16) − padding-bottom(16) = 92px
    // (AppShell padding="md" + header={{ height: 60 }})
    <div
      style={{
        height: 'calc(100dvh - 92px)',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
      }}
    >
      <Stack gap="lg" style={{ flex: 1, minHeight: 0 }}>
        <Title order={2}>Организации</Title>
        <OrganizationTable data={organizations} />
      </Stack>
    </div>
  );
}