'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { passwordSchema, updateProfileSchema, type UpdateProfileInput } from '@sharethings/shared';
import { Camera, KeyRound, Mail, Send, ShieldAlert } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Avatar, Badge } from '@/components/ui/Display';
import { Field } from '@/components/ui/Field';
import { Switch } from '@/components/ui/Toggles';
import { Input, Textarea } from '@/components/ui/Input';
import { toast } from '@/components/ui/Toaster';
import { useAuth } from '@/features/auth/AuthProvider';
import { GoogleButton, TelegramButton } from '@/features/auth/ProviderButtons';
import { RequireAuth } from '@/features/auth/RequireAuth';
import type { Me } from '@/features/auth/types';
import { api, ApiError } from '@/lib/api';

const errorText = (e: unknown) => (e instanceof ApiError ? e.message : 'Что-то пошло не так');

export function SettingsScreen() {
  return (
    <RequireAuth>
      {(user) => (
        <div className="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-8 py-10">
          <h1 className="font-display text-4xl font-extrabold tracking-tight">Настройки</h1>
          <ProfileSection user={user} />
          <NotificationsSection user={user} />
          <LoginMethodsSection user={user} />
          <DangerSection />
        </div>
      )}
    </RequireAuth>
  );
}

function Section({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  return (
    <section className="rounded-[var(--radius-card)] border border-line bg-surface p-6 sm:p-8">
      <h2 className="font-display text-xl font-bold">{title}</h2>
      {text && <p className="mt-1 text-muted">{text}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

/* ---------- Уведомления (TASKS 15.7) ---------- */

type Channel = 'notifyWeb' | 'notifyTelegram' | 'notifyEmail';

/** Каналы уведомлений. Почта пока без отправителя — переключатель выключен. */
function NotificationsSection({ user }: { user: Me }) {
  const [prefs, setPrefs] = useState<Record<Channel, boolean>>({
    notifyWeb: user.notifyWeb,
    notifyTelegram: user.notifyTelegram,
    notifyEmail: user.notifyEmail,
  });

  const change = async (key: Channel, value: boolean) => {
    const prev = prefs[key];
    setPrefs((p) => ({ ...p, [key]: value }));
    try {
      await api('/users/me', { method: 'PATCH', body: { [key]: value } });
    } catch (e) {
      setPrefs((p) => ({ ...p, [key]: prev }));
      toast.error(errorText(e));
    }
  };

  return (
    <Section title="Уведомления" text="Где присылать сообщения о бронях, оплате и напоминания.">
      <div className="grid gap-5">
        <Switch
          label="На сайте"
          checked={prefs.notifyWeb}
          onCheckedChange={(v) => void change('notifyWeb', v)}
        />
        <Switch
          label="В Telegram-боте (работает после привязки бота)"
          checked={prefs.notifyTelegram}
          onCheckedChange={(v) => void change('notifyTelegram', v)}
        />
        <Switch label="На почту — скоро" checked={prefs.notifyEmail} disabled />
      </div>
    </Section>
  );
}

/* ---------- Профиль ---------- */

function ProfileSection({ user }: { user: Me }) {
  const { setUser } = useAuth();
  const form = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      name: user.name,
      city: user.city ?? '',
      bio: user.bio ?? '',
      phone: user.phone ?? undefined,
    },
  });
  const e = form.formState.errors;

  const save = form.handleSubmit(async (v) => {
    try {
      setUser(
        await api<Me>('/users/me', {
          method: 'PATCH',
          body: { ...v, phone: v.phone || undefined },
        }),
      );
      toast.success('Профиль сохранён');
    } catch (err) {
      toast.error(errorText(err));
    }
  });

  return (
    <Section
      title="Профиль"
      text="Эти данные видят другие пользователи. Телефон — только после оплаты брони."
    >
      <div className="mb-6 flex items-center gap-4">
        <Avatar name={user.name} src={user.avatarUrl ?? undefined} size="lg" />
        <AvatarUpload />
      </div>
      <form noValidate onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <Field label="Имя" error={e.name?.message}>
          <Input autoComplete="name" {...form.register('name')} />
        </Field>
        <Field label="Город" error={e.city?.message}>
          <Input autoComplete="address-level2" {...form.register('city')} />
        </Field>
        <Field
          label="Телефон"
          hint="+998 90 123 45 67 без пробелов"
          error={e.phone?.message}
          className="sm:col-span-2"
        >
          <Input
            type="tel"
            autoComplete="tel"
            {...form.register('phone', {
              setValueAs: (v: string) => v.replace(/[\s()-]/g, '') || undefined,
            })}
          />
        </Field>
        <Field label="О себе" error={e.bio?.message} className="sm:col-span-2">
          <Textarea maxLength={500} {...form.register('bio')} />
        </Field>
        <div className="sm:col-span-2">
          <Button type="submit" loading={form.formState.isSubmitting}>
            Сохранить
          </Button>
        </div>
      </form>
    </Section>
  );
}

type Signature = {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
};

/** Загрузка аватара напрямую в Cloudinary по подписи от API (D-08). */
function AvatarUpload() {
  const { setUser } = useAuth();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const upload = async (file: File) => {
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
      toast.error('Нужна картинка до 5 МБ');
      return;
    }
    setBusy(true);
    try {
      const sig = await api<Signature>('/users/me/avatar/sign', { method: 'POST' });
      const fd = new FormData();
      fd.append('file', file);
      fd.append('api_key', sig.apiKey);
      fd.append('timestamp', String(sig.timestamp));
      fd.append('folder', sig.folder);
      fd.append('signature', sig.signature);
      const r = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`, {
        method: 'POST',
        body: fd,
      });
      if (!r.ok) throw new Error('upload');
      const { secure_url } = (await r.json()) as { secure_url: string };
      // Квадрат 256 px с фокусом на лице — сразу нужный размер для аватара.
      const avatarUrl = secure_url.replace(
        '/upload/',
        '/upload/c_fill,g_face,w_256,h_256,f_auto,q_auto/',
      );
      setUser(await api<Me>('/users/me', { method: 'PATCH', body: { avatarUrl } }));
      toast.success('Фото обновлено');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Не удалось загрузить фото');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="sr-only"
        aria-label="Выбрать фото профиля"
        onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
      />
      <Button variant="secondary" size="sm" loading={busy} onClick={() => input.current?.click()}>
        <Camera size={16} aria-hidden /> Сменить фото
      </Button>
    </>
  );
}

/* ---------- Способы входа (AC-01) ---------- */

function LoginMethodsSection({ user }: { user: Me }) {
  const { setUser } = useAuth();
  const has = (p: Me['providers'][number]) => user.providers.includes(p);
  const only = user.providers.length <= 1;

  const act = async (fn: () => Promise<Me>, ok: string) => {
    try {
      setUser(await fn());
      toast.success(ok);
    } catch (err) {
      toast.error(errorText(err));
    }
  };
  const unlink = (p: string) =>
    act(() => api<Me>(`/auth/identities/${p}`, { method: 'DELETE' }), 'Способ входа отключён');

  return (
    <Section
      title="Способы входа"
      text="Подключите несколько — войдёте в тот же аккаунт любым из них."
    >
      <ul className="grid gap-3">
        <Method
          icon={<Mail size={20} aria-hidden />}
          title="Email и пароль"
          detail={user.email ?? 'Email не указан'}
          connected={has('password')}
          action={
            has('password') && !only ? (
              <Button variant="ghost" size="sm" onClick={() => unlink('password')}>
                Отключить
              </Button>
            ) : null
          }
        />
        <Method
          icon={
            <span className="font-display font-bold" aria-hidden>
              G
            </span>
          }
          title="Google"
          connected={has('google')}
          action={
            has('google') ? (
              !only && (
                <Button variant="ghost" size="sm" onClick={() => unlink('google')}>
                  Отключить
                </Button>
              )
            ) : (
              <div className="w-full sm:w-64">
                <GoogleButton
                  onCredential={(credential) =>
                    act(
                      () => api<Me>('/auth/link/google', { method: 'POST', body: { credential } }),
                      'Google подключён',
                    )
                  }
                />
              </div>
            )
          }
        />
        <Method
          icon={<Send size={20} aria-hidden />}
          title="Telegram"
          detail="Нужен для уведомлений бота о бронях"
          connected={has('telegram')}
          action={
            has('telegram') ? (
              !only && (
                <Button variant="ghost" size="sm" onClick={() => unlink('telegram')}>
                  Отключить
                </Button>
              )
            ) : (
              <div className="w-full sm:w-64">
                <TelegramButton
                  onAuth={(data) =>
                    act(
                      () => api<Me>('/auth/link/telegram', { method: 'POST', body: data }),
                      'Telegram подключён',
                    )
                  }
                />
                {/* Запасной путь без виджета: бот сам привяжет чат (TASKS 13.2). */}
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-2 w-full"
                  onClick={() =>
                    api<{ url: string }>('/telegram/link', { method: 'POST' })
                      .then(({ url }) => window.open(url, '_blank', 'noopener'))
                      .catch((e) =>
                        toast.error(e instanceof ApiError ? e.message : 'Бот не настроен'),
                      )
                  }
                >
                  Привязать через бота
                </Button>
              </div>
            )
          }
        />
      </ul>
      <PasswordForm hasPassword={user.hasPassword} canSet={!!user.email} />
    </Section>
  );
}

function Method({
  icon,
  title,
  detail,
  connected,
  action,
}: {
  icon: ReactNode;
  title: string;
  detail?: string;
  connected: boolean;
  action: ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center gap-4 rounded-[var(--radius-ctl)] border border-line p-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-text">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 font-semibold">
          {title}
          {connected ? <Badge tone="signal">Подключён</Badge> : <Badge>Не подключён</Badge>}
        </p>
        {detail && <p className="truncate text-sm text-muted">{detail}</p>}
      </div>
      {action}
    </li>
  );
}

function PasswordForm({ hasPassword, canSet }: { hasPassword: boolean; canSet: boolean }) {
  const { setUser } = useAuth();
  const schema = z.object({ currentPassword: z.string().optional(), newPassword: passwordSchema });
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });
  if (!canSet) return null;

  const save = form.handleSubmit(async (v) => {
    try {
      setUser(await api<Me>('/auth/password', { method: 'PUT', body: v }));
      form.reset({ currentPassword: '', newPassword: '' });
      toast.success(hasPassword ? 'Пароль изменён' : 'Пароль установлен');
    } catch (err) {
      toast.error(errorText(err));
    }
  });

  return (
    <form
      noValidate
      onSubmit={save}
      className="mt-6 grid gap-4 border-t border-line pt-6 sm:grid-cols-2"
    >
      <p className="flex items-center gap-2 font-semibold sm:col-span-2">
        <KeyRound size={18} aria-hidden />{' '}
        {hasPassword ? 'Сменить пароль' : 'Задать пароль для входа по email'}
      </p>
      {hasPassword && (
        <Field label="Текущий пароль">
          <Input
            type="password"
            autoComplete="current-password"
            {...form.register('currentPassword')}
          />
        </Field>
      )}
      <Field
        label="Новый пароль"
        hint="Минимум 8 символов, буква и цифра"
        error={form.formState.errors.newPassword?.message}
      >
        <Input type="password" autoComplete="new-password" {...form.register('newPassword')} />
      </Field>
      <div className="sm:col-span-2">
        <Button type="submit" variant="secondary" loading={form.formState.isSubmitting}>
          Сохранить пароль
        </Button>
      </div>
    </form>
  );
}

/* ---------- Удаление аккаунта (TASKS 4.9) ---------- */

function DangerSection() {
  const { logout } = useAuth();
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    try {
      await api('/users/me', { method: 'DELETE' });
      await logout();
      // Полная навигация: иначе RequireAuth увидит выход раньше и отправит на /auth.
      window.location.replace('/');
    } catch (err) {
      toast.error(errorText(err));
      setBusy(false);
    }
  };

  return (
    <Section
      title="Удаление аккаунта"
      text="Личные данные будут стёрты, объявления сняты с публикации. Отзывы и история сделок у других участников останутся без вашего имени."
    >
      <Dialog
        trigger={
          <Button variant="danger">
            <ShieldAlert size={16} aria-hidden /> Удалить аккаунт
          </Button>
        }
        title="Удалить аккаунт?"
        description="Это действие нельзя отменить. Войти в этот аккаунт больше не получится."
      >
        <div className="flex justify-end gap-3">
          <Button variant="danger" loading={busy} onClick={remove}>
            Да, удалить навсегда
          </Button>
        </div>
      </Dialog>
    </Section>
  );
}
