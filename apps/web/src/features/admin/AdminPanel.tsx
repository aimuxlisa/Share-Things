'use client';

import { formatMoney } from '@sharethings/shared';
import { Inbox } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '@/components/ui/Button';
import { Badge, EmptyState, Skeleton } from '@/components/ui/Display';
import { Field } from '@/components/ui/Field';
import { Input, Textarea } from '@/components/ui/Input';
import { MoneyInput } from '@/components/ui/MoneyInput';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { toast } from '@/components/ui/Toaster';
import { api, ApiError } from '@/lib/api';

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

/** Загрузка списка с перезагрузкой после действия. */
function useList<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const load = useCallback(
    () =>
      api<T>(path)
        .then(setData)
        .catch((e) => toast.error(e instanceof ApiError ? e.message : 'Не удалось загрузить')),
    [path],
  );
  useEffect(() => {
    void load();
  }, [load]);
  return [data, load] as const;
}

async function act(fn: () => Promise<unknown>, ok: string, after: () => unknown) {
  try {
    await fn();
    toast.success(ok);
    await after();
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : 'Не получилось');
  }
}

const card = 'rounded-[var(--radius-card)] border border-line bg-surface';

/** Админ-панель (TASKS 17.1–17.5). */
export function AdminPanel() {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 py-10">
      <h1 className="font-display text-4xl font-extrabold tracking-tight">Админ-панель</h1>
      <Tabs defaultValue="stats" className="grid grid-cols-[minmax(0,1fr)] gap-6">
        <div className="overflow-x-auto">
          <TabsList>
            <TabsTrigger value="stats">Обзор</TabsTrigger>
            <TabsTrigger value="items">Объявления</TabsTrigger>
            <TabsTrigger value="users">Пользователи</TabsTrigger>
            <TabsTrigger value="reports">Жалобы</TabsTrigger>
            <TabsTrigger value="disputes">Споры</TabsTrigger>
            <TabsTrigger value="dicts">Справочники</TabsTrigger>
            <TabsTrigger value="audit">Журнал</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="stats">
          <Stats />
        </TabsContent>
        <TabsContent value="items">
          <Items />
        </TabsContent>
        <TabsContent value="users">
          <Users />
        </TabsContent>
        <TabsContent value="reports">
          <Reports />
        </TabsContent>
        <TabsContent value="disputes">
          <Disputes />
        </TabsContent>
        <TabsContent value="dicts" className="grid gap-6">
          <Categories />
          <Promos />
        </TabsContent>
        <TabsContent value="audit">
          <Audit />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// --- Обзор ---

type Stats = {
  totals: {
    users: number;
    activeItems: number;
    deals: number;
    turnover: number;
    commission: number;
    openReports: number;
    openDisputes: number;
  };
  series: {
    day: string;
    users: number;
    items: number;
    bookings: number;
    turnover: number;
    commission: number;
  }[];
};

function Kpi({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className={`${card} min-w-0 p-4`}>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 truncate font-mono text-2xl font-semibold">{value}</p>
    </div>
  );
}

function Stats() {
  const [data] = useList<Stats>('/admin/stats?days=30');
  if (!data) return <Skeleton className="h-96 w-full" />;
  const t = data.totals;
  const rows = data.series.map((s) => ({
    ...s,
    label: s.day.slice(8, 10) + '.' + s.day.slice(5, 7),
    turnoverRub: s.turnover / 100,
    commissionRub: s.commission / 100,
  }));
  const axis = { stroke: 'var(--text-2)', tickLine: false, fontSize: 12 } as const;
  const tip = {
    contentStyle: {
      background: 'var(--surface)',
      border: '1px solid var(--line)',
      borderRadius: 12,
    },
  };
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Пользователей" value={t.users} />
        <Kpi label="Активных объявлений" value={t.activeItems} />
        <Kpi label="Сделок" value={t.deals} />
        <Kpi label="Оборот" value={formatMoney(t.turnover)} />
        <Kpi label="Комиссия" value={formatMoney(t.commission)} />
        <Kpi label="Открытых жалоб" value={t.openReports} />
        <Kpi label="Открытых споров" value={t.openDisputes} />
      </div>
      <section className={`${card} p-5`}>
        <h2 className="mb-4 font-semibold">Регистрации, объявления и брони за 30 дней</h2>
        <div className="h-64">
          <ResponsiveContainer>
            <LineChart data={rows}>
              <CartesianGrid stroke="var(--line)" vertical={false} />
              <XAxis dataKey="label" {...axis} interval="preserveStartEnd" />
              <YAxis {...axis} allowDecimals={false} width={32} />
              <Tooltip {...tip} />
              <Legend />
              <Line dataKey="users" name="Пользователи" stroke="var(--accent)" dot={false} />
              <Line dataKey="items" name="Объявления" stroke="var(--signal)" dot={false} />
              <Line dataKey="bookings" name="Брони" stroke="var(--text-2)" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>
      <section className={`${card} p-5`}>
        <h2 className="mb-4 font-semibold">Оборот и комиссия по дням, сум</h2>
        <div className="h-64">
          <ResponsiveContainer>
            <BarChart data={rows}>
              <CartesianGrid stroke="var(--line)" vertical={false} />
              <XAxis dataKey="label" {...axis} interval="preserveStartEnd" />
              <YAxis {...axis} width={56} />
              <Legend />
              <Tooltip {...tip} formatter={(v) => `${Number(v).toLocaleString('ru-RU')} сум`} />
              <Bar dataKey="turnoverRub" name="Оборот" fill="var(--accent)" radius={[4, 4, 0, 0]} />
              <Bar
                dataKey="commissionRub"
                name="Комиссия"
                fill="var(--signal)"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}

// --- Объявления ---

type AdminItem = {
  id: string;
  title: string;
  status: 'draft' | 'active' | 'paused' | 'blocked';
  createdAt: string;
  reports: number;
  owner: { id: string; name: string; isBlocked: boolean };
};

const ITEM_FILTERS = [
  ['reported', 'С жалобами'],
  ['active', 'Опубликованные'],
  ['blocked', 'Заблокированные'],
  ['all', 'Все'],
] as const;

function Items() {
  const [filter, setFilter] = useState<(typeof ITEM_FILTERS)[number][0]>('reported');
  const [data, load] = useList<AdminItem[]>(`/admin/items?status=${filter}`);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div className="flex flex-wrap gap-2">
        {ITEM_FILTERS.map(([v, label]) => (
          <Button
            key={v}
            size="sm"
            variant={filter === v ? 'primary' : 'secondary'}
            onClick={() => setFilter(v)}
          >
            {label}
          </Button>
        ))}
      </div>
      {!data ? (
        <Skeleton className="h-64 w-full" />
      ) : data.length === 0 ? (
        <EmptyState
          icon={<Inbox size={26} aria-hidden />}
          title="Очередь пуста"
          text="Объявлений в этом списке нет."
        />
      ) : (
        <ul className="grid gap-2">
          {data.map((i) => (
            <li key={i.id} className={`${card} flex flex-wrap items-center gap-3 p-4`}>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap gap-2">
                  <Badge tone={i.status === 'blocked' ? 'danger' : 'neutral'}>{i.status}</Badge>
                  {i.reports > 0 && <Badge tone="accent">Жалоб: {i.reports}</Badge>}
                </p>
                <a
                  href={`/items/${i.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 block truncate font-semibold hover:underline"
                >
                  {i.title}
                </a>
                <p className="text-sm text-muted">
                  {i.owner.name} · {fmtDate(i.createdAt)}
                </p>
              </div>
              {i.status === 'blocked' ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    act(
                      () => api(`/admin/items/${i.id}/unblock`, { method: 'POST', body: {} }),
                      'Разблокировано, объявление снято с публикации',
                      load,
                    )
                  }
                >
                  Разблокировать
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() =>
                    act(
                      () => api(`/admin/items/${i.id}/block`, { method: 'POST', body: {} }),
                      'Объявление заблокировано',
                      load,
                    )
                  }
                >
                  Заблокировать
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// --- Пользователи ---

type AdminUser = {
  id: string;
  name: string;
  email: string | null;
  role: 'user' | 'admin';
  isBlocked: boolean;
  createdAt: string;
  items: number;
};

function Users() {
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [data, load] = useList<AdminUser[]>(`/admin/users?q=${encodeURIComponent(query)}`);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(q.trim());
        }}
      >
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Имя или почта"
          aria-label="Поиск пользователя"
        />
        <Button type="submit" variant="secondary">
          Найти
        </Button>
      </form>
      {!data ? (
        <Skeleton className="h-64 w-full" />
      ) : data.length === 0 ? (
        <EmptyState
          icon={<Inbox size={26} aria-hidden />}
          title="Никого не нашли"
          text="Попробуйте другое имя или почту."
        />
      ) : (
        <ul className="grid gap-2">
          {data.map((u) => (
            <li key={u.id} className={`${card} flex flex-wrap items-center gap-3 p-4`}>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2">
                  <a href={`/u/${u.id}`} className="truncate font-semibold hover:underline">
                    {u.name}
                  </a>
                  {u.role === 'admin' && <Badge tone="accent">админ</Badge>}
                  {u.isBlocked && <Badge tone="danger">заблокирован</Badge>}
                </p>
                <p className="truncate text-sm text-muted">
                  {u.email ?? 'без почты'} · объявлений: {u.items} · с {fmtDate(u.createdAt)}
                </p>
              </div>
              {u.role !== 'admin' && (
                <Button
                  size="sm"
                  variant={u.isBlocked ? 'secondary' : 'danger'}
                  onClick={() =>
                    act(
                      () =>
                        api(`/admin/users/${u.id}/${u.isBlocked ? 'unblock' : 'block'}`, {
                          method: 'POST',
                          body: {},
                        }),
                      u.isBlocked ? 'Разблокирован' : 'Заблокирован, объявления сняты',
                      load,
                    )
                  }
                >
                  {u.isBlocked ? 'Разблокировать' : 'Заблокировать'}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// --- Жалобы ---

type Report = {
  id: string;
  targetType: 'user' | 'item' | 'message';
  targetId: string;
  reason: string;
  createdAt: string;
  reporter: { id: string; name: string };
};

const TARGET: Record<Report['targetType'], string> = {
  user: 'Пользователь',
  item: 'Объявление',
  message: 'Сообщение',
};

function targetHref(r: Report) {
  if (r.targetType === 'item') return `/items/${r.targetId}`;
  if (r.targetType === 'user') return `/u/${r.targetId}`;
  return null;
}

function Reports() {
  const [data, load] = useList<Report[]>('/admin/reports');
  if (!data) return <Skeleton className="h-64 w-full" />;
  if (data.length === 0)
    return (
      <EmptyState
        icon={<Inbox size={26} aria-hidden />}
        title="Жалоб нет"
        text="Все жалобы разобраны."
      />
    );
  return (
    <ul className="grid gap-2">
      {data.map((r) => {
        const href = targetHref(r);
        return (
          <li key={r.id} className={`${card} grid gap-3 p-4`}>
            <div className="min-w-0">
              <p className="text-sm text-muted">
                {TARGET[r.targetType]} ·{' '}
                {href ? (
                  <a href={href} target="_blank" rel="noreferrer" className="hover:underline">
                    открыть
                  </a>
                ) : (
                  <span className="font-mono">{r.targetId}</span>
                )}{' '}
                · от {r.reporter.name} · {fmtDate(r.createdAt)}
              </p>
              <p className="mt-1 wrap-anywhere">{r.reason}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {(['resolved', 'rejected'] as const).map((status) => (
                <Button
                  key={status}
                  size="sm"
                  variant={status === 'resolved' ? 'primary' : 'ghost'}
                  onClick={() =>
                    act(
                      () => api(`/admin/reports/${r.id}`, { method: 'POST', body: { status } }),
                      status === 'resolved' ? 'Жалоба принята' : 'Жалоба отклонена',
                      load,
                    )
                  }
                >
                  {status === 'resolved' ? 'Принять' : 'Отклонить'}
                </Button>
              ))}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// --- Споры ---

type Dispute = {
  id: string;
  reason: string;
  createdAt: string;
  aiSummary: { summary?: string; suggestedResolution?: string } | null;
  booking: { id: string; number: string; deposit: number };
};

function DisputeCard({ d, onDone }: { d: Dispute; onDone: () => unknown }) {
  const [capture, setCapture] = useState<number | null>(0);
  const [resolution, setResolution] = useState('');
  const [summary, setSummary] = useState(d.aiSummary);
  const [busy, setBusy] = useState(false);

  const askAi = () =>
    act(
      async () =>
        setSummary(
          await api<Dispute['aiSummary']>(`/ai/dispute-summary/${d.id}`, {
            method: 'POST',
            body: {},
          }),
        ),
      'Сводка готова',
      () => undefined,
    );

  const resolve = async () => {
    setBusy(true);
    await act(
      () =>
        api(`/admin/disputes/${d.id}/resolve`, {
          method: 'POST',
          body: { capture: capture ?? 0, resolution },
        }),
      'Спор решён',
      onDone,
    );
    setBusy(false);
  };

  return (
    <li className={`${card} grid gap-4 p-5`}>
      <div>
        <p className="text-sm text-muted">
          Бронь №{d.booking.number} · залог{' '}
          <span className="font-mono">{formatMoney(d.booking.deposit)}</span> ·{' '}
          {fmtDate(d.createdAt)}
        </p>
        <p className="mt-1 wrap-anywhere">{d.reason}</p>
      </div>
      {summary ? (
        <div className="rounded-[16px] bg-surface-2 p-4 text-sm">
          <p className="font-semibold">Сводка ИИ</p>
          {summary.summary && <p className="mt-1 wrap-anywhere">{summary.summary}</p>}
          {summary.suggestedResolution && (
            <p className="mt-2 text-muted wrap-anywhere">
              Предложение: {summary.suggestedResolution}
            </p>
          )}
        </div>
      ) : (
        <Button size="sm" variant="secondary" className="justify-self-start" onClick={askAi}>
          Сводка ИИ
        </Button>
      )}
      <div className="grid gap-3 sm:grid-cols-[200px_minmax(0,1fr)]">
        <Field label="Удержать из залога" hint={`до ${formatMoney(d.booking.deposit)}`}>
          <MoneyInput value={capture} onChange={setCapture} />
        </Field>
        <Field label="Решение" hint="Увидят обе стороны">
          <Textarea
            value={resolution}
            onChange={(e) => setResolution(e.target.value)}
            rows={2}
            maxLength={2000}
          />
        </Field>
      </div>
      <Button
        className="justify-self-start"
        loading={busy}
        disabled={resolution.trim().length < 5 || (capture ?? 0) > d.booking.deposit}
        onClick={resolve}
      >
        Решить спор
      </Button>
    </li>
  );
}

function Disputes() {
  const [data, load] = useList<Dispute[]>('/admin/disputes');
  if (!data) return <Skeleton className="h-64 w-full" />;
  if (data.length === 0)
    return (
      <EmptyState
        icon={<Inbox size={26} aria-hidden />}
        title="Открытых споров нет"
        text="Все решены."
      />
    );
  return (
    <ul className="grid gap-3">
      {data.map((d) => (
        <DisputeCard key={d.id} d={d} onDone={load} />
      ))}
    </ul>
  );
}

// --- Справочники ---

type Category = {
  id: string;
  slug: string;
  nameRu: string;
  nameUz: string;
  nameEn: string;
  icon: string;
  position: number;
  items: number;
};

const EMPTY_CAT = { slug: '', nameRu: '', nameUz: '', nameEn: '', icon: 'package', position: 0 };

function Categories() {
  const [data, load] = useList<Category[]>('/admin/categories');
  const [form, setForm] = useState(EMPTY_CAT);
  const set = (k: keyof typeof EMPTY_CAT) => (e: { target: { value: string } }) =>
    setForm((f) => ({
      ...f,
      [k]: k === 'position' ? Number(e.target.value) || 0 : e.target.value,
    }));

  return (
    <section className={`${card} grid grid-cols-[minmax(0,1fr)] gap-4 p-5`}>
      <h2 className="font-display text-xl font-bold">Категории</h2>
      {!data ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="text-left text-muted">
              <tr>
                <th className="py-2 font-medium">Название</th>
                <th className="py-2 font-medium">slug</th>
                <th className="py-2 font-medium">Иконка</th>
                <th className="py-2 text-right font-medium">Порядок</th>
                <th className="py-2 text-right font-medium">Вещей</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody>
              {data.map((c) => (
                <tr key={c.id} className="border-t border-line">
                  <td className="py-2">{c.nameRu}</td>
                  <td className="py-2 font-mono">{c.slug}</td>
                  <td className="py-2 font-mono">{c.icon}</td>
                  <td className="py-2 text-right font-mono">{c.position}</td>
                  <td className="py-2 text-right font-mono">{c.items}</td>
                  <td className="py-2 text-right">
                    {c.items === 0 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-danger"
                        onClick={() =>
                          act(
                            () => api(`/admin/categories/${c.id}`, { method: 'DELETE' }),
                            'Категория удалена',
                            load,
                          )
                        }
                      >
                        Удалить
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <form
        className="grid gap-3 sm:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault();
          void act(
            () => api('/admin/categories', { method: 'POST', body: form }),
            'Категория добавлена',
            async () => {
              setForm(EMPTY_CAT);
              await load();
            },
          );
        }}
      >
        <Field label="Название (RU)">
          <Input value={form.nameRu} onChange={set('nameRu')} required />
        </Field>
        <Field label="Название (UZ)">
          <Input value={form.nameUz} onChange={set('nameUz')} required />
        </Field>
        <Field label="Название (EN)">
          <Input value={form.nameEn} onChange={set('nameEn')} required />
        </Field>
        <Field label="slug" hint="латиница и дефис">
          <Input value={form.slug} onChange={set('slug')} required />
        </Field>
        <Field label="Иконка" hint="имя иконки lucide">
          <Input value={form.icon} onChange={set('icon')} required />
        </Field>
        <Field label="Порядок">
          <Input type="number" min={0} value={form.position} onChange={set('position')} />
        </Field>
        <Button type="submit" variant="secondary" className="justify-self-start">
          Добавить категорию
        </Button>
      </form>
    </section>
  );
}

type Promo = {
  id: string;
  code: string;
  percent: number | null;
  amount: number | null;
  validTo: string | null;
  maxUses: number | null;
  used: number;
  active: boolean;
};

function Promos() {
  const [data, load] = useList<Promo[]>('/admin/promos');
  const [code, setCode] = useState('');
  const [percent, setPercent] = useState('10');
  const [maxUses, setMaxUses] = useState('');

  return (
    <section className={`${card} grid grid-cols-[minmax(0,1fr)] gap-4 p-5`}>
      <h2 className="font-display text-xl font-bold">Промокоды</h2>
      {!data ? (
        <Skeleton className="h-32 w-full" />
      ) : data.length === 0 ? (
        <p className="text-muted">Промокодов пока нет.</p>
      ) : (
        <ul className="grid gap-2">
          {data.map((p) => {
            const off = !p.active;
            return (
              <li
                key={p.id}
                className="flex flex-wrap items-center gap-3 border-t border-line pt-2 text-sm"
              >
                <span className="font-mono font-semibold">{p.code}</span>
                <span>{p.percent ? `−${p.percent} %` : `−${formatMoney(p.amount ?? 0)}`}</span>
                <span className="text-muted">
                  использован {p.used}
                  {p.maxUses ? ` из ${p.maxUses}` : ''}
                </span>
                {off ? (
                  <Badge tone="neutral">выключен</Badge>
                ) : (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="ml-auto"
                    onClick={() =>
                      act(
                        () => api(`/admin/promos/${p.id}/disable`, { method: 'POST', body: {} }),
                        'Промокод выключен',
                        load,
                      )
                    }
                  >
                    Выключить
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <form
        className="grid gap-3 sm:grid-cols-[1fr_140px_160px_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          void act(
            () =>
              api('/admin/promos', {
                method: 'POST',
                body: {
                  code,
                  percent: Number(percent),
                  maxUses: maxUses ? Number(maxUses) : null,
                },
              }),
            'Промокод создан',
            async () => {
              setCode('');
              await load();
            },
          );
        }}
      >
        <Field label="Код">
          <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} required />
        </Field>
        <Field label="Скидка, %">
          <Input
            type="number"
            min={1}
            max={90}
            value={percent}
            onChange={(e) => setPercent(e.target.value)}
          />
        </Field>
        <Field label="Лимит использований">
          <Input
            type="number"
            min={1}
            value={maxUses}
            onChange={(e) => setMaxUses(e.target.value)}
            placeholder="без лимита"
          />
        </Field>
        <Button type="submit" variant="secondary">
          Создать
        </Button>
      </form>
    </section>
  );
}

// --- Журнал ---

type AuditRow = {
  id: string;
  action: string;
  target: string;
  payload: unknown;
  createdAt: string;
  admin: { id: string; name: string };
};

const ACTIONS: Record<string, string> = {
  'item.block': 'Заблокировал объявление',
  'item.unblock': 'Разблокировал объявление',
  'user.block': 'Заблокировал пользователя',
  'user.unblock': 'Разблокировал пользователя',
  'report.resolved': 'Принял жалобу',
  'report.rejected': 'Отклонил жалобу',
  'dispute.resolve': 'Решил спор',
  'category.create': 'Добавил категорию',
  'category.update': 'Изменил категорию',
  'category.delete': 'Удалил категорию',
  'promo.create': 'Создал промокод',
  'promo.disable': 'Выключил промокод',
};

function Audit() {
  const [data] = useList<AuditRow[]>('/admin/audit');
  if (!data) return <Skeleton className="h-64 w-full" />;
  if (data.length === 0)
    return (
      <EmptyState
        icon={<Inbox size={26} aria-hidden />}
        title="Журнал пуст"
        text="Действий ещё не было."
      />
    );
  return (
    <ul className={`${card} grid divide-y divide-line`}>
      {data.map((a) => (
        <li key={a.id} className="grid gap-1 p-4 text-sm sm:grid-cols-[160px_minmax(0,1fr)]">
          <span className="text-muted">{fmtDate(a.createdAt)}</span>
          <span className="min-w-0 wrap-anywhere">
            <b>{a.admin.name}</b>: {ACTIONS[a.action] ?? a.action}{' '}
            <span className="font-mono text-muted">{a.target}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
