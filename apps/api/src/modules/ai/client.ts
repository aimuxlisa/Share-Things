import { AI_DAILY_LIMIT } from '@sharethings/shared';
import { createHash } from 'node:crypto';
import type { z, ZodType } from 'zod';
import type { Env } from '../../env';
import type { PrismaClient } from '../../generated/prisma/client';
import { AppError } from '../../lib/errors';
import { planOf } from '../../lib/plan';

/** Дневной лимит запросов к ИИ (PRD § 6.9). */
const TIMEOUT_MS = 15_000;
const CACHE_TTL_MS = 24 * 3_600_000;
const CACHE_MAX = 500;

export type AiImage = { mimeType: string; data: string };

export interface AiRequest {
  /** Системная инструкция (prompts/*.ts). */
  system: string;
  prompt: string;
  images?: AiImage[];
  /** JSON-схема ответа в формате Gemini (OpenAPI-подмножество). */
  responseSchema: Record<string, unknown>;
}

/** Транспорт к модели. В тестах подменяется. */
export type AiTransport = (req: AiRequest) => Promise<unknown>;

export function geminiTransport(env: Env, fetchFn: typeof fetch = fetch): AiTransport | null {
  const key = env.GEMINI_API_KEY;
  if (!key) return null;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent`;
  return async ({ system, prompt, images = [], responseSchema }) => {
    const res = await fetchFn(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [
          {
            role: 'user',
            parts: [...images.map((i) => ({ inlineData: i })), { text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
          responseSchema,
        },
      }),
    });
    if (!res.ok) throw new Error(`Gemini ${res.status}`);
    const json = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('');
    if (!text) throw new Error('Gemini: пустой ответ');
    return JSON.parse(text) as unknown;
  };
}

export class Ai {
  private cache = new Map<string, { at: number; value: unknown }>();

  constructor(
    private prisma: PrismaClient,
    private transport: AiTransport | null,
  ) {}

  get enabled() {
    return this.transport !== null;
  }

  /**
   * Запрос к модели с zod-проверкой ответа. Возвращает null, если ключа нет,
   * модель не ответила или ответ не прошёл схему — вызывающий берёт fallback.
   * Лимит считается только для реальных запросов (кэш бесплатный).
   */
  async ask<S extends ZodType>(
    req: AiRequest,
    schema: S,
    userId?: string,
  ): Promise<z.infer<S> | null> {
    if (!this.transport) return null;
    const key = createHash('sha256').update(JSON.stringify(req)).digest('hex');
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value as z.infer<S>;

    if (userId) await this.consume(userId);
    try {
      const parsed = schema.safeParse(await this.transport(req));
      if (!parsed.success) return null;
      if (this.cache.size >= CACHE_MAX) this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(key, { at: Date.now(), value: parsed.data });
      return parsed.data;
    } catch (e) {
      console.warn('ИИ недоступен, работает запасной вариант:', (e as Error).message);
      return null;
    }
  }

  /** +1 к счётчику AiUsage за сегодня; сверх лимита — 429. */
  private async consume(userId: string) {
    const date = new Date(new Date().toISOString().slice(0, 10));
    const row = await this.prisma.aiUsage.upsert({
      where: { userId_date: { userId, date } },
      create: { userId, date, count: 1 },
      update: { count: { increment: 1 } },
    });
    const limit = AI_DAILY_LIMIT[await planOf(this.prisma, userId)];
    if (row.count > limit) {
      throw new AppError(
        429,
        'AI_LIMIT',
        `Лимит ИИ на сегодня исчерпан (${limit}). Обычные функции работают как прежде.`,
      );
    }
  }
}

/** data:URL или https-картинка → inlineData для Gemini (до 4 МБ). */
export async function toImage(url: string, fetchFn: typeof fetch = fetch): Promise<AiImage | null> {
  const m = /^data:(image\/[a-z]+);base64,(.+)$/.exec(url);
  if (m) return { mimeType: m[1]!, data: m[2]! };
  if (!url.startsWith('https://')) return null;
  try {
    const res = await fetchFn(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    const type = res.headers.get('content-type') ?? '';
    if (!res.ok || !type.startsWith('image/')) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 4_000_000) return null;
    return { mimeType: type.split(';')[0]!, data: buf.toString('base64') };
  } catch {
    return null;
  }
}
