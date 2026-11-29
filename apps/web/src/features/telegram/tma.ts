/** Минимальные типы Telegram WebApp, которые использует проект. https://core.telegram.org/bots/webapps */
type Inset = { top: number; bottom: number; left: number; right: number };
type BottomButton = {
  setParams: (p: { text?: string; is_active?: boolean; is_visible?: boolean }) => void;
  onClick: (cb: () => void) => void;
  offClick: (cb: () => void) => void;
  showProgress: (leaveActive?: boolean) => void;
  hideProgress: () => void;
  hide: () => void;
};
export type WebApp = {
  initData: string;
  initDataUnsafe: { start_param?: string };
  platform: string;
  colorScheme: 'light' | 'dark';
  safeAreaInset?: Inset;
  contentSafeAreaInset?: Inset;
  ready: () => void;
  expand: () => void;
  disableVerticalSwipes?: () => void;
  setHeaderColor: (c: string) => void;
  setBackgroundColor: (c: string) => void;
  setBottomBarColor?: (c: string) => void;
  onEvent: (e: string, cb: () => void) => void;
  offEvent: (e: string, cb: () => void) => void;
  MainButton: BottomButton;
  BackButton: { show: () => void; hide: () => void } & Pick<BottomButton, 'onClick' | 'offClick'>;
  HapticFeedback: {
    impactOccurred: (s: 'light' | 'medium') => void;
    notificationOccurred: (t: 'success' | 'error' | 'warning') => void;
  };
};

/** WebApp только если страница открыта внутри Telegram (initData не пустой). */
export function getWebApp(): WebApp | null {
  if (typeof window === 'undefined') return null;
  const w = (window as { Telegram?: { WebApp?: WebApp } }).Telegram?.WebApp;
  return w?.initData ? w : null;
}

export function haptic(kind: 'success' | 'error' | 'warning' | 'light') {
  const h = getWebApp()?.HapticFeedback;
  if (!h) return;
  if (kind === 'light') h.impactOccurred('light');
  else h.notificationOccurred(kind);
}

/** startapp=item_<id> | booking_<id> → путь сайта (AC-11). */
export function startParamPath(param: string | undefined): string | null {
  const m = /^(item|booking)_([a-z0-9]{10,40})$/i.exec(param ?? '');
  if (!m) return null;
  return m[1] === 'item' ? `/items/${m[2]}` : `/bookings/${m[2]}`;
}

/**
 * Слабое устройство (TASKS 12.6): Telegram Android дописывает класс производительности
 * в User-Agent («…; LOW)»), для остальных — по числу ядер и памяти.
 */
export function isLowEnd(): boolean {
  const n = navigator as Navigator & { deviceMemory?: number };
  return (
    /\bLOW\)?$/.test(navigator.userAgent) ||
    (n.hardwareConcurrency ?? 8) <= 4 ||
    (n.deviceMemory ?? 8) <= 2
  );
}
