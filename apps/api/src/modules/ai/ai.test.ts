import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import type { PrismaClient } from '../../generated/prisma/client';
import { Ai, type AiTransport } from './client';
import { moderateRules, parseSearch, priceRange } from './fallback';
import { aiAssistant, aiSearch, moderate, retrieve } from './service';

const CATS = [
  'tools',
  'garden',
  'travel',
  'photo',
  'tech',
  'audio',
  'sport',
  'bikes',
  'winter',
  'kids',
  'party',
  'games',
  'luggage',
  'auto',
  'home',
].map((slug) => ({ slug, nameRu: slug }));

const prisma = {
  category: { findMany: vi.fn(async () => CATS) },
} as unknown as PrismaClient;

/** AC-09: 20 эталонных запросов дают валидные фильтры даже без Gemini. */
const REFERENCE: [string, string | undefined][] = [
  ['палатка на 3 человека на выходные', 'travel'],
  ['дрель до 500 рублей', 'tools'],
  ['нужен перфоратор на день', 'tools'],
  ['проектор для презентации', 'tech'],
  ['велосипед рядом недорого', 'bikes'],
  ['лыжи на неделю', 'winter'],
  ['детская коляска', 'kids'],
  ['playstation 5 на выходные', 'games'],
  ['чемодан большой', 'luggage'],
  ['автобокс на крышу', 'auto'],
  ['газонокосилка для дачи', 'garden'],
  ['фотоаппарат с объективом', 'photo'],
  ['колонка для вечеринки до 1000', 'audio'],
  ['гантели', 'sport'],
  ['пылесос моющий', 'home'],
  ['гирлянда на праздник', 'party'],
  ['спальный мешок', 'travel'],
  ['квадрокоптер dji', 'photo'],
  ['сноуборд', 'winter'],
  ['что-нибудь интересное', undefined],
];

const out = z.object({
  query: z.string().optional(),
  categorySlug: z.string().optional(),
  priceMax: z.number().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  explanation: z.string().min(1),
});

describe('ИИ: запасной поиск (AC-09)', () => {
  it.each(REFERENCE)('«%s» → %s', (q, slug) => {
    const f = parseSearch(q, CATS, new Date('2026-11-25T10:00:00Z'));
    expect(out.safeParse(f).success).toBe(true);
    expect(f.categorySlug).toBe(slug);
  });

  it('понимает цену и выходные', () => {
    const f = parseSearch('палатка до 1 500 ₽ на выходные', CATS, new Date('2026-11-25T10:00:00Z'));
    expect(f).toMatchObject({
      priceMax: 1500,
      from: '2026-11-28',
      to: '2026-11-29',
      query: 'палатка',
    });
  });
});

describe('ИИ: клиент', () => {
  const schema = z.object({ explanation: z.string() });
  const req = { system: 's', prompt: 'p', responseSchema: {} };

  it('без ключа возвращает null', async () => {
    expect(await new Ai(prisma, null).ask(req, schema)).toBeNull();
  });

  it('проверяет ответ схемой и кэширует', async () => {
    const t = vi.fn<AiTransport>(async () => ({ explanation: 'ok' }));
    const ai = new Ai(prisma, t);
    expect(await ai.ask(req, schema)).toEqual({ explanation: 'ok' });
    await ai.ask(req, schema);
    expect(t).toHaveBeenCalledTimes(1);
  });

  it('неверный ответ или сбой → null (fallback)', async () => {
    expect(await new Ai(prisma, async () => ({ wrong: 1 })).ask(req, schema)).toBeNull();
    const fail = new Ai(prisma, async () => {
      throw new Error('timeout');
    });
    expect(await fail.ask(req, schema)).toBeNull();
  });

  it('поиск с упавшим Gemini работает правилами', async () => {
    const ai = new Ai(prisma, async () => {
      throw new Error('500');
    });
    const r = await aiSearch(prisma, ai, 'дрель до 500');
    expect(r).toMatchObject({ ai: false, categorySlug: 'tools', priceMax: 500 });
  });

  it('поиск отбрасывает неизвестную категорию от модели', async () => {
    const ai = new Ai(prisma, async () => ({ categorySlug: 'weapons', explanation: 'x' }));
    const r = await aiSearch(prisma, ai, 'что-то');
    expect(r.ai).toBe(true);
    expect(r.categorySlug).toBeUndefined();
  });
});

describe('ИИ: ассистент, модерация, цена', () => {
  it('находит раздел про залог', () => {
    expect(retrieve('когда вернут залог?')[0]?.title).toBe('Залог');
  });

  it('без ключа отвечает выдержкой, без совпадений — поддержкой', async () => {
    const ai = new Ai(prisma, null);
    expect((await aiAssistant(ai, 'как работает залог')).sources).toEqual(['Залог']);
    expect((await aiAssistant(ai, 'qwerty zxcvb')).answer).toMatch(/поддержку/);
  });

  it('регулярки ловят явные нарушения раньше ИИ', async () => {
    expect(moderateRules('Сдам травмат на выходные').allowed).toBe(false);
    expect(moderateRules('оплатите на карту напрямую').allowed).toBe(false);
    const t = vi.fn<AiTransport>();
    expect((await moderate(new Ai(prisma, t), 'продам паспорт')).allowed).toBe(false);
    expect(t).not.toHaveBeenCalled();
  });

  it('диапазон цены по похожим', () => {
    expect(priceRange([100, 200, 300, 400])).toEqual({ min: 200, max: 400, recommended: 300 });
    expect(priceRange([])).toBeNull();
  });
});
