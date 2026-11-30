import { Plus } from 'lucide-react';
import Link from 'next/link';
import { ThemeToggle } from '../theme/ThemeToggle';
import { Button } from '../ui/Button';
import { HeaderSearch } from './HeaderSearch';
import { Logo } from './Logo';
import { NotificationBell } from './NotificationBell';
import { UserMenu } from './UserMenu';

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-[color-mix(in_srgb,var(--bg)_86%,transparent)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1760px] items-center gap-4 px-5 sm:px-8">
        <Logo />

        <HeaderSearch />

        <nav aria-label="Основное меню" className="ml-auto flex items-center gap-2 md:ml-0">
          <Link
            href="/catalog"
            className="hidden rounded-full px-3 py-2 text-[15px] font-medium hover:bg-surface-2 lg:inline-block"
          >
            Каталог
          </Link>
          <Link
            href="/premium"
            className="hidden rounded-full px-3 py-2 text-[15px] font-medium hover:bg-surface-2 lg:inline-block"
          >
            Premium
          </Link>
          {/* На телефоне переключатель темы в футере: в шапке не хватает ширины. */}
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>
          <Button
            asChild
            variant="secondary"
            size="sm"
            className="hidden md:inline-flex"
            data-magnetic
          >
            <Link href="/items/new">
              <Plus size={16} aria-hidden /> Сдать вещь
            </Link>
          </Button>
          <NotificationBell />
          <UserMenu />
        </nav>
      </div>
    </header>
  );
}
