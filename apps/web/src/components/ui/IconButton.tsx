import type { ComponentProps } from 'react';
import { Button } from './Button';

type IconButtonProps = Omit<ComponentProps<typeof Button>, 'size' | 'aria-label'> & {
  /** Обязательная подпись для скринридеров: у кнопки нет видимого текста. */
  label: string;
};

export function IconButton({ label, variant = 'ghost', title, ...props }: IconButtonProps) {
  return (
    <Button size="icon" variant={variant} aria-label={label} title={title ?? label} {...props} />
  );
}
