'use client';

import { House, LayoutGrid, MessageCircle, Plus, UserRound, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';

const TABS: { href: string; label: string; Icon: LucideIcon; primary?: boolean }[] = [
  { href: '/', label: 'Главная', Icon: House },
  { href: '/catalog', label: 'Каталог', Icon: LayoutGrid },
  { href: '/items/new', label: 'Сдать', Icon: Plus, primary: true },
  { href: '/chat', label: 'Чаты', Icon: MessageCircle },
  { href: '/me', label: 'Профиль', Icon: UserRound },
];

/** Нижняя панель на телефоне (до 768 px). */
export function MobileTabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Навигация"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-[color-mix(in_srgb,var(--bg)_92%,transparent)] pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <ul className="mx-auto grid h-16 max-w-md grid-cols-5">
        {TABS.map(({ href, label, Icon, primary }) => {
          const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
          return (
            <li key={href} className="grid">
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'grid place-items-center content-center gap-0.5 text-[11px] font-medium',
                  active ? 'text-text' : 'text-muted',
                )}
              >
                <span
                  className={cn(
                    'grid place-items-center rounded-full',
                    primary ? 'size-10 bg-accent text-on-accent' : 'size-7',
                    active && !primary && 'bg-accent-soft text-accent-text',
                  )}
                >
                  <Icon size={primary ? 22 : 20} strokeWidth={1.75} aria-hidden />
                </span>
                <span className={primary ? 'sr-only' : undefined}>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
