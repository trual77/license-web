import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Stack, Title, Text, Group, Anchor, Badge } from '@mantine/core';
import { IconArrowLeft } from '@tabler/icons-react';
import { eq, asc } from 'drizzle-orm';
import { db } from '@/shared/db';
import { organizations, keys } from '@/entities/schema';
import { KeyList } from '@/widgets/KeyList';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function OrganizationPage({ params }: PageProps) {
  const { id } = await params;
  const orgId = Number(id);

  if (!Number.isInteger(orgId) || orgId <= 0) {
    notFound();
  }

  // Два отдельных запроса — проще типизировать, чем через relational query.
  const org = await db
    .select()
    .from(organizations)
    .where(eq(organizations.id, orgId))
    .get();

  if (!org) {
    notFound();
  }

  const orgKeys = await db
    .select({
      id: keys.id,
      keyValue: keys.keyValue,
      blocked: keys.blocked,
    })
    .from(keys)
    .where(eq(keys.organizationId, orgId))
    .orderBy(asc(keys.id));

  return (
    <Stack gap="lg">
      <Anchor component={Link} href="/" size="sm">
        <Group gap={4}>
          <IconArrowLeft size={14} />
          <span>К списку организаций</span>
        </Group>
      </Anchor>

      <Stack gap={4}>
        <Title order={2}>{org.name}</Title>
        <Group gap="xs">
          <Text size="sm" c="dimmed">
            Лицензия:
          </Text>
          <Badge variant="light" ff="monospace">
            {org.license}
          </Badge>
        </Group>
      </Stack>
      <KeyList
        orgId={org.id}
        maxKeys={org.maxKeys}
        maxUsers={org.maxUsers}
        licenseExpiresAt={org.licenseExpiresAt}   // ← новое
        keys={orgKeys}
      />
    </Stack>
  );
}
