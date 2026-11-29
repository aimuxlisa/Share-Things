'use client';

import { Check } from 'lucide-react';
import { Checkbox as C, Switch as Sw } from 'radix-ui';
import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

type ToggleProps = {
  label: ReactNode;
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
};

export function Checkbox({ label, onCheckedChange, className, ...props }: ToggleProps) {
  const id = useId();
  return (
    <div className={cn('flex items-start gap-3', className)}>
      <C.Root
        id={id}
        onCheckedChange={(v) => onCheckedChange?.(v === true)}
        className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border border-line bg-surface-2 transition-colors duration-150 data-[state=checked]:border-accent data-[state=checked]:bg-accent"
        {...props}
      >
        <C.Indicator>
          <Check size={14} strokeWidth={3} className="text-on-accent" aria-hidden />
        </C.Indicator>
      </C.Root>
      <label htmlFor={id} className="min-w-0 text-[15px] leading-snug wrap-anywhere">
        {label}
      </label>
    </div>
  );
}

export function Switch({ label, className, ...props }: ToggleProps) {
  const id = useId();
  return (
    <div className={cn('flex items-center justify-between gap-4', className)}>
      <label htmlFor={id} className="min-w-0 text-[15px] wrap-anywhere">
        {label}
      </label>
      <Sw.Root
        id={id}
        className="relative h-7 w-12 shrink-0 rounded-full border border-line bg-surface-2 transition-colors duration-200 data-[state=checked]:border-accent data-[state=checked]:bg-accent"
        {...props}
      >
        <Sw.Thumb className="block size-5 translate-x-[3px] rounded-full bg-text transition-transform duration-200 ease-[var(--ease-out)] data-[state=checked]:translate-x-[23px] data-[state=checked]:bg-on-accent" />
      </Sw.Root>
    </div>
  );
}
