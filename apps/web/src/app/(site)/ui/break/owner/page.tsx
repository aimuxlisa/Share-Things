import { notFound } from 'next/navigation';
import { BreakOwner } from './BreakOwner';

/** Тестовый экран break-ui (TASKS 15.8): экстремальные данные кабинета владельца. Только вне production. */
export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <BreakOwner />;
}
