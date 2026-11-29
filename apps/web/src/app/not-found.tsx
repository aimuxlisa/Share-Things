import Link from 'next/link';
import { Logo } from '@/components/layout/Logo';
import { Button } from '@/components/ui/Button';

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-3xl content-center gap-8 px-5 py-16">
      <Logo />
      <p className="font-display text-[clamp(5rem,22vw,12rem)] leading-none font-extrabold tracking-tight">
        4
        <span className="inline-block -rotate-6 rounded-[0.12em] bg-accent px-[0.08em] text-on-accent">
          0
        </span>
        4
      </p>
      <div>
        <h1 className="font-display text-2xl font-bold">Этой страницы пока нет</h1>
        <p className="mt-2 max-w-md text-muted">
          Возможно, раздел ещё в разработке или ссылка устарела. Вернитесь на главную или поищите
          вещь в каталоге.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/">На главную</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/catalog">Каталог</Link>
        </Button>
      </div>
    </main>
  );
}
