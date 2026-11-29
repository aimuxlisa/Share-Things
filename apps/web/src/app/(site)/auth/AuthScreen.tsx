'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  loginSchema,
  registerSchema,
  type LoginInput,
  type RegisterInput,
} from '@sharethings/shared';
import { ShieldCheck } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm, type FieldValues, type Path, type UseFormReturn } from 'react-hook-form';
import { PosterTitle } from '@/components/home/PosterTitle';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/Tabs';
import { useAuth } from '@/features/auth/AuthProvider';
import { GoogleButton, TelegramButton } from '@/features/auth/ProviderButtons';
import { ApiError } from '@/lib/api';

/** Безопасный адрес возврата: только внутренние пути. */
function safeNext(next: string | null) {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
}

/** Ошибки сервера → поля формы или общее сообщение. */
function applyServerError<T extends FieldValues>(
  e: unknown,
  form: UseFormReturn<T>,
  setCommon: (m: string) => void,
) {
  if (e instanceof ApiError) {
    if (e.code === 'EMAIL_TAKEN') {
      form.setError('email' as Path<T>, { message: e.message });
      return;
    }
    if (e.details) {
      for (const [field, msgs] of Object.entries(e.details)) {
        if (msgs?.[0]) form.setError(field as Path<T>, { message: msgs[0] });
      }
    }
    setCommon(e.message);
    return;
  }
  setCommon('Не удалось связаться с сервером');
}

export function AuthScreen() {
  const auth = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const [tab, setTab] = useState(params.get('tab') === 'register' ? 'register' : 'login');
  const [common, setCommon] = useState('');

  useEffect(() => {
    if (auth.status === 'authenticated') router.replace(next);
  }, [auth.status, next, router]);

  const loginForm = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });
  const registerForm = useForm<RegisterInput>({ resolver: zodResolver(registerSchema) });

  const run = async (fn: () => Promise<unknown>, onError?: (e: unknown) => void) => {
    setCommon('');
    try {
      await fn();
    } catch (e) {
      if (onError) onError(e);
      else setCommon(e instanceof ApiError ? e.message : 'Не удалось войти');
    }
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-10 py-10 lg:grid-cols-[1fr_minmax(0,460px)] lg:py-16">
      <section className="hidden lg:block">
        <PosterTitle as="h2" className="text-[clamp(3rem,6vw,5.5rem)]" />
        <ul className="mt-10 grid max-w-md gap-4 text-lg">
          {[
            'Залог замораживается, а не списывается',
            'Фото при выдаче и возврате решают споры',
            'Уведомления о бронях — прямо в Telegram',
          ].map((t) => (
            <li key={t} className="flex items-start gap-3">
              <ShieldCheck size={22} className="mt-0.5 shrink-0 text-accent-text" aria-hidden />
              {t}
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-[var(--radius-card)] border border-line bg-surface p-6 sm:p-8">
        <h1 className="font-display text-3xl font-bold tracking-tight">
          {tab === 'login' ? 'С возвращением' : 'Создать аккаунт'}
        </h1>
        <p className="mt-2 text-muted">Один аккаунт для сайта, Telegram Mini App и бота.</p>

        <div className="mt-6 grid gap-3">
          <GoogleButton onCredential={(c) => run(() => auth.loginGoogle(c))} />
          <TelegramButton onAuth={(u) => run(() => auth.loginTelegram(u))} />
        </div>

        <div className="my-6 flex items-center gap-3 text-sm text-muted">
          <span className="h-px flex-1 bg-line" /> или по email{' '}
          <span className="h-px flex-1 bg-line" />
        </div>

        <Tabs value={tab} onValueChange={(v) => (setTab(v), setCommon(''))}>
          <TabsList className="w-full">
            <TabsTrigger value="login" className="flex-1">
              Вход
            </TabsTrigger>
            <TabsTrigger value="register" className="flex-1">
              Регистрация
            </TabsTrigger>
          </TabsList>

          <TabsContent value="login">
            <form
              noValidate
              className="grid gap-4"
              onSubmit={loginForm.handleSubmit((v) =>
                run(
                  () => auth.login(v),
                  (e) => applyServerError(e, loginForm, setCommon),
                ),
              )}
            >
              <Field label="Email" error={loginForm.formState.errors.email?.message}>
                <Input type="email" autoComplete="email" {...loginForm.register('email')} />
              </Field>
              <Field label="Пароль" error={loginForm.formState.errors.password?.message}>
                <Input
                  type="password"
                  autoComplete="current-password"
                  {...loginForm.register('password')}
                />
              </Field>
              <Button type="submit" size="lg" loading={loginForm.formState.isSubmitting}>
                Войти
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="register">
            <form
              noValidate
              className="grid gap-4"
              onSubmit={registerForm.handleSubmit((v) =>
                run(
                  () => auth.register(v),
                  (e) => applyServerError(e, registerForm, setCommon),
                ),
              )}
            >
              <Field label="Имя" error={registerForm.formState.errors.name?.message}>
                <Input autoComplete="name" {...registerForm.register('name')} />
              </Field>
              <Field label="Email" error={registerForm.formState.errors.email?.message}>
                <Input type="email" autoComplete="email" {...registerForm.register('email')} />
              </Field>
              <Field
                label="Пароль"
                hint="Минимум 8 символов, буква и цифра"
                error={registerForm.formState.errors.password?.message}
              >
                <Input
                  type="password"
                  autoComplete="new-password"
                  {...registerForm.register('password')}
                />
              </Field>
              <Button type="submit" size="lg" loading={registerForm.formState.isSubmitting}>
                Создать аккаунт
              </Button>
            </form>
          </TabsContent>
        </Tabs>

        {common && (
          <p role="alert" className="mt-4 text-sm text-danger">
            {common}
          </p>
        )}
      </section>
    </div>
  );
}
