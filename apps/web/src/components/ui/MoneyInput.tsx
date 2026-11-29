'use client';

import type { ComponentProps } from 'react';
import { Input } from './Input';

type Props = Omit<ComponentProps<typeof Input>, 'value' | 'onChange' | 'type'> & {
  /** Копейки (D-18); null — поле пустое. */
  value: number | null | undefined;
  onChange: (kopecks: number | null) => void;
};

const fmt = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });

/** Ввод суммы в сумах: пробелы между разрядами, в форму уходят целые копейки. */
export function MoneyInput({ value, onChange, ...props }: Props) {
  return (
    <div className="relative">
      <Input
        inputMode="numeric"
        autoComplete="off"
        value={value == null ? '' : fmt.format(Math.round(value / 100))}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 9);
          onChange(digits ? Number(digits) * 100 : null);
        }}
        className="pr-10 font-mono"
        {...props}
      />
      <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-muted">
        сум
      </span>
    </div>
  );
}
