'use client';

import { Star } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Textarea } from '@/components/ui/Input';
import { toast } from '@/components/ui/Toaster';
import { api, ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import type { Booking } from './types';

function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex text-accent" aria-label={`Оценка ${value} из 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} size={16} aria-hidden fill={i < value ? 'currentColor' : 'none'} />
      ))}
    </span>
  );
}

/**
 * Отзыв о сделке (TASKS 11.5). Слепое раскрытие: отзыв второй стороны виден,
 * когда оставили оба или прошло 14 дней.
 */
export function ReviewBlock({ booking: b, onChange }: { booking: Booking; onChange: () => void }) {
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const r = b.review;
  if (!r || (!r.canReview && !r.mine && !r.theirs)) return null;
  const about = b.role === 'renter' ? 'владельце и вещи' : 'арендаторе';

  const submit = async () => {
    setBusy(true);
    try {
      await api(`/bookings/${b.id}/review`, {
        method: 'POST',
        body: { rating, text: text.trim() || undefined },
      });
      toast.success('Спасибо за отзыв');
      onChange();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Не удалось отправить отзыв');
      setBusy(false);
    }
  };

  return (
    <section
      aria-label="Отзывы"
      className="grid gap-3 rounded-[var(--radius-card)] border border-line p-4"
    >
      <h2 className="font-display text-lg font-bold">Отзыв о {about}</h2>
      {r.canReview ? (
        <>
          <div role="radiogroup" aria-label="Оценка" className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                aria-label={`${n} из 5`}
                onClick={() => setRating(n)}
                className={cn(
                  'rounded-md p-1 transition-transform duration-100 active:scale-90',
                  n <= rating ? 'text-accent' : 'text-line',
                )}
              >
                <Star size={28} aria-hidden fill="currentColor" />
              </button>
            ))}
          </div>
          <Field label="Комментарий" hint="Вторая сторона увидит отзыв, когда оставит свой">
            <Textarea
              value={text}
              rows={3}
              maxLength={2000}
              onChange={(e) => setText(e.target.value)}
            />
          </Field>
          <Button loading={busy} disabled={rating === 0} onClick={submit}>
            Отправить отзыв
          </Button>
        </>
      ) : (
        r.mine && (
          <div className="grid gap-1 text-sm">
            <p className="text-muted">
              Ваш отзыв {r.mine.published ? 'опубликован' : 'скрыт до ответа второй стороны'}
            </p>
            <Stars value={r.mine.rating} />
            {r.mine.text && <p className="wrap-anywhere">{r.mine.text}</p>}
          </div>
        )
      )}
      {r.theirs ? (
        <div className="grid gap-1 border-t border-line pt-3 text-sm">
          <p className="text-muted">Отзыв о вас</p>
          <Stars value={r.theirs.rating} />
          {r.theirs.text && <p className="wrap-anywhere">{r.theirs.text}</p>}
        </div>
      ) : (
        r.theirsWaiting && (
          <p className="text-sm text-muted">
            Вторая сторона уже оставила отзыв — он откроется после вашего.
          </p>
        )
      )}
    </section>
  );
}
