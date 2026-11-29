import { notFound } from 'next/navigation';
import { BreakRenter } from './BreakRenter';

/** Тестовый экран break-ui (TASKS 15.8): экстремальные данные кабинета арендатора. Только вне production. */
export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <BreakRenter />;
}
