'use client';

import { formatMoney } from '@sharethings/shared';
import { Check, MapPin, Phone, Sparkles, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Textarea } from '@/components/ui/Input';
import { toast } from '@/components/ui/Toaster';
import { api, ApiError } from '@/lib/api';
import { ProtocolCamera, type ProtocolDraft } from './ProtocolCamera';
import type { Booking, Protocol } from './types';
import { uploadPhoto } from './uploadPhoto';

const TITLE = { handover: 'Протокол выдачи', return: 'Протокол возврата' } as const;

const fail = (e: unknown, text: string) => toast.error(e instanceof ApiError ? e.message : text);

/** Передача, возврат, закрытие и спор (TASKS 10.1–10.6). */
export function DealBlock({ booking: b, onChange }: { booking: Booking; onChange: () => void }) {
  const kind = b.status === 'paid' ? 'handover' : b.status === 'handed_over' ? 'return' : null;
  const canDispute = b.status === 'handed_over' || b.status === 'returned';

  return (
    <>
      {b.contact && <Contact contact={b.contact} role={b.role} />}
      {kind && (
        <ProtocolStep
          key={kind}
          kind={kind}
          booking={b}
          protocol={b.protocols?.find((p) => p.kind === kind)}
          onChange={onChange}
        />
      )}
      {b.status === 'returned' && <DamageCheck id={b.id} />}
      {b.status === 'returned' && b.role === 'owner' && <Complete id={b.id} onChange={onChange} />}
      {canDispute && <DisputeForm id={b.id} onChange={onChange} />}
      {b.dispute && <DisputeInfo dispute={b.dispute} />}
      {b.protocols
        ?.filter((p) => p.kind !== kind)
        .map((p) => (
          <ProtocolView key={p.kind} protocol={p} />
        ))}
    </>
  );
}

function Contact({ contact: c, role }: { contact: NonNullable<Booking['contact']>; role: string }) {
  const map = `https://yandex.ru/maps/?pt=${c.lng},${c.lat}&z=16&l=map`;
  return (
    <section className="grid gap-2 rounded-[var(--radius-card)] border border-line p-4 text-sm">
      <p className="font-semibold">{role === 'renter' ? 'Где забрать' : 'Контакты арендатора'}</p>
      {role === 'renter' && (
        <a href={map} target="_blank" rel="noreferrer" className="flex gap-2 hover:underline">
          <MapPin size={16} className="mt-0.5 shrink-0" aria-hidden />
          <span className="wrap-anywhere">{c.address}</span>
        </a>
      )}
      {c.phone ? (
        <a href={`tel:${c.phone}`} className="flex items-center gap-2 font-mono hover:underline">
          <Phone size={16} aria-hidden /> {c.phone}
        </a>
      ) : (
        <p className="text-muted">Телефон не указан — пишите в чат сделки</p>
      )}
    </section>
  );
}

function ProtocolStep({
  kind,
  booking: b,
  protocol: p,
  onChange,
}: {
  kind: 'handover' | 'return';
  booking: Booking;
  protocol?: Protocol;
  onChange: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const mine = b.role === 'owner' ? p?.confirmedByOwner : p?.confirmedByRenter;

  const save = async (draft: ProtocolDraft) => {
    try {
      await api(`/bookings/${b.id}/protocols/${kind}`, { method: 'PUT', body: draft });
      toast.success('Протокол отправлен на подтверждение');
      setEditing(false);
      onChange();
    } catch (e) {
      fail(e, 'Не удалось сохранить протокол');
    }
  };

  const confirm = async () => {
    setBusy(true);
    try {
      await api(`/bookings/${b.id}/protocols/${kind}/confirm`, { method: 'POST' });
      toast.success(kind === 'handover' ? 'Вещь передана' : 'Вещь возвращена');
    } catch (e) {
      fail(e, 'Не удалось подтвердить');
    } finally {
      setBusy(false);
      onChange();
    }
  };

  return (
    <section
      aria-label={TITLE[kind]}
      className="grid gap-4 rounded-[var(--radius-card)] border border-line p-4"
    >
      <div>
        <h2 className="font-display text-lg font-bold">{TITLE[kind]}</h2>
        <p className="text-sm text-muted">
          {!p
            ? 'Снимите вещь при встрече — фото защищают обе стороны в споре'
            : mine
              ? 'Ждём подтверждения второй стороны'
              : 'Проверьте фото и чек-лист, затем подтвердите'}
        </p>
      </div>
      {!p || editing ? (
        <ProtocolCamera initial={p} submitLabel="Отправить протокол" onSubmit={save} />
      ) : (
        <>
          <ProtocolBody protocol={p} />
          {!mine && (
            <Button size="lg" loading={busy} onClick={confirm}>
              <Check size={16} aria-hidden /> Подтверждаю
            </Button>
          )}
          <Button variant="ghost" onClick={() => setEditing(true)}>
            Переснять протокол
          </Button>
        </>
      )}
    </section>
  );
}

function ProtocolBody({ protocol: p }: { protocol: Protocol }) {
  return (
    <div className="grid gap-3">
      <ul className="grid grid-cols-4 gap-2">
        {p.photos.map((url, i) => (
          <li key={i} className="aspect-square overflow-hidden rounded-lg border border-line">
            <a href={url} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element -- снимок протокола */}
              <img src={url} alt={`Фото ${i + 1}`} className="size-full object-cover" />
            </a>
          </li>
        ))}
      </ul>
      <ul className="grid gap-1 text-sm">
        {p.checklist.map((c) => (
          <li key={c.label} className={c.ok ? '' : 'text-danger'}>
            {c.ok ? '✓' : '✗'} {c.label}
          </li>
        ))}
      </ul>
      {p.note && <p className="text-sm wrap-anywhere">{p.note}</p>}
      <p className="text-xs text-muted">
        Владелец: {p.confirmedByOwner ? 'подтвердил' : 'ждём'} · Арендатор:{' '}
        {p.confirmedByRenter ? 'подтвердил' : 'ждём'}
      </p>
    </div>
  );
}

function ProtocolView({ protocol: p }: { protocol: Protocol }) {
  return (
    <details className="rounded-[var(--radius-card)] border border-line p-4">
      <summary className="cursor-pointer font-semibold">{TITLE[p.kind]}</summary>
      <div className="mt-3">
        <ProtocolBody protocol={p} />
      </div>
    </details>
  );
}

type Damage = {
  changes: { area: string; severity: 'low' | 'medium' | 'high'; note: string }[];
  confidence: number;
};
const SEVERITY = { low: 'незначительно', medium: 'заметно', high: 'серьёзно' } as const;

/** TASKS 14.7: ИИ сравнивает фото выдачи и возврата. Это подсказка, решают люди. */
function DamageCheck({ id }: { id: string }) {
  const [res, setRes] = useState<Damage | null>(null);
  const [busy, setBusy] = useState(false);
  if (!res) {
    return (
      <Button
        variant="secondary"
        loading={busy}
        onClick={async () => {
          setBusy(true);
          try {
            setRes(await api<Damage>(`/ai/damage-check/${id}`, { method: 'POST' }));
          } catch (e) {
            fail(e, 'Сравнение недоступно, сверьте фото вручную');
          } finally {
            setBusy(false);
          }
        }}
      >
        <Sparkles size={16} aria-hidden /> Сравнить фото до и после
      </Button>
    );
  }
  return (
    <section className="grid gap-2 rounded-2xl border border-line bg-surface p-4 text-sm">
      <p className="font-semibold">
        {res.changes.length ? 'Возможные изменения' : 'Заметных изменений не найдено'}
      </p>
      {res.changes.map((c, i) => (
        <p key={i}>
          {c.area} ({SEVERITY[c.severity]}): <span className="text-muted">{c.note}</span>
        </p>
      ))}
      <p className="text-xs text-muted">
        Подсказка ИИ, уверенность {Math.round(res.confidence * 100)} %. Решение принимаете вы.
      </p>
    </section>
  );
}

function Complete({ id, onChange }: { id: string; onChange: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="lg"
      loading={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await api(`/bookings/${id}/complete`, { method: 'POST' });
          toast.success('Сделка завершена, холд залога снят');
        } catch (e) {
          fail(e, 'Не удалось завершить сделку');
        } finally {
          setBusy(false);
          onChange();
        }
      }}
    >
      Претензий нет — завершить
    </Button>
  );
}

function DisputeForm({ id, onChange }: { id: string; onChange: () => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  if (!open) {
    return (
      <Button variant="ghost" onClick={() => setOpen(true)}>
        <TriangleAlert size={16} aria-hidden /> Открыть спор
      </Button>
    );
  }

  const submit = async () => {
    setBusy(true);
    try {
      await api(`/bookings/${id}/dispute`, { method: 'POST', body: { reason, photos } });
      toast.success('Спор открыт — администратор свяжется с обеими сторонами');
      onChange();
    } catch (e) {
      fail(e, 'Не удалось открыть спор');
      setBusy(false);
    }
  };

  return (
    <section className="grid gap-3 rounded-[var(--radius-card)] border border-line p-4">
      <h2 className="font-display text-lg font-bold">Спор</h2>
      <p className="text-sm text-muted">
        Залог останется замороженным, пока администратор не примет решение.
      </p>
      <Field label="Что случилось" hint="Минимум 10 символов">
        <Textarea
          value={reason}
          rows={4}
          maxLength={2000}
          onChange={(e) => setReason(e.target.value)}
        />
      </Field>
      <label className="text-sm">
        <span className="font-semibold">Фото-доказательства</span> (до 6)
        <input
          type="file"
          accept="image/*"
          multiple
          className="mt-2 block w-full text-sm"
          onChange={async (e) => {
            const files = [...(e.target.files ?? [])].slice(0, 6 - photos.length);
            try {
              const urls = await Promise.all(files.map(uploadPhoto));
              setPhotos((p) => [...p, ...urls]);
            } catch {
              toast.error('Часть фото не загрузилась');
            }
          }}
        />
      </label>
      {photos.length > 0 && <p className="text-sm text-muted">Загружено фото: {photos.length}</p>}
      <div className="flex gap-2">
        <Button loading={busy} disabled={reason.trim().length < 10} onClick={submit}>
          Отправить
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Отмена
        </Button>
      </div>
    </section>
  );
}

function DisputeInfo({ dispute: d }: { dispute: NonNullable<Booking['dispute']> }) {
  return (
    <section className="grid gap-1 rounded-[var(--radius-card)] border border-line p-4 text-sm">
      <p className="font-semibold">{d.status === 'open' ? 'Спор на рассмотрении' : 'Спор решён'}</p>
      <p className="wrap-anywhere text-muted">{d.reason}</p>
      {d.resolution && <p className="wrap-anywhere">Решение: {d.resolution}</p>}
      {d.captured !== null && (
        <p>
          Удержано из залога: <span className="font-mono">{formatMoney(d.captured)}</span>
        </p>
      )}
    </section>
  );
}
