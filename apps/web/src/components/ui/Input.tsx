'use client';

import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';
import { controlClass, useField } from './Field';

function useFieldProps(props: { id?: string; 'aria-describedby'?: string }) {
  const field = useField();
  if (!field) return {};
  return {
    id: props.id ?? field.id,
    'aria-invalid': field.invalid || undefined,
    'aria-describedby':
      [props['aria-describedby'], field.hintId, field.errorId].filter(Boolean).join(' ') ||
      undefined,
  };
}

export function Input({ className, ...props }: ComponentProps<'input'>) {
  const fieldProps = useFieldProps(props);
  return <input className={cn(controlClass, 'h-12', className)} {...props} {...fieldProps} />;
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  const fieldProps = useFieldProps(props);
  return (
    <textarea
      className={cn(controlClass, 'min-h-28 resize-y py-3 leading-relaxed', className)}
      {...props}
      {...fieldProps}
    />
  );
}
