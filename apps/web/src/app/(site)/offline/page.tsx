import { WifiOff } from 'lucide-react';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Нет сети', robots: { index: false } };

/** Страница без сети (TASKS 19.4): её отдаёт service worker, когда сеть недоступна. */
export default function OfflinePage() {
  return (
    <div className="mx-auto grid max-w-md justify-items-center gap-4 py-24 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-accent-soft text-accent-text">
        <WifiOff size={26} aria-hidden />
      </span>
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Нет подключения</h1>
      <p className="text-muted">
        Проверьте интернет и обновите страницу. Открытые ранее страницы снова загрузятся, как только
        сеть вернётся.
      </p>
    </div>
  );
}
