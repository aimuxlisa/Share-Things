'use client';

import { Tooltip as T } from 'radix-ui';
import type { ReactNode } from 'react';

export function TooltipProvider({ children }: { children: ReactNode }) {
  return <T.Provider delayDuration={300}>{children}</T.Provider>;
}

export function Tooltip({ content, children }: { content: ReactNode; children: ReactNode }) {
  return (
    <T.Root>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content
          sideOffset={6}
          className="z-50 max-w-64 rounded-[10px] bg-text px-3 py-2 text-sm text-bg data-[state=delayed-open]:animate-[fade-in_150ms_var(--ease-out)]"
        >
          {content}
        </T.Content>
      </T.Portal>
    </T.Root>
  );
}
