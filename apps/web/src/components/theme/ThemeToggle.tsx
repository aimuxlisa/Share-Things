'use client';

import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useSyncExternalStore, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';

const OPTIONS: { value: 'system' | 'light' | 'dark'; label: string; Icon: LucideIcon }[] = [
  { value: 'system', label: 'Как в системе', Icon: Monitor },
  { value: 'light', label: 'Светлая тема', Icon: Sun },
  { value: 'dark', label: 'Тёмная тема', Icon: Moon },
];

const subscribeNoop = () => () => {};

/** Переключатель темы: Система / Светлая / Тёмная (D-28). */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  // До гидратации тема неизвестна — не подсвечиваем ни один вариант, чтобы не было рассинхрона.
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );

  const choose = (value: string, e: MouseEvent<HTMLButtonElement>) => {
    if (value === theme) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!document.startViewTransition || reduce) {
      setTheme(value);
      return;
    }
    const { clientX: x, clientY: y } = e;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const transition = document.startViewTransition(() => flushSync(() => setTheme(value)));
    void transition.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        {
          duration: 450,
          easing: 'cubic-bezier(.2,.8,.2,1)',
          pseudoElement: '::view-transition-new(root)',
        },
      );
    });
  };

  return (
    <div
      role="radiogroup"
      aria-label="Тема оформления"
      className="inline-flex items-center gap-1 rounded-full border border-line bg-surface p-1"
    >
      {OPTIONS.map(({ value, label, Icon }) => {
        const active = mounted && theme === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            title={label}
            data-theme-option={value}
            onClick={(e) => choose(value, e)}
            className={`grid size-9 place-items-center rounded-full transition-colors duration-150 ${
              active ? 'bg-accent text-on-accent' : 'text-muted hover:bg-surface-2 hover:text-text'
            }`}
          >
            <Icon size={18} strokeWidth={1.75} aria-hidden />
          </button>
        );
      })}
    </div>
  );
}
