'use client';

import {
  Crown,
  ShieldCheck,
  CalendarDays,
  CreditCard,
  Heart,
  LogOut,
  Package,
  Settings,
  UserRound,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { DropdownMenu as M } from 'radix-ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { Button } from '../ui/Button';
import { Avatar, Skeleton } from '../ui/Display';

const itemClass =
  'flex h-10 cursor-pointer items-center gap-2.5 rounded-[10px] px-3 text-[15px] outline-none select-none data-highlighted:bg-surface-2';

/** Шапка: «Войти» для гостя, аватар с меню для вошедшего. */
export function UserMenu() {
  const { status, user, logout } = useAuth();
  const router = useRouter();

  if (status === 'loading') return <Skeleton className="size-9 rounded-full" />;
  if (!user) {
    return (
      <Button asChild size="sm">
        <Link href="/auth">Войти</Link>
      </Button>
    );
  }

  return (
    <M.Root>
      <M.Trigger
        aria-label={`Меню пользователя ${user.name}`}
        className="rounded-full outline-offset-2"
      >
        <Avatar name={user.name} src={user.avatarUrl ?? undefined} />
      </M.Trigger>
      <M.Portal>
        <M.Content
          align="end"
          sideOffset={8}
          className="z-50 min-w-56 rounded-[var(--radius-ctl)] border border-line bg-surface p-1 shadow-[0_16px_40px_-12px_rgb(0_0_0/0.35)]"
        >
          <div className="px-3 py-2">
            <p className="truncate font-semibold">{user.name}</p>
            {user.email && <p className="truncate text-sm text-muted">{user.email}</p>}
          </div>
          <M.Separator className="my-1 h-px bg-line" />
          <M.Item asChild className={itemClass}>
            <Link href={`/u/${user.id}`}>
              <UserRound size={17} aria-hidden /> Мой профиль
            </Link>
          </M.Item>
          <M.Item asChild className={itemClass}>
            <Link href="/bookings">
              <CalendarDays size={17} aria-hidden /> Брони
            </Link>
          </M.Item>
          <M.Item asChild className={itemClass}>
            <Link href="/payments">
              <CreditCard size={17} aria-hidden /> Платежи
            </Link>
          </M.Item>
          <M.Item asChild className={itemClass}>
            <Link href="/favorites">
              <Heart size={17} aria-hidden /> Избранное
            </Link>
          </M.Item>
          <M.Item asChild className={itemClass}>
            <Link href="/owner/items">
              <Package size={17} aria-hidden /> Мои объявления
            </Link>
          </M.Item>
          <M.Item asChild className={itemClass}>
            <Link href="/premium">
              <Crown size={17} aria-hidden /> Premium
            </Link>
          </M.Item>
          <M.Item asChild className={itemClass}>
            <Link href="/settings">
              <Settings size={17} aria-hidden /> Настройки
            </Link>
          </M.Item>
          {user?.role === 'admin' && (
            <M.Item asChild className={itemClass}>
              <Link href="/admin">
                <ShieldCheck size={17} aria-hidden /> Админ-панель
              </Link>
            </M.Item>
          )}
          <M.Separator className="my-1 h-px bg-line" />
          <M.Item
            className={`${itemClass} text-danger`}
            onSelect={async () => {
              await logout();
              router.push('/');
            }}
          >
            <LogOut size={17} aria-hidden /> Выйти
          </M.Item>
        </M.Content>
      </M.Portal>
    </M.Root>
  );
}
