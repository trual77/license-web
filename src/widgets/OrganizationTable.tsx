'use client';

import { useMemo, useState, useTransition } from 'react';
import {
  Table,
  Button,
  Group,
  ActionIcon,
  TextInput,
  Alert,
  ScrollArea,
  UnstyledButton,
  Text,
  Center,
} from '@mantine/core';
import {
  IconTrash,
  IconPlus,
  IconAlertCircle,
  IconSelector,
  IconChevronUp,
  IconChevronDown,
} from '@tabler/icons-react';
import { useRouter } from 'next/navigation';
import {
  createOrganizationAction,
  deleteOrganizationsAction,
} from '@/app/(dashboard)/actions';
import type { OrganizationRow } from '@/modules/organization/organization.types';
import styles from './OrganizationTable.module.css';

// ─── Утилиты ──────────────────────────────────────────────────────────────

function formatDateRu(d: Date): string {
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${day}.${month}.${d.getFullYear()}`;
}

type SortKey =
  | 'name'
  | 'license'
  | 'maxKeys'
  | 'issuedKeys'
  | 'maxUsers'
  | 'expires';

type SortDir = 'asc' | 'desc' | null;

function compareOrg(a: OrganizationRow, b: OrganizationRow, key: SortKey): number {
  switch (key) {
    case 'name':
      return a.name.localeCompare(b.name, 'ru');
    case 'license':
      return a.license.localeCompare(b.license);
    case 'maxKeys':
      return a.maxKeys - b.maxKeys;
    case 'issuedKeys':
      return a.issuedKeys - b.issuedKeys;
    case 'maxUsers':
      return a.maxUsers - b.maxUsers;
    case 'expires': {
      // null (бессрочно) — в конец при asc, в начало при desc
      const av = a.licenseExpiresAt?.getTime() ?? Number.POSITIVE_INFINITY;
      const bv = b.licenseExpiresAt?.getTime() ?? Number.POSITIVE_INFINITY;
      return av - bv;
    }
  }
}

// ─── Заголовок колонки с сортировкой ──────────────────────────────────────

function SortableTh({
  label,
  sortKey,
  currentKey,
  currentDir,
  onSort,
  className,
}: {
  label: string;
  sortKey: SortKey;
  currentKey: SortKey;
  currentDir: SortDir;
  onSort: (key: SortKey) => void;
  className?: string;
}) {
  const active = currentKey === sortKey;
  const Icon = !active ? IconSelector : currentDir === 'asc' ? IconChevronUp : IconChevronDown;

  return (
    <Table.Th className={className}>
      <UnstyledButton
        onClick={() => onSort(sortKey)}
        style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 4 }}
      >
        <Text size="sm" fw={500} style={{ whiteSpace: 'normal', lineHeight: 1.2 }}>
          {label}
        </Text>
        <Icon size={14} style={{ opacity: active ? 1 : 0.4, flexShrink: 0 }} />
      </UnstyledButton>
    </Table.Th>
  );
}

// ─── Компонент ────────────────────────────────────────────────────────────

export function OrganizationTable({ data }: { data: OrganizationRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<number[]>([]);
  const [newRowName, setNewRowName] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [sortKey, setSortKey] = useState<SortKey>('name');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const sorted = useMemo(() => {
    if (!sortDir) return data;
    const copy = [...data];
    copy.sort((a, b) => {
      const r = compareOrg(a, b, sortKey);
      return sortDir === 'asc' ? r : -r;
    });
    return copy;
  }, [data, sortKey, sortDir]);

  const handleSort = (key: SortKey) => {
    if (key !== sortKey) {
      setSortKey(key);
      setSortDir('asc');
      return;
    }
    // asc → desc → none → asc
    if (sortDir === 'asc') setSortDir('desc');
    else if (sortDir === 'desc') setSortDir(null);
    else setSortDir('asc');
  };

  const toggleSelect = (id: number) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleAdd = () => {
    const name = newRowName.trim();
    if (!name) {
      setError('Название организации не может быть пустым');
      setIsAdding(false);
      setNewRowName('');
      return;
    }
    startTransition(async () => {
      const result = await createOrganizationAction(name);
      if (!result.success) {
        setError(result.error);
        setNewRowName('');
        setIsAdding(false);
      } else {
        setError(null);
        setNewRowName('');
        setIsAdding(false);
        router.refresh();
      }
    });
  };

  const handleDelete = () => {
    if (selected.length === 0) return;
    startTransition(async () => {
      await deleteOrganizationsAction(selected);
      setSelected([]);
      router.refresh();
    });
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        minHeight: 0,
      }}
    >
      {error && (
        <Alert
          color="red"
          icon={<IconAlertCircle size={16} />}
          variant="light"
          mb="sm"
          withCloseButton
          onClose={() => setError(null)}
          style={{ flexShrink: 0 }}
        >
          {error}
        </Alert>
      )}

      <ScrollArea style={{ flex: 1, minHeight: 0 }} type="auto" offsetScrollbars>
        <Table
          highlightOnHover
          stickyHeader
          className={styles.table}
        >
          <Table.Thead>
            <Table.Tr>
              <SortableTh
                label="Организация"
                sortKey="name"
                currentKey={sortKey}
                currentDir={sortDir}
                onSort={handleSort}
                className={`${styles['col-org']} ${styles['sticky-col']}`}
              />
              <SortableTh
                label="Лицензия"
                sortKey="license"
                currentKey={sortKey}
                currentDir={sortDir}
                onSort={handleSort}
                className={styles['col-license']}
              />
              <SortableTh
                label="Количество ключей"
                sortKey="maxKeys"
                currentKey={sortKey}
                currentDir={sortDir}
                onSort={handleSort}
                className={styles['col-max-keys']}
              />
              <SortableTh
                label="Выдано ключей"
                sortKey="issuedKeys"
                currentKey={sortKey}
                currentDir={sortDir}
                onSort={handleSort}
                className={styles['col-issued']}
              />
              <SortableTh
                label="Лимиты"
                sortKey="maxUsers"
                currentKey={sortKey}
                currentDir={sortDir}
                onSort={handleSort}
                className={styles['col-limits']}
              />
              <Table.Th className={styles['col-actions']}>Действия</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {sorted.map((org) => (
              <Table.Tr
                key={org.id}
                onClick={() => router.push(`/organizations/${org.id}`)}
                style={{ cursor: 'pointer' }}
              >
                <Table.Td
                  className={`${styles['col-org']} ${styles['sticky-col']}`}
                  title={org.name}
                >
                  {org.name}
                </Table.Td>
                <Table.Td
                  className={styles['col-license']}
                  ff="monospace"
                  title={org.license}
                >
                  {org.license}
                </Table.Td>
                <Table.Td className={styles['col-max-keys']}>{org.maxKeys}</Table.Td>
                <Table.Td className={styles['col-issued']}>{org.issuedKeys}</Table.Td>
                <Table.Td className={styles['col-limits']}>
                  <Text size="sm">Пользователи: {org.maxUsers}</Text>
                  <Text size="sm" c="dimmed">
                    Срок: {org.licenseExpiresAt ? formatDateRu(org.licenseExpiresAt) : 'бессрочно'}
                  </Text>
                </Table.Td>
                <Table.Td className={styles['col-actions']}>
                  <ActionIcon
                    variant={selected.includes(org.id) ? 'filled' : 'subtle'}
                    color={selected.includes(org.id) ? 'red' : 'gray'}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSelect(org.id);
                    }}
                    aria-label="Выбрать для удаления"
                  >
                    <IconTrash size={16} />
                  </ActionIcon>
                </Table.Td>
              </Table.Tr>
            ))}

            {isAdding && (
              <Table.Tr>
                <Table.Td className={`${styles['col-org']} ${styles['sticky-col']}`}>
                  <TextInput
                    autoFocus
                    value={newRowName}
                    onChange={(e) => setNewRowName(e.currentTarget.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAdd();
                      if (e.key === 'Escape') {
                        setIsAdding(false);
                        setNewRowName('');
                      }
                    }}
                    onBlur={() => {
                      if (!newRowName.trim()) {
                        setIsAdding(false);
                        setNewRowName('');
                      }
                    }}
                    placeholder="Название организации"
                    disabled={pending}
                    size="xs"
                  />
                </Table.Td>
                <Table.Td colSpan={5} />
              </Table.Tr>
            )}

            {sorted.length === 0 && !isAdding && (
              <Table.Tr>
                <Table.Td colSpan={6}>
                  <Center py="md">
                    <Text c="dimmed" size="sm">
                      Пока нет ни одной организации
                    </Text>
                  </Center>
                </Table.Td>
              </Table.Tr>
            )}
          </Table.Tbody>
        </Table>
      </ScrollArea>

      <Group
        mt="md"
        pt="md"
        style={{
          flexShrink: 0,
          borderTop: '1px solid var(--mantine-color-default-border)',
        }}
      >
        <Button
          leftSection={<IconPlus size={16} />}
          onClick={() => {
            setIsAdding(true);
            setError(null);
          }}
          disabled={isAdding || pending}
        >
          Добавить
        </Button>
        <Button
          color="red"
          onClick={handleDelete}
          disabled={selected.length === 0 || pending}
          loading={pending && selected.length > 0}
        >
          Удалить
        </Button>
      </Group>
    </div>
  );
}