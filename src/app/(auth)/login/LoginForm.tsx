'use client';

import { useActionState } from 'react';
import {
  Paper,
  TextInput,
  PasswordInput,
  Button,
  Title,
  Alert,
  Stack,
  Center,
} from '@mantine/core';
import { IconAlertCircle } from '@tabler/icons-react';
import { loginAction, type LoginState } from './actions';

const initialState: LoginState = { error: null };

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, initialState);

  return (
    <Center h="100vh">
      <Paper withBorder shadow="md" p="xl" w={380} radius="md">
        <Title order={2} mb="lg">
          Вход в систему
        </Title>

        <form action={formAction}>
          <Stack gap="md">
            <TextInput
              label="Логин"
              name="username"
              placeholder="Введите логин"
              required
              autoComplete="username"
              autoFocus
            />
            <PasswordInput
              label="Пароль"
              name="password"
              placeholder="Введите пароль"
              required
              autoComplete="current-password"
            />

            {state.error && (
              <Alert color="red" icon={<IconAlertCircle size={16} />} variant="light">
                {state.error}
              </Alert>
            )}

            <Button type="submit" loading={pending} fullWidth>
              Войти
            </Button>
          </Stack>
        </form>
      </Paper>
    </Center>
  );
}
