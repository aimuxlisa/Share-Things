'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  createItemSchema,
  ITEM_CONDITION_LABEL,
  ITEM_CONDITIONS,
  updateItemSchema,
} from '@sharethings/shared';
import { ArrowLeft, ArrowRight, Check, RotateCcw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm, useWatch, type FieldPath } from 'react-hook-form';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Display';
import { Field } from '@/components/ui/Field';
import { Input, Textarea } from '@/components/ui/Input';
import { MoneyInput } from '@/components/ui/MoneyInput';
import { Select } from '@/components/ui/Select';
import { toast } from '@/components/ui/Toaster';
import { Switch } from '@/components/ui/Toggles';
import { api, ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { DescribeButton, PriceHint } from './AiHelpers';
import { BlockCalendar } from './BlockCalendar';
import { ItemPreview } from './ItemPreview';
import { LocationPicker } from './LocationPicker';
import { PhotoUploader } from './PhotoUploader';
import type { ItemFormInput, ItemFormOutput } from './types';
import { useCategories } from './useCategories';

type Field = FieldPath<ItemFormInput>;

const STEPS: { id: string; title: string; fields: Field[] }[] = [
  { id: 'photos', title: 'Фото', fields: ['photos'] },
  { id: 'basics', title: 'Что это', fields: ['title', 'categoryId', 'condition', 'description'] },
  {
    id: 'price',
    title: 'Цена и залог',
    fields: [
      'pricePerDay',
      'pricePerHour',
      'weekDiscountPct',
      'monthDiscountPct',
      'estimatedValue',
      'deposit',
      'minDays',
      'maxDays',
      'rules',
    ],
  },
  { id: 'location', title: 'Где', fields: ['lat', 'lng', 'areaLabel', 'address'] },
  { id: 'availability', title: 'Когда', fields: ['blocks'] },
  { id: 'review', title: 'Проверка', fields: [] },
];

const DRAFT_KEY = 'st:item-draft:v1';

export const EMPTY_ITEM: Partial<ItemFormInput> = {
  title: '',
  description: '',
  categoryId: '',
  condition: 'good',
  weekDiscountPct: 0,
  monthDiscountPct: 0,
  minDays: 1,
  maxDays: 30,
  instantBook: false,
  pricePerHour: null,
  deposit: null,
  photos: [],
  blocks: [],
  areaLabel: '',
};

type Props =
  | { mode: 'create'; initial?: undefined; itemId?: undefined }
  | { mode: 'edit'; initial: Partial<ItemFormInput>; itemId: string };

/** Мастер «Сдать вещь» из 6 шагов (TASKS 5.3). Он же — форма редактирования. */
export function ItemWizard({ mode, initial, itemId }: Props) {
  const router = useRouter();
  const categories = useCategories();
  const [step, setStep] = useState(0);
  // Черновик читается один раз при монтировании: мастер рендерится только в браузере
  // (после проверки входа в RequireAuth), поэтому localStorage уже доступен.
  const [draft] = useState(() => (mode === 'create' ? readDraft() : null));
  const [restored, setRestored] = useState(draft !== null);
  const [submitting, setSubmitting] = useState<'active' | 'draft' | null>(null);
  const top = useRef<HTMLDivElement>(null);

  const form = useForm<ItemFormInput, unknown, ItemFormOutput>({
    resolver: zodResolver(createItemSchema),
    defaultValues: initial ?? { ...EMPTY_ITEM, ...draft },
    mode: 'onTouched',
  });
  const values = useWatch({ control: form.control }) as Partial<ItemFormInput>;
  const errors = form.formState.errors;

  // Автосохранение черновика нового объявления (TASKS 5.3).
  useEffect(() => {
    if (mode !== 'create') return;
    const t = setTimeout(() => localStorage.setItem(DRAFT_KEY, JSON.stringify(values)), 400);
    return () => clearTimeout(t);
  }, [mode, values]);

  const go = (n: number) => {
    setStep(n);
    top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const next = async () => {
    if (await form.trigger(STEPS[step]!.fields)) go(step + 1);
  };

  const submit = async (status: 'active' | 'draft') => {
    const ok = await form.trigger();
    if (!ok) {
      const bad = STEPS.findIndex((s) => s.fields.some((f) => form.getFieldState(f).invalid));
      if (bad >= 0) go(bad);
      toast.error('Проверьте отмеченные поля');
      return;
    }
    setSubmitting(status);
    try {
      const body = { ...createItemSchema.parse(form.getValues()), status };
      if (mode === 'create') {
        await api('/items', { method: 'POST', body });
        localStorage.removeItem(DRAFT_KEY);
      } else {
        await api(`/items/${itemId}`, { method: 'PATCH', body: updateItemSchema.parse(body) });
      }
      toast.success(
        status === 'active'
          ? mode === 'create'
            ? 'Объявление опубликовано'
            : 'Изменения сохранены'
          : 'Черновик сохранён',
      );
      router.push('/owner/items');
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Не удалось сохранить');
      setSubmitting(null);
    }
  };

  const current = STEPS[step]!;

  return (
    <div
      ref={top}
      className="grid grid-cols-[minmax(0,1fr)] gap-8 py-8 lg:grid-cols-[minmax(0,1fr)_360px]"
    >
      <div className="grid grid-cols-[minmax(0,1fr)] content-start gap-6">
        <header>
          <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            {mode === 'create' ? 'Сдать вещь' : 'Редактировать объявление'}
          </h1>
          {restored && (
            <p className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted">
              Восстановили незаконченный черновик.
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  localStorage.removeItem(DRAFT_KEY);
                  form.reset(EMPTY_ITEM);
                  setRestored(false);
                  go(0);
                }}
              >
                <RotateCcw size={14} aria-hidden /> Начать заново
              </Button>
            </p>
          )}
        </header>

        {/* Прогресс: пройденные шаги кликабельны. */}
        <nav aria-label="Шаги">
          <ol className="flex gap-1.5 overflow-x-auto pb-1">
            {STEPS.map((s, i) => (
              <li key={s.id} className="min-w-0 flex-1">
                <button
                  type="button"
                  disabled={mode === 'create' && i > step}
                  onClick={() => go(i)}
                  aria-current={i === step ? 'step' : undefined}
                  className="grid w-full min-w-16 gap-1.5 text-left disabled:cursor-default"
                >
                  <span
                    className={cn(
                      'h-1.5 rounded-full transition-colors',
                      i < step ? 'bg-text' : i === step ? 'bg-accent' : 'bg-surface-2',
                    )}
                  />
                  <span
                    className={cn(
                      'truncate text-xs font-medium',
                      i === step ? 'text-text' : 'text-muted',
                    )}
                  >
                    {i + 1}. {s.title}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <section
          aria-labelledby="step-title"
          className="rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-7"
        >
          <h2 id="step-title" className="mb-5 font-display text-xl font-bold">
            {current.title}
          </h2>

          {current.id === 'photos' && (
            <Controller
              control={form.control}
              name="photos"
              render={({ field }) => (
                <PhotoUploader value={field.value ?? []} onChange={field.onChange} />
              )}
            />
          )}

          {current.id === 'basics' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Название" error={errors.title?.message} className="sm:col-span-2">
                <Input placeholder="Палатка Naturehike на троих" {...form.register('title')} />
              </Field>
              <Field label="Категория" error={errors.categoryId?.message && 'Выберите категорию'}>
                <Controller
                  control={form.control}
                  name="categoryId"
                  render={({ field }) => (
                    <Select
                      value={field.value || undefined}
                      onValueChange={field.onChange}
                      placeholder="Выберите категорию"
                      options={categories.map((c) => ({ value: c.id, label: c.nameRu }))}
                    />
                  )}
                />
              </Field>
              <Field label="Состояние">
                <Controller
                  control={form.control}
                  name="condition"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      options={ITEM_CONDITIONS.map((c) => ({
                        value: c,
                        label: ITEM_CONDITION_LABEL[c],
                      }))}
                    />
                  )}
                />
              </Field>
              <Field
                label="Описание"
                hint="Что в комплекте, как пользоваться, на что обратить внимание"
                error={errors.description?.message}
                className="sm:col-span-2"
              >
                <Textarea rows={6} {...form.register('description')} />
              </Field>
              <div className="sm:col-span-2">
                <DescribeButton
                  photos={(values.photos ?? []).map((p) => p.url)}
                  hint={values.title}
                  onFill={(d) => {
                    const opt = { shouldValidate: true, shouldDirty: true };
                    form.setValue('title', d.title, opt);
                    form.setValue('description', d.description, opt);
                    form.setValue('condition', d.condition, opt);
                    if (d.categoryId) form.setValue('categoryId', d.categoryId, opt);
                  }}
                />
              </div>
            </div>
          )}

          {current.id === 'price' && (
            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                label="Цена за сутки"
                error={errors.pricePerDay?.message && 'Укажите цену за сутки'}
              >
                <Controller
                  control={form.control}
                  name="pricePerDay"
                  render={({ field }) => (
                    <MoneyInput
                      value={field.value}
                      onChange={(v) => field.onChange(v ?? undefined)}
                      onBlur={field.onBlur}
                      placeholder="500"
                    />
                  )}
                />
              </Field>
              <Field
                label="Стоимость вещи"
                hint="Для расчёта залога и споров"
                error={errors.estimatedValue?.message && 'Укажите примерную стоимость'}
              >
                <Controller
                  control={form.control}
                  name="estimatedValue"
                  render={({ field }) => (
                    <MoneyInput
                      value={field.value}
                      onChange={(v) => field.onChange(v ?? undefined)}
                      onBlur={field.onBlur}
                      placeholder="20 000"
                    />
                  )}
                />
              </Field>
              <div className="sm:col-span-2">
                <PriceHint
                  input={{
                    categoryId: values.categoryId || undefined,
                    title: values.title,
                    condition: values.condition,
                    estimatedValue: values.estimatedValue ?? undefined,
                  }}
                  onPick={(v) =>
                    form.setValue('pricePerDay', v, { shouldValidate: true, shouldDirty: true })
                  }
                />
              </div>

              <Controller
                control={form.control}
                name="pricePerHour"
                render={({ field }) => (
                  <div className="grid gap-3 sm:col-span-2">
                    <Switch
                      label="Сдаю и по часам"
                      checked={field.value != null}
                      onCheckedChange={(on) =>
                        field.onChange(
                          on
                            ? Math.round((values.pricePerDay ?? 0) / 6 / 100) * 100 || 10000
                            : null,
                        )
                      }
                    />
                    {field.value != null && (
                      <Field
                        label="Цена за час"
                        hint="Почасовая аренда не дороже суток"
                        error={errors.pricePerHour?.message}
                      >
                        <MoneyInput value={field.value} onChange={field.onChange} />
                      </Field>
                    )}
                  </div>
                )}
              />

              <Field label="Скидка от 7 суток, %" error={errors.weekDiscountPct?.message}>
                <Input
                  type="number"
                  min={0}
                  max={90}
                  {...form.register('weekDiscountPct', { valueAsNumber: true })}
                />
              </Field>
              <Field label="Скидка от 28 суток, %" error={errors.monthDiscountPct?.message}>
                <Input
                  type="number"
                  min={0}
                  max={90}
                  {...form.register('monthDiscountPct', { valueAsNumber: true })}
                />
              </Field>

              <Controller
                control={form.control}
                name="deposit"
                render={({ field }) => (
                  <div className="grid gap-3 sm:col-span-2">
                    <Switch
                      label="Указать залог самому"
                      checked={field.value != null}
                      onCheckedChange={(on) =>
                        field.onChange(on ? Math.round((values.estimatedValue ?? 0) * 0.3) : null)
                      }
                    />
                    {field.value == null ? (
                      <p className="text-sm text-muted">
                        Залог по умолчанию — 30 % стоимости вещи. Ноль — без залога.
                      </p>
                    ) : (
                      <Field label="Залог" error={errors.deposit?.message}>
                        <MoneyInput value={field.value} onChange={(v) => field.onChange(v ?? 0)} />
                      </Field>
                    )}
                  </div>
                )}
              />

              <Field label="Минимум суток" error={errors.minDays?.message}>
                <Input
                  type="number"
                  min={1}
                  max={90}
                  {...form.register('minDays', { valueAsNumber: true })}
                />
              </Field>
              <Field label="Максимум суток" error={errors.maxDays?.message}>
                <Input
                  type="number"
                  min={1}
                  max={365}
                  {...form.register('maxDays', { valueAsNumber: true })}
                />
              </Field>

              <Controller
                control={form.control}
                name="instantBook"
                render={({ field }) => (
                  <Switch
                    className="sm:col-span-2"
                    label="Мгновенная бронь — без моего подтверждения"
                    checked={!!field.value}
                    onCheckedChange={field.onChange}
                  />
                )}
              />
              <Field label="Правила аренды" hint="Необязательно" className="sm:col-span-2">
                <Textarea
                  rows={3}
                  placeholder="Без курения. Вернуть чистым."
                  {...form.register('rules')}
                />
              </Field>
            </div>
          )}

          {current.id === 'location' && (
            <div className="grid gap-4">
              <LocationPicker
                value={{
                  lat: values.lat,
                  lng: values.lng,
                  address: values.address,
                  areaLabel: values.areaLabel,
                }}
                onChange={(v) => {
                  form.setValue('lat', v.lat, { shouldValidate: true });
                  form.setValue('lng', v.lng, { shouldValidate: true });
                  if (v.address !== undefined) form.setValue('address', v.address);
                  if (v.areaLabel !== undefined)
                    form.setValue('areaLabel', v.areaLabel, { shouldValidate: true });
                }}
              />
              {(errors.lat || errors.lng) && (
                <p role="alert" className="text-sm text-danger">
                  Поставьте точку на карте
                </p>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Район"
                  hint="Видят все"
                  error={errors.areaLabel?.message && 'Укажите район'}
                >
                  <Input {...form.register('areaLabel')} />
                </Field>
                <Field label="Адрес" hint="Только после оплаты брони">
                  <Input {...form.register('address')} />
                </Field>
              </div>
            </div>
          )}

          {current.id === 'availability' && (
            <Controller
              control={form.control}
              name="blocks"
              render={({ field }) => (
                <BlockCalendar
                  value={(field.value ?? []).map((b) => ({
                    start: new Date(b.start as string).toISOString(),
                    end: new Date(b.end as string).toISOString(),
                    note: b.note,
                  }))}
                  onChange={field.onChange}
                />
              )}
            />
          )}

          {current.id === 'review' && (
            <div className="grid gap-5">
              <dl className="grid gap-3 text-[15px] sm:grid-cols-2">
                <Summary label="Название" value={values.title} />
                <Summary
                  label="Категория"
                  value={categories.find((c) => c.id === values.categoryId)?.nameRu}
                />
                <Summary label="Фото" value={`${values.photos?.length ?? 0} шт.`} />
                <Summary label="Район" value={values.areaLabel} />
                <Summary
                  label="Срок"
                  value={`от ${values.minDays ?? 1} до ${values.maxDays ?? 30} суток`}
                />
                <Summary
                  label="Бронь"
                  value={values.instantBook ? 'Мгновенная' : 'С подтверждением'}
                />
                <Summary label="Закрытых периодов" value={String(values.blocks?.length ?? 0)} />
              </dl>
              <div className="lg:hidden">
                <ItemPreview values={values} categories={categories} />
              </div>
            </div>
          )}
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="ghost" onClick={() => go(step - 1)} disabled={step === 0}>
            <ArrowLeft size={18} aria-hidden /> Назад
          </Button>
          {current.id === 'review' ? (
            <div className="flex flex-wrap gap-3">
              <Button
                variant="secondary"
                loading={submitting === 'draft'}
                disabled={!!submitting}
                onClick={() => submit('draft')}
              >
                Сохранить черновик
              </Button>
              <Button
                size="lg"
                loading={submitting === 'active'}
                disabled={!!submitting}
                onClick={() => submit('active')}
              >
                <Check size={18} aria-hidden /> {mode === 'create' ? 'Опубликовать' : 'Сохранить'}
              </Button>
            </div>
          ) : (
            <Button onClick={next}>
              Далее <ArrowRight size={18} aria-hidden />
            </Button>
          )}
        </div>
      </div>

      <aside className="hidden lg:block">
        <div className="sticky top-24">
          <ItemPreview values={values} categories={categories} />
          {mode === 'edit' && initial && (
            <Badge className="mt-4">Изменения видны после сохранения</Badge>
          )}
        </div>
      </aside>
    </div>
  );
}

function readDraft(): Partial<ItemFormInput> | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = localStorage.getItem(DRAFT_KEY);
    return saved ? (JSON.parse(saved) as Partial<ItemFormInput>) : null;
  } catch {
    localStorage.removeItem(DRAFT_KEY);
    return null;
  }
}

function Summary({ label, value }: { label: string; value?: string }) {
  return (
    <div className="min-w-0 rounded-[var(--radius-ctl)] bg-surface-2 px-4 py-3">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-0.5 truncate font-medium">{value || '—'}</dd>
    </div>
  );
}
