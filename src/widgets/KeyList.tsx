'use client';

import { useEffect, useState, useTransition } from 'react';
import {
  Table,
  ActionIcon,
  Button,
  NumberInput,
  Text,
  TextInput,
  Checkbox,
  Stack,
} from '@mantine/core';
import { IconTrash, IconPlus } from '@tabler/icons-react';
import { useRouter } from 'next/navigation';
import {
  updateMaxUsersAction,
  updateLicenseExpiryAction,
  addKeySlotAction,
  toggleKeyBlockedAction,
} from '@/app/(dashboard)/actions';

interface KeyItem {
  id: number;
  keyValue: string | null;
  blocked: boolean;
}

interface Props {
  orgId: number;
  maxKeys: number;
  maxUsers: number;
  licenseExpiresAt: Date | null;    // ← новое
  keys: KeyItem[];
}

function toDateInput(d: Date | null): string {
  return d ? d.toISOString().slice(0, 10) : '';
}

export function KeyList({
  orgId,
  maxKeys,
  maxUsers,
  licenseExpiresAt,
  keys,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  // Количество пользователей (как раньше)
  const [localMaxUsers, setLocalMaxUsers] = useState<number | string>(maxUsers);

  // Срок лицензии
  const [perpetual, setPerpetual] = useState<boolean>(licenseExpiresAt === null);
  const [expiresAtInput, setExpiresAtInput] = useState<string>(
    toDateInput(licenseExpiresAt)
  );

  // Синхронизация с сервером после router.refresh()
  useEffect(() => {
    setLocalMaxUsers(maxUsers);
  }, [maxUsers]);

  useEffect(() => {
    setPerpetual(licenseExpiresAt === null);
    setExpiresAtInput(toDateInput(licenseExpiresAt));
  }, [licenseExpiresAt]);

  const commitMaxUsers = () => {
    const n = Number(localMaxUsers);
    if (!Number.isInteger(n) || n < 1) {
      setLocalMaxUsers(maxUsers);
      return;
    }
    if (n === maxUsers) return;
    startTransition(async () => {
      await updateMaxUsersAction(orgId, n);
      router.refresh();
    });
  };

  const handlePerpetualChange = (checked: boolean) => {
    setPerpetual(checked);
    if (checked) {
      // «Бессрочно» — сразу сохраняем null и очищаем дату
      setExpiresAtInput('');
      startTransition(async () => {
        await updateLicenseExpiryAction(orgId, null);
        router.refresh();
      });
    }
    // Если сняли галку — ждём ввода даты (сохранится по blur)
  };

  const commitExpiresAt = () => {
    if (perpetual) return;
    if (!expiresAtInput) return;
    const parsed = new Date(expiresAtInput);
    if (Number.isNaN(parsed.getTime())) {
      setExpiresAtInput(toDateInput(licenseExpiresAt));
      return;
    }
    const current = toDateInput(licenseExpiresAt);
    if (expiresAtInput === current) return;

    startTransition(async () => {
      await updateLicenseExpiryAction(orgId, parsed);
      router.refresh();
    });
  };

  const handleAddKeySlot = () => {
    startTransition(async () => {
      await addKeySlotAction(orgId);
      router.refresh();
    });
  };

  const handleToggleBlocked = (keyId: number) => {
    startTransition(async () => {
      await toggleKeyBlockedAction(orgId, keyId);
      router.refresh();
    });
  };

  return (
    <>
      <Stack gap="sm" mb="lg">
        <NumberInput
          label="Количество пользователей"
          value={localMaxUsers}
          onChange={setLocalMaxUsers}
          onBlur={commitMaxUsers}
          min={1}
          allowDecimal={false}
          allowNegative={false}
          w={260}
        />

        <Stack gap={6}>
          <Checkbox
            label="Бессрочно"
            checked={perpetual}
            onChange={(e) => handlePerpetualChange(e.currentTarget.checked)}
          />
          <TextInput
            type="date"
            label="Срок лицензии"
            value={expiresAtInput}
            onChange={(e) => setExpiresAtInput(e.currentTarget.value)}
            onBlur={commitExpiresAt}
            disabled={perpetual}
            w={260}
            styles={
              perpetual
                ? { input: { opacity: 0.5, cursor: 'not-allowed' } }
                : undefined
            }
          />
        </Stack>
      </Stack>

      <Text size="sm" c="dimmed" mb="sm">
        Количество всего ключей: {maxKeys}
      </Text>

      <Table>
        <Table.Thead>
          <Table.Tr>
            <Table.Th style={{ width: '80%' }}>Ключ</Table.Th>
            <Table.Th>Действия</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {keys.map((key, index) => (
            <Table.Tr key={key.id} style={{ opacity: key.blocked ? 0.4 : 1 }}>
              <Table.Td>
                Ключ {index + 1}: {key.keyValue ?? '—'}
              </Table.Td>
              <Table.Td>
                <ActionIcon
                  variant={key.blocked ? 'filled' : 'subtle'}
                  color={key.blocked ? 'red' : 'gray'}
                  onClick={() => handleToggleBlocked(key.id)}
                  aria-label={key.blocked ? 'Разблокировать ключ' : 'Заблокировать ключ'}
                >
                  <IconTrash size={16} />
                </ActionIcon>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>

      <Button
        mt="md"
        leftSection={<IconPlus size={16} />}
        onClick={handleAddKeySlot}
        loading={pending}
      >
        Добавить
      </Button>
    </>
  );
}