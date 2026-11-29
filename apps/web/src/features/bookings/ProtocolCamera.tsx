'use client';

import { Camera, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Textarea } from '@/components/ui/Input';
import { Checkbox } from '@/components/ui/Toggles';
import { cn } from '@/lib/cn';
import type { Protocol } from './types';
import { uploadPhoto } from './uploadPhoto';

/** Совпадает с ANGLES в apps/api/src/modules/handover/service.ts. */
const ANGLES = ['Общий вид', 'Спереди', 'Сзади и бока', 'Комплектация'];

const CHECKLIST = [
  'Вещь включается и работает',
  'Комплект полный (зарядка, кабели, чехол)',
  'Нет новых сколов, трещин и царапин',
  'Вещь чистая',
];

export type ProtocolDraft = Pick<Protocol, 'photos' | 'checklist'> & { note?: string };

/**
 * Съёмка протокола с телефона (TASKS 10.1): по снимку на каждый обязательный ракурс,
 * capture="environment" открывает основную камеру, на компьютере — выбор файла.
 */
export function ProtocolCamera({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: Protocol;
  submitLabel: string;
  onSubmit: (draft: ProtocolDraft) => Promise<void>;
}) {
  const [photos, setPhotos] = useState<(string | null)[]>(
    () => initial?.photos ?? ANGLES.map(() => null),
  );
  const [loading, setLoading] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [checks, setChecks] = useState(
    () => initial?.checklist ?? CHECKLIST.map((label) => ({ label, ok: false })),
  );
  const [note, setNote] = useState(initial?.note ?? '');
  const [busy, setBusy] = useState(false);

  const shoot = async (i: number, file: File | undefined) => {
    if (!file) return;
    setError('');
    setLoading(i);
    try {
      const url = await uploadPhoto(file);
      setPhotos((p) => p.map((x, j) => (j === i ? url : x)));
    } catch {
      setError('Фото не загрузилось — попробуйте ещё раз');
    } finally {
      setLoading(null);
    }
  };

  const missing = photos.filter((p) => !p).length;

  const submit = async () => {
    setBusy(true);
    try {
      await onSubmit({
        photos: photos as string[],
        checklist: checks,
        note: note.trim() || undefined,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-5">
      <ul className="grid grid-cols-2 gap-3">
        {ANGLES.map((angle, i) => {
          const url = photos[i];
          return (
            <li key={angle}>
              <label
                className={cn(
                  'relative grid aspect-[4/3] cursor-pointer place-items-center overflow-hidden rounded-[var(--radius-ctl)] border text-center',
                  url ? 'border-line' : 'border-dashed border-line bg-surface-2 text-muted',
                  'focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent',
                )}
              >
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  disabled={loading !== null}
                  onChange={(e) => {
                    void shoot(i, e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                {url ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element -- снимок протокола */}
                    <img src={url} alt={angle} className="size-full object-cover" />
                    <span className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-bg/85 px-2 py-1 text-xs text-text">
                      {angle}
                      <RotateCcw size={13} aria-label="Переснять" />
                    </span>
                  </>
                ) : (
                  <span className="grid justify-items-center gap-1 p-2 text-sm">
                    <Camera size={22} aria-hidden />
                    {loading === i ? 'Загрузка…' : angle}
                  </span>
                )}
              </label>
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      <fieldset className="grid gap-3">
        <legend className="mb-2 font-semibold">Чек-лист</legend>
        {checks.map((c, i) => (
          <Checkbox
            key={c.label}
            label={c.label}
            checked={c.ok}
            onCheckedChange={(ok) =>
              setChecks((list) => list.map((x, j) => (j === i ? { ...x, ok } : x)))
            }
          />
        ))}
      </fieldset>

      <Field label="Замечания" hint="Царапины, недостающие детали — всё, что важно зафиксировать">
        <Textarea
          value={note}
          maxLength={1000}
          rows={3}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>

      <Button size="lg" loading={busy} disabled={missing > 0 || loading !== null} onClick={submit}>
        {missing > 0 ? `Осталось снять: ${missing}` : submitLabel}
      </Button>
    </div>
  );
}
