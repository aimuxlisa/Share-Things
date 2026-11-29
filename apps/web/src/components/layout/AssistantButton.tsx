'use client';

import { MessageCircleQuestion, Send } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Dialog';
import { api, ApiError } from '@/lib/api';

type Turn = { q: string; a: string; sources: string[] };

const EXAMPLES = [
  'Как работает залог?',
  'Что взять в поход на 3 дня?',
  'Как выбрать дрель для дома?',
];

/** ИИ-помощник на каждой странице (Gemini): любые вопросы, правила сервиса — через RAG (14.5). */
export function AssistantButton() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const ask = async (q: string) => {
    if (!q.trim() || busy) return;
    setBusy(true);
    try {
      const r = await api<{ answer: string; sources: string[] }>('/ai/assistant', {
        method: 'POST',
        body: {
          question: q.trim(),
          // Последние реплики — чтобы помощник помнил контекст разговора.
          history: turns.slice(-5).flatMap((t) => [
            { role: 'user', text: t.q },
            { role: 'assistant', text: t.a.slice(0, 4000) },
          ]),
        },
      });
      setTurns((t) => [...t, { q: q.trim(), a: r.answer, sources: r.sources }]);
      if (input.current) input.current.value = '';
    } catch (e) {
      const a = e instanceof ApiError ? e.message : 'Не получилось ответить. Попробуйте позже.';
      setTurns((t) => [...t, { q: q.trim(), a, sources: [] }]);
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void ask(input.current?.value ?? '');
  };

  return (
    <Sheet
      title="Помощник ShareThings"
      description="ИИ на базе Gemini: отвечает на любые вопросы, в том числе о сервисе"
      trigger={
        <button
          type="button"
          aria-label="Задать вопрос помощнику"
          className="fixed right-5 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 grid size-12 place-items-center rounded-full bg-accent text-on-accent shadow-lg transition-transform active:scale-95 md:bottom-6 [.tma_&]:bottom-[calc(1.25rem+var(--tg-bottom,0px))]"
        >
          <MessageCircleQuestion size={22} aria-hidden />
        </button>
      }
    >
      <div className="grid gap-4" aria-live="polite">
        {turns.length === 0 && (
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((q) => (
              <Button key={q} variant="secondary" size="sm" onClick={() => void ask(q)}>
                {q}
              </Button>
            ))}
          </div>
        )}
        {turns.map((t, i) => (
          <div key={i} className="grid gap-2">
            <p className="justify-self-end rounded-2xl bg-surface-2 px-4 py-2 text-sm">{t.q}</p>
            <div className="grid gap-1 text-sm leading-relaxed">
              <p className="whitespace-pre-line">{t.a}</p>
              {t.sources.length > 0 && (
                <p className="text-xs text-muted">Раздел: {t.sources.join(', ')}</p>
              )}
            </div>
          </div>
        ))}
        {busy && <p className="text-sm text-muted">Думаю…</p>}
      </div>
      <form onSubmit={onSubmit} className="flex gap-2">
        <input
          ref={input}
          name="question"
          maxLength={2000}
          placeholder="Ваш вопрос"
          aria-label="Ваш вопрос"
          className="h-11 min-w-0 flex-1 rounded-full border border-line bg-surface px-4 text-[15px] placeholder:text-muted focus-visible:border-accent"
        />
        <Button type="submit" aria-label="Спросить" disabled={busy}>
          <Send size={18} aria-hidden />
        </Button>
      </form>
    </Sheet>
  );
}
