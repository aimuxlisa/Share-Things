'use client';

import { formatMoney, type ITEM_CONDITIONS } from '@sharethings/shared';
import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { toast } from '@/components/ui/Toaster';
import { api, ApiError } from '@/lib/api';

export type Described = {
  title: string;
  description: string;
  condition: (typeof ITEM_CONDITIONS)[number];
  categoryId: string | null;
};

const fail = (e: unknown) =>
  toast.error(e instanceof ApiError ? e.message : 'ИИ сейчас недоступен, заполните вручную');

/** TASKS 14.3: «Заполнить по фото» — подставляет поля, владелец правит перед публикацией. */
export function DescribeButton({
  photos,
  hint,
  onFill,
}: {
  photos: string[];
  hint?: string;
  onFill: (d: Described) => void;
}) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      onFill(
        await api<Described>('/ai/describe', {
          method: 'POST',
          body: { photos: photos.slice(0, 4), hint: hint?.slice(0, 60) || undefined },
        }),
      );
      toast.success('Черновик готов: проверьте название и описание');
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button variant="secondary" size="sm" onClick={run} disabled={busy || !photos.length}>
      <Sparkles size={16} aria-hidden />
      {busy ? 'Смотрю фото…' : photos.length ? 'Заполнить по фото' : 'Сначала добавьте фото'}
    </Button>
  );
}

type Hint = { min: number; max: number; recommended: number; reasoning: string };

/** TASKS 14.4: диапазон цены по похожим объявлениям; цену выбирает владелец. */
export function PriceHint({
  input,
  onPick,
}: {
  input: { categoryId?: string; title?: string; condition?: string; estimatedValue?: number };
  onPick: (kopecks: number) => void;
}) {
  const [hint, setHint] = useState<Hint | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      setHint(await api<Hint>('/ai/price', { method: 'POST', body: input }));
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };
  if (!hint) {
    return (
      <Button variant="secondary" size="sm" onClick={run} disabled={busy || !input.categoryId}>
        <Sparkles size={16} aria-hidden /> {busy ? 'Считаю…' : 'Подсказать цену'}
      </Button>
    );
  }
  return (
    <div className="grid gap-2 rounded-2xl border border-line bg-surface-2 p-4 text-sm">
      <p>
        Обычно {formatMoney(hint.min)} – {formatMoney(hint.max)} в сутки.{' '}
        <span className="text-muted">{hint.reasoning}</span>
      </p>
      <div>
        <Button size="sm" onClick={() => onPick(hint.recommended)}>
          Поставить {formatMoney(hint.recommended)}
        </Button>
      </div>
    </div>
  );
}
