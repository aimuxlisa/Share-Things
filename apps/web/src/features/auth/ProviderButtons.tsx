'use client';

import { useTheme } from 'next-themes';
import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

type GoogleId = {
  initialize: (o: {
    client_id: string;
    callback: (r: { credential: string }) => void;
    ux_mode?: 'popup';
  }) => void;
  renderButton: (el: HTMLElement, o: Record<string, string | number>) => void;
};

declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

function NotConfigured({ name, envVar }: { name: string; envVar: string }) {
  return (
    <div className="flex h-11 items-center justify-center rounded-full border border-dashed border-line px-4 text-center text-sm text-muted">
      {name}: задайте {envVar} в .env
    </div>
  );
}

/** Кнопка Google Identity Services: отдаёт ID-токен (credential), проверяет его API. */
export function GoogleButton({ onCredential }: { onCredential: (credential: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const { resolvedTheme } = useTheme();
  const cb = useRef(onCredential);
  useEffect(() => {
    cb.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    if (!ready || !GOOGLE_CLIENT_ID || !ref.current || !window.google) return;
    window.google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: (r) => cb.current(r.credential),
      ux_mode: 'popup',
    });
    ref.current.innerHTML = '';
    window.google.accounts.id.renderButton(ref.current, {
      type: 'standard',
      shape: 'pill',
      size: 'large',
      text: 'continue_with',
      locale: 'ru',
      theme: resolvedTheme === 'dark' ? 'filled_black' : 'outline',
      width: Math.min(ref.current.offsetWidth || 360, 400),
    });
  }, [ready, resolvedTheme]);

  if (!GOOGLE_CLIENT_ID) {
    return <NotConfigured name="Google" envVar="NEXT_PUBLIC_GOOGLE_CLIENT_ID" />;
  }
  return (
    <>
      <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
        onReady={() => setReady(true)}
      />
      {/* color-scheme: light — иначе в тёмной теме браузер заливает фон iframe Google белым. */}
      <div ref={ref} className="flex min-h-11 w-full justify-center [color-scheme:light]" />
    </>
  );
}
