import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthScreen } from './AuthScreen';

export const metadata: Metadata = { title: 'Вход', robots: { index: false } };

export default function AuthPage() {
  // useSearchParams внутри требует Suspense при статической сборке.
  return (
    <Suspense>
      <AuthScreen />
    </Suspense>
  );
}
