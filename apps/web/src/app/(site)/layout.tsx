import type { ReactNode } from 'react';
import { Cursor } from '@/components/motion/Cursor';
import { ScrollProgress } from '@/components/motion/ScrollProgress';
import { Preloader } from '@/components/motion/Preloader';
import { PageTransitions } from '@/components/motion/PageTransitions';
import { SmoothScroll } from '@/components/motion/SmoothScroll';
import { AssistantButton } from '@/components/layout/AssistantButton';
import { MobileTabBar } from '@/components/layout/MobileTabBar';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Preloader />
      <ScrollProgress />
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-accent px-4 py-2 text-on-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        К содержимому
      </a>
      <SiteHeader />
      <main id="main" className="mx-auto w-full max-w-7xl px-5 sm:px-8">
        {children}
      </main>
      <SiteFooter />
      <AssistantButton />
      <MobileTabBar />
      <SmoothScroll />
      <Cursor />
      <PageTransitions />
    </>
  );
}
