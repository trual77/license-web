import { redirect } from 'next/navigation';
import {
  AppShell,
  AppShellHeader,
  AppShellMain,
  Group,
  Title,
  Text,
  Container,
} from '@mantine/core';
import { getCurrentUser } from '@/modules/auth/session';
import { LogoutButton } from './LogoutButton';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  return (
    <AppShell header={{ height: 60 }} padding="md">
      {/* Было: <AppShell.Header> */}
      <AppShellHeader>
        <Group h="100%" px="md" justify="space-between">
          <Title order={4}>Система лицензий</Title>
          <Group gap="md">
            <Text size="sm" c="dimmed">
              {user.username}
            </Text>
            <LogoutButton />
          </Group>
        </Group>
      </AppShellHeader>

      {/* Было: <AppShell.Main> */}
      <AppShellMain>
        <Container size="xl" px={0}>
          {children}
        </Container>
      </AppShellMain>
    </AppShell>
  );
}