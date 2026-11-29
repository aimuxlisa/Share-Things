import { readdirSync, readFileSync } from 'node:fs';
import { z } from 'zod';
import { ITEM_CONDITIONS } from '@sharethings/shared';
import type { PrismaClient } from '../../generated/prisma/client';
import { notConfigured, notFound } from '../../lib/errors';
import { toImage, type Ai } from './client';
import { moderateRules, parseSearch, priceRange, type SearchFilters } from './fallback';
import * as P from './prompts';

const S = { type: 'STRING' } as const;
const N = { type: 'NUMBER' } as const;
const obj = (properties: Record<string, unknown>, required: string[]) => ({
  type: 'OBJECT',
  properties,
  required,
});

const categoriesOf = (prisma: PrismaClient) =>
  prisma.category.findMany({ select: { slug: true, nameRu: true }, orderBy: { position: 'asc' } });
const catList = (cs: { slug: string; nameRu: string }[]) =>
  cs.map((c) => `${c.slug} — ${c.nameRu}`).join('\n');

// --- 14.2 Поиск на естественном языке ---

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const searchOut = z.object({
  query: z.string().max(80).optional(),
  categorySlug: z.string().max(64).optional(),
  priceMax: z.number().int().positive().max(1_000_000).optional(),
  from: day.optional(),
  to: day.optional(),
  explanation: z.string().max(300),
});

export async function aiSearch(prisma: PrismaClient, ai: Ai, text: string, userId?: string) {
  const cats = await categoriesOf(prisma);
  const today = new Date().toISOString().slice(0, 10);
  const res = await ai.ask(
    {
      system: P.SEARCH.replace('{today}', today),
      prompt: `Категории:\n${catList(cats)}\n\nЗапрос: ${text}`,
      responseSchema: obj(
        { query: S, categorySlug: S, priceMax: N, from: S, to: S, explanation: S },
        ['explanation'],
      ),
    },
    searchOut,
    userId,
  );
  const known = new Set(cats.map((c) => c.slug));
  const filters: SearchFilters = res
    ? { ...res, categorySlug: known.has(res.categorySlug ?? '') ? res.categorySlug : undefined }
    : parseSearch(text, cats);
  if (filters.from && filters.to && filters.from > filters.to) {
    delete filters.from;
    delete filters.to;
  }
  return { ...filters, ai: Boolean(res) };
}

// --- 14.3 Описание по фото ---

const describeOut = z.object({
  title: z.string().min(3).max(120),
  description: z.string().min(20).max(4000),
  categorySlug: z.string().max(64),
  condition: z.enum(ITEM_CONDITIONS),
  tags: z.array(z.string().max(30)).max(5).default([]),
});

export async function aiDescribe(
  prisma: PrismaClient,
  ai: Ai,
  photos: string[],
  hint: string | undefined,
  userId: string,
) {
  if (!ai.enabled) throw notConfigured('ИИ');
  const images = (await Promise.all(photos.slice(0, 4).map((u) => toImage(u)))).filter(
    (i) => i !== null,
  );
  if (!images.length) throw notFound('Не удалось прочитать фото');
  const cats = await categoriesOf(prisma);
  const res = await ai.ask(
    {
      system: P.DESCRIBE,
      prompt: `Категории:\n${catList(cats)}\n\nПодсказка владельца: ${hint || 'нет'}`,
      images,
      responseSchema: obj(
        {
          title: S,
          description: S,
          categorySlug: S,
          condition: S,
          tags: { type: 'ARRAY', items: S },
        },
        ['title', 'description', 'categorySlug', 'condition'],
      ),
    },
    describeOut,
    userId,
  );
  if (!res) throw notConfigured('ИИ');
  const category = await prisma.category.findUnique({
    where: { slug: res.categorySlug },
    select: { id: true },
  });
  return { ...res, categoryId: category?.id ?? null };
}

// --- 14.4 Подсказка цены (копейки) ---

const priceOut = z.object({
  min: z.number().positive(),
  max: z.number().positive(),
  recommended: z.number().positive(),
  reasoning: z.string().max(300),
});

export async function aiPrice(
  prisma: PrismaClient,
  ai: Ai,
  input: { categoryId: string; title?: string; condition?: string; estimatedValue?: number },
  userId: string,
) {
  const similar = await prisma.item.findMany({
    where: { categoryId: input.categoryId, status: 'active' },
    orderBy: { ratingCount: 'desc' },
    take: 10,
    select: { title: true, pricePerDay: true, estimatedValue: true },
  });
  const base = priceRange(similar.map((i) => Number(i.pricePerDay)));
  const rub = (k: number | bigint) => Math.round(Number(k) / 100);

  const res = await ai.ask(
    {
      system: P.PRICE,
      prompt:
        `Вещь: ${input.title ?? 'не указана'}, состояние ${input.condition ?? 'не указано'}, ` +
        `стоимость ${input.estimatedValue ? `${rub(input.estimatedValue)} сум` : 'не указана'}.\n` +
        `Похожие (сум/день, стоимость сум):\n` +
        similar
          .map((i) => `${i.title}: ${rub(i.pricePerDay)}, ${rub(i.estimatedValue)}`)
          .join('\n'),
      responseSchema: obj({ min: N, max: N, recommended: N, reasoning: S }, [
        'min',
        'max',
        'recommended',
        'reasoning',
      ]),
    },
    priceOut,
    userId,
  );
  if (res && res.min <= res.recommended && res.recommended <= res.max) {
    const k = (v: number) => Math.round(v) * 100;
    return {
      min: k(res.min),
      max: k(res.max),
      recommended: k(res.recommended),
      reasoning: res.reasoning,
      similar: similar.length,
      ai: true,
    };
  }
  if (base) {
    return {
      ...base,
      reasoning: `Медиана ${similar.length} похожих объявлений в этой категории.`,
      similar: similar.length,
      ai: false,
    };
  }
  if (input.estimatedValue) {
    const v = input.estimatedValue;
    const r = (p: number) => Math.round((v * p) / 10_000) * 100;
    return {
      min: r(2),
      max: r(5),
      recommended: r(3),
      reasoning: 'Похожих объявлений пока нет: обычно аренда стоит 2–5 % стоимости вещи в день.',
      similar: 0,
      ai: false,
    };
  }
  return null;
}

// --- 14.5 Ассистент (RAG по knowledge/*.md) ---

type Chunk = { title: string; text: string; stems: Set<string>; head: Set<string> };
const stems = (t: string) =>
  new Set(
    t
      .toLowerCase()
      .replace(/ё/g, 'е')
      .split(/[^\p{L}\d]+/u)
      .filter((w) => w.length > 2)
      .map((w) => w.slice(0, 5)),
  );

let chunks: Chunk[] | null = null;
function knowledge(): Chunk[] {
  if (chunks) return chunks;
  const dir = new URL('../../../../../knowledge/', import.meta.url);
  chunks = readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .flatMap((f) =>
      readFileSync(new URL(f, dir), 'utf8')
        .split(/^## /m)
        .slice(1)
        .map((part) => {
          const [title = '', ...rest] = part.split('\n');
          const text = rest.join('\n').trim();
          return { title: title.trim(), text, stems: stems(text), head: stems(title) };
        }),
    );
  return chunks;
}

/** Лучшие выдержки по совпадению основ слов (без векторной БД, D-36). */
export function retrieve(question: string, k = 3) {
  const q = stems(question);
  return knowledge()
    .map((c) => ({
      c,
      // Совпадение с заголовком раздела весит больше, чем с текстом.
      score: [...q].reduce((n, w) => n + (c.head.has(w) ? 3 : 0) + (c.stems.has(w) ? 1 : 0), 0),
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((x) => x.c);
}

const assistantOut = z.object({
  answer: z.string().min(1).max(8000),
  sources: z.array(z.string().max(120)).max(5).default([]),
});

const SUPPORT = 'Не нашёл ответа в правилах. Напишите в поддержку через настройки профиля.';

export type ChatTurn = { role: 'user' | 'assistant'; text: string };

/**
 * Помощник на каждой странице: отвечает на любые вопросы как обычный чат Gemini.
 * Если вопрос про сервис, в запрос добавляются найденные выдержки из правил (RAG, 14.5).
 * Без ключа ИИ — только ответ из правил.
 */
export async function aiAssistant(
  ai: Ai,
  question: string,
  userId?: string,
  history: ChatTurn[] = [],
) {
  const found = retrieve(question);
  const rules = found.length
    ? `Выдержки из правил ShareThings:\n${found.map((c) => `## ${c.title}\n${c.text}`).join('\n\n')}\n\n`
    : '';
  const dialog = history.length
    ? `Предыдущие сообщения:\n${history
        .map((t) => `${t.role === 'user' ? 'Пользователь' : 'Помощник'}: ${t.text}`)
        .join('\n')}\n\n`
    : '';
  const res = await ai.ask(
    {
      system: P.ASSISTANT,
      prompt: `${rules}${dialog}Вопрос: ${question}`,
      responseSchema: obj({ answer: S, sources: { type: 'ARRAY', items: S } }, ['answer']),
    },
    assistantOut,
    userId,
  );
  if (res) return { ...res, ai: true };
  const [top] = found;
  if (!top) return { answer: SUPPORT, sources: [], ai: false };
  return { answer: top.text, sources: [top.title], ai: false };
}

// --- 14.6 Модерация ---

const moderationOut = z.object({ allowed: z.boolean(), reasons: z.array(z.string()).default([]) });

/** Сначала регулярки, затем ИИ. Ошибка ИИ не блокирует публикацию. */
export async function moderate(ai: Ai, text: string) {
  const rules = moderateRules(text);
  if (!rules.allowed || !ai.enabled) return rules;
  const res = await ai.ask(
    {
      system: P.MODERATION,
      prompt: text.slice(0, 4000),
      responseSchema: obj({ allowed: { type: 'BOOLEAN' }, reasons: { type: 'ARRAY', items: S } }, [
        'allowed',
      ]),
    },
    moderationOut,
  );
  return res ?? rules;
}

// --- 14.7 Сравнение фото протоколов ---

const damageOut = z.object({
  changes: z
    .array(
      z.object({
        area: z.string().max(80),
        severity: z.enum(['low', 'medium', 'high']),
        note: z.string().max(300),
      }),
    )
    .max(10),
  confidence: z.number().min(0).max(1),
});

export async function aiDamageCheck(
  prisma: PrismaClient,
  ai: Ai,
  bookingId: string,
  userId: string,
) {
  const b = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: { ownerId: true, renterId: true, protocols: { select: { kind: true, photos: true } } },
  });
  if (!b || (b.ownerId !== userId && b.renterId !== userId)) throw notFound('Бронь не найдена');
  const before = b.protocols.find((p) => p.kind === 'handover')?.photos ?? [];
  const after = b.protocols.find((p) => p.kind === 'return')?.photos ?? [];
  if (!before.length || !after.length) throw notFound('Нужны оба протокола: выдачи и возврата');
  if (!ai.enabled) throw notConfigured('ИИ');

  const images = (await Promise.all([...before, ...after].map((u) => toImage(u)))).filter(
    (i) => i !== null,
  );
  const res = await ai.ask(
    {
      system: P.DAMAGE,
      prompt: `Фото выдачи: ${before.length}, фото возврата: ${after.length}.`,
      images,
      responseSchema: obj(
        {
          changes: {
            type: 'ARRAY',
            items: obj({ area: S, severity: S, note: S }, ['area', 'severity', 'note']),
          },
          confidence: N,
        },
        ['changes', 'confidence'],
      ),
    },
    damageOut,
    userId,
  );
  if (!res) throw notConfigured('ИИ');
  return res;
}

// --- 14.8 Сводка спора ---

const disputeOut = z.object({
  summary: z.string().max(2000),
  timeline: z.array(z.string().max(300)).max(20),
  suggestedResolution: z.string().max(1000),
});

export async function aiDisputeSummary(prisma: PrismaClient, ai: Ai, disputeId: string) {
  const d = await prisma.dispute.findUnique({
    where: { id: disputeId },
    include: {
      booking: {
        include: {
          item: { select: { title: true } },
          events: { orderBy: { createdAt: 'asc' } },
          protocols: { select: { kind: true, checklist: true, note: true } },
          conversation: {
            include: { messages: { orderBy: { createdAt: 'asc' }, take: 60 } },
          },
        },
      },
    },
  });
  if (!d) throw notFound('Спор не найден');
  const b = d.booking;
  const who = (id: string | null) =>
    id === b.ownerId ? 'владелец' : id === b.renterId ? 'арендатор' : 'система';
  const timeline = b.events.map(
    (e) => `${e.createdAt.toISOString().slice(0, 16)} ${e.from ?? '—'} → ${e.to}`,
  );

  const res = await ai.ask(
    {
      system: P.DISPUTE,
      prompt: [
        `Вещь: ${b.item.title}. Залог: ${Number(b.deposit) / 100} сум.`,
        `Спор открыл ${who(d.openedById)}: ${d.reason}`,
        `События:\n${timeline.join('\n')}`,
        `Протоколы:\n${b.protocols.map((p) => `${p.kind}: ${JSON.stringify(p.checklist)} ${p.note ?? ''}`).join('\n')}`,
        `Чат:\n${(b.conversation?.messages ?? []).map((m) => `${who(m.senderId)}: ${m.text}`).join('\n')}`,
      ].join('\n\n'),
      responseSchema: obj(
        { summary: S, timeline: { type: 'ARRAY', items: S }, suggestedResolution: S },
        ['summary', 'timeline', 'suggestedResolution'],
      ),
    },
    disputeOut,
  );
  const out = res
    ? { ...res, ai: true }
    : {
        summary: `Спор открыл ${who(d.openedById)}: ${d.reason}`,
        timeline,
        suggestedResolution: 'ИИ недоступен: сравните фото протоколов и переписку вручную.',
        ai: false,
      };
  if (res) await prisma.dispute.update({ where: { id: d.id }, data: { aiSummary: res } });
  return out;
}
