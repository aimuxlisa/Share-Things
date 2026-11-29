'use client';

import { useEffect, useRef } from 'react';
import { getWebApp } from './tma';

type Options = { text: string; onClick: () => void; disabled?: boolean; loading?: boolean };

/**
 * Нижняя кнопка Telegram (TASKS 12.4). Возвращает true в Mini App —
 * тогда экран прячет свою кнопку, чтобы действие не дублировалось.
 */
export function useMainButton(opts: Options | null): boolean {
  const tg = getWebApp();
  const click = useRef(opts?.onClick);
  useEffect(() => {
    click.current = opts?.onClick;
  });

  const text = opts?.text;
  const disabled = !!opts?.disabled;
  const loading = !!opts?.loading;
  useEffect(() => {
    if (!tg || !text) return;
    const handler = () => click.current?.();
    tg.MainButton.setParams({ text, is_active: !disabled, is_visible: true });
    if (loading) tg.MainButton.showProgress(false);
    else tg.MainButton.hideProgress();
    tg.MainButton.onClick(handler);
    return () => {
      tg.MainButton.offClick(handler);
      tg.MainButton.hide();
    };
  }, [tg, text, disabled, loading]);

  return !!tg && !!opts;
}
