import { Container, Title, Text, Button } from '@mantine/core';
import Link from 'next/link';

export default function NotFound() {
  return (
    <Container size="sm" py="xl">
      <Title order={2}>Не найдено</Title>
      <Text c="dimmed" mt="xs">
        Организация не существует или была удалена.
      </Text>
      <Button component={Link} href="/" mt="md" variant="light">
        Вернуться к списку
      </Button>
    </Container>
  );
}
