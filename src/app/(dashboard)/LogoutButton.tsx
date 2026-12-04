'use client';

import { useTransition } from 'react';
import { Button } from '@mantine/core';
import { IconLogout } from '@tabler/icons-react';
import { logoutAction } from './actions';

export function LogoutButton() {
  const [pending, startTransition] = useTransition();

  return (
    <Button
      variant="subtle"
      size="xs"
      leftSection={<IconLogout size={14} />}
      loading={pending}
      onClick={() => startTransition(() => logoutAction())}
    >
      Выйти
    </Button>
  );
}
