import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/modules/auth/session';
import { LoginForm } from './LoginForm';

// Форма входа не должна кэшироваться
export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  // Если пользователь уже вошёл — редирект на дашборд
  const user = await getCurrentUser();
  if (user) {
    redirect('/');
  }

  return <LoginForm />;
}
