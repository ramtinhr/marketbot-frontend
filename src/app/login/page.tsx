import { ThemedPage } from '@/components/themed-page';
import './auth-theme.css';
import { Suspense } from 'react';
import { Login } from '@/features/auth/login';
export const metadata = { title: 'ورود به حساب' };
export default function Page() {
  return (
    <ThemedPage>
      <Suspense>
        <Login />
      </Suspense>
    </ThemedPage>
  );
}
