'use client';

import { BOOKING_STATUSES, BOOKING_STATUS_META } from '@sharethings/shared';
import { Bell, Heart, PackageOpen, SlidersHorizontal, Trash2, Wallet } from 'lucide-react';
import Link from 'next/link';
import { useId, useState, type ReactNode } from 'react';
import { ApiStatus } from '@/components/ApiStatus';
import { BentoCell, BentoGrid } from '@/components/composite/Bento';
import { KpiCard, RatingBadge, TrustMeter } from '@/components/composite/Metrics';
import { PriceTicket, RentalTicket } from '@/components/composite/Tickets';
import { Button } from '@/components/ui/Button';
import { Dialog, Sheet } from '@/components/ui/Dialog';
import { Avatar, Badge, EmptyState, Skeleton } from '@/components/ui/Display';
import { Field } from '@/components/ui/Field';
import { IconButton } from '@/components/ui/IconButton';
import { Input, Textarea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { toast } from '@/components/ui/Toaster';
import { Checkbox, Switch } from '@/components/ui/Toggles';
import { Tooltip } from '@/components/ui/Tooltip';
import { DEMO, WORST } from './data';

const SWATCHES = [
  'bg',
  'surface',
  'surface-2',
  'line',
  'text',
  'text-2',
  'accent',
  'accent-text',
  'accent-soft',
  'signal',
  'signal-fill',
  'danger',
] as const;

export function UiShowcase() {
  const [mode, setMode] = useState<'demo' | 'worst'>('demo');
  const d = mode === 'demo' ? DEMO : WORST;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-16 py-10">
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="font-mono text-sm text-muted">dev · /ui</p>
          <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight">
            Дизайн-система Pink Graphite
          </h1>
          <p className="mt-2 text-muted">
            Переключите тему в шапке и данные справа, чтобы проверить обе темы и крайние случаи.{' '}
            <Link href="/ui/prototypes" className="text-accent-text underline underline-offset-4">
              Прототипы hero и карточки →
            </Link>
          </p>
        </div>
        <div
          role="group"
          aria-label="Набор данных"
          className="inline-flex gap-1 rounded-[var(--radius-ctl)] border border-line bg-surface p-1"
        >
          {(
            [
              ['demo', 'Демо'],
              ['worst', 'Худший случай'],
            ] as const
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              aria-pressed={mode === v}
              onClick={() => setMode(v)}
              className="rounded-[10px] px-3 py-1.5 text-sm font-medium text-muted aria-pressed:bg-accent-soft aria-pressed:text-text"
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <Section title="Цвета">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {SWATCHES.map((t) => (
            <li key={t} className="rounded-[var(--radius-ctl)] border border-line bg-surface p-2">
              <span
                className="block h-14 rounded-[10px] border border-line"
                style={{ background: `var(--${t})` }}
              />
              <code className="mt-2 block truncate px-1 text-xs text-muted">--{t}</code>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Типографика">
        <div className="grid gap-4">
          <p className="font-display text-6xl leading-none font-extrabold tracking-tight uppercase">
            Display 800
          </p>
          <p className="font-display text-3xl font-bold">Заголовок раздела · Unbounded 700</p>
          <p className="max-w-2xl text-lg">
            Основной текст Inter: аренда вещей у людей рядом, залог через холд, фото-протокол.
          </p>
          <p className="font-mono">Цифры JetBrains Mono: 1 234 567 сум · 12.12–14.12 · 04:59:12</p>
        </div>
      </Section>

      <Section title="Кнопки">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Забронировать</Button>
          <Button variant="secondary">Написать владельцу</Button>
          <Button variant="ghost">Отмена</Button>
          <Button variant="inverse">Сдать вещь</Button>
          <Button variant="danger">
            <Trash2 size={16} aria-hidden /> Удалить
          </Button>
          <Button loading>Оплата…</Button>
          <Button disabled>Недоступно</Button>
          <Button size="sm">Маленькая</Button>
          <Button size="lg">Большая</Button>
          <IconButton label="Уведомления" variant="secondary">
            <Bell size={18} aria-hidden />
          </IconButton>
          <IconButton label="В избранное">
            <Heart size={18} aria-hidden />
          </IconButton>
          <Button className="max-w-56">
            <span className="truncate">{d.itemTitle}</span>
          </Button>
        </div>
      </Section>

      <Section title="Поля">
        <div className="grid gap-6 md:grid-cols-2">
          <Field label="Email" hint="Пришлём ссылку для подтверждения">
            <Input type="email" defaultValue={d.email} />
          </Field>
          <Field label="Название вещи" error="Слишком коротко: минимум 3 символа">
            <Input defaultValue="Др" />
          </Field>
          <Field label="Категория">
            <Select
              options={[
                { value: 'tools', label: 'Инструменты' },
                { value: 'travel', label: 'Туризм и походы' },
                { value: 'tech', label: 'Фото и видео' },
                { value: 'long', label: d.itemTitle },
              ]}
            />
          </Field>
          <Field label="Сообщение владельцу">
            <Textarea defaultValue={d.note} />
          </Field>
          <div className="grid gap-4">
            <Checkbox label="Мгновенная бронь без подтверждения" defaultChecked />
            <Checkbox label={`Согласен с правилами аренды. ${mode === 'worst' ? d.note : ''}`} />
          </div>
          <div className="grid gap-4">
            <Switch label="Уведомления в Telegram" defaultChecked />
            <Switch label="Показывать точный адрес после оплаты" />
          </div>
        </div>
      </Section>

      <Section title="Вкладки, окна, подсказки, тосты">
        <div className="grid gap-6">
          <Tabs defaultValue="active">
            <TabsList>
              <TabsTrigger value="active">Активные</TabsTrigger>
              <TabsTrigger value="history">История</TabsTrigger>
              <TabsTrigger value="fav">Избранное</TabsTrigger>
            </TabsList>
            <TabsContent value="active" className="text-muted">
              2 активные брони
            </TabsContent>
            <TabsContent value="history" className="text-muted">
              14 завершённых
            </TabsContent>
            <TabsContent value="fav" className="text-muted">
              Пусто
            </TabsContent>
          </Tabs>
          <div className="flex flex-wrap gap-3">
            <Dialog
              trigger={<Button variant="secondary">Открыть окно</Button>}
              title="Отменить бронь?"
              description="Владелец получит уведомление. Возврат 100%, до начала больше 48 часов."
            >
              <div className="flex justify-end gap-3">
                <Button variant="ghost">Назад</Button>
                <Button variant="danger">Отменить бронь</Button>
              </div>
            </Dialog>
            <Sheet
              trigger={
                <Button variant="secondary">
                  <SlidersHorizontal size={16} aria-hidden /> Фильтры
                </Button>
              }
              title="Фильтры"
            >
              <Field label="Цена до, сум">
                <Input inputMode="numeric" defaultValue="1500" />
              </Field>
              <Checkbox label="Только с мгновенной бронью" />
              <Button className="w-full">Показать 128 вещей</Button>
            </Sheet>
            <Tooltip content="Залог замораживается на карте и вернётся после возврата вещи">
              <Button variant="ghost">Что такое холд?</Button>
            </Tooltip>
            <Button variant="secondary" onClick={() => toast.success('Бронь подтверждена')}>
              Тост: успех
            </Button>
            <Button variant="secondary" onClick={() => toast.error('Карта отклонена банком')}>
              Тост: ошибка
            </Button>
          </div>
        </div>
      </Section>

      <Section title="Бейджи статусов брони">
        <div className="flex flex-wrap gap-2">
          {BOOKING_STATUSES.map((s) => (
            <Badge key={s} tone={BOOKING_STATUS_META[s].tone}>
              {BOOKING_STATUS_META[s].label}
            </Badge>
          ))}
          <Badge className="max-w-48">{d.itemTitle}</Badge>
        </div>
      </Section>

      <Section title="Аватары, загрузка, пусто">
        <div className="grid gap-6 md:grid-cols-[auto_1fr_1fr] md:items-start">
          <div className="flex items-center gap-3">
            <Avatar name={d.person} size="lg" />
            <Avatar name={d.person} />
            <Avatar name="" size="sm" />
            <div className="min-w-0 max-w-48">
              <p className="truncate font-semibold" title={d.person}>
                {d.person}
              </p>
              <RatingBadge rating={d.rating} count={d.reviews} />
            </div>
          </div>
          <div className="grid gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-5">
            <Skeleton className="aspect-[4/3] rounded-[20px]" />
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
          <EmptyState
            icon={<PackageOpen size={26} aria-hidden />}
            title="Пока нет броней"
            text="Найдите вещь в каталоге, и здесь появится билет аренды."
            action={<Button size="sm">В каталог</Button>}
          />
        </div>
      </Section>

      <Section title="Составные: метрики и доверие">
        <BentoGrid>
          <KpiCard
            label="Доход за ноябрь"
            value={d.kpi.income}
            delta={d.kpi.incomeDelta}
            hint="к октябрю"
            icon={<Wallet size={18} aria-hidden />}
          />
          <KpiCard label="Загрузка вещей" value={d.kpi.load} hint="занятых дней" />
          <KpiCard label="Сделок" value={d.kpi.deals} />
          <BentoCell className="grid content-between gap-4">
            <p className="text-sm text-muted">Доверие</p>
            <TrustMeter score={d.trust} />
          </BentoCell>
          <BentoCell>
            <p className="text-sm text-muted">Без отзывов</p>
            <RatingBadge rating={0} count={0} className="mt-3 block" />
          </BentoCell>
          <BentoCell>
            <p className="text-sm text-muted">Супер-хост</p>
            <TrustMeter score={100} className="mt-3" />
          </BentoCell>
        </BentoGrid>
      </Section>

      <Section title="Составные: билеты">
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <PriceTicket
            pricePerDay={d.price.perDay}
            breakdown={{
              periodLabel: d.period,
              rent: d.price.rent,
              discount: d.price.discount,
              commission: d.price.commission,
              deposit: d.price.deposit,
              total: d.price.rent - d.price.discount + d.price.commission,
            }}
            dates={
              <div className="grid grid-cols-2 gap-2">
                <Field label="С">
                  <Input defaultValue="12.12.2026" />
                </Field>
                <Field label="По">
                  <Input defaultValue="14.12.2026" />
                </Field>
              </div>
            }
          />
          <div className="grid gap-6">
            <RentalTicket
              number={mode === 'demo' ? '0042' : '9999999'}
              title={d.itemTitle}
              status="handed_over"
              dates={d.dates}
              total={d.price.rent}
              deposit={d.price.deposit}
              counterpart={d.counterpart}
              qrValue="https://sharethings.app/b/0042"
            />
            <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5">
              <h3 className="mb-3 text-sm font-semibold">Состояние API и базы</h3>
              <ApiStatus />
            </div>
          </div>
        </div>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <h2 id={id} className="font-display text-xl font-bold">
        {title}
      </h2>
      {children}
    </section>
  );
}
