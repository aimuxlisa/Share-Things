/** Запасные варианты без ИИ (SPEC § 8): правила и регулярки. */

export type Category = { slug: string; nameRu: string };

export interface SearchFilters {
  query?: string;
  categorySlug?: string;
  /** Рубли за день. */
  priceMax?: number;
  from?: string;
  to?: string;
  explanation: string;
}

/** Корни слов → категория. Покрывает частые запросы, остальное уходит в полнотекстовый поиск. */
const CATEGORY_WORDS: [RegExp, string][] = [
  [/дрел|перфорат|шуруповерт|шуруповёрт|болгарк|пил[аы]|инструмент|стремянк|лестниц/, 'tools'],
  [/газонокос|триммер|культиват|сад|дач|шланг/, 'garden'],
  [/палатк|спальн|рюкзак|поход|кемпинг|горелк|туризм/, 'travel'],
  [/фотоаппарат|камер|объектив|штатив|дрон|квадрокоптер|gopro/, 'photo'],
  [/проектор|ноутбук|планшет|монитор|телевизор/, 'tech'],
  [/колонк|микрофон|синтезатор|гитар|звук|наушник/, 'audio'],
  [/гантел|тренаж|йог|самокат|ролик|sup|сап/, 'sport'],
  [/велосипед|велик|байк/, 'bikes'],
  [/лыж|сноуборд|коньк|санк|ватрушк/, 'winter'],
  [/коляск|автокресл|детск|манеж/, 'kids'],
  [/праздник|шар|гирлянд|костюм|декор/, 'party'],
  [/playstation|ps5|xbox|nintendo|консол|приставк|настольн/, 'games'],
  [/чемодан|сумк|багаж/, 'luggage'],
  [/автобокс|багажник|компрессор|авто|прицеп/, 'auto'],
  [/пылесос|утюг|миксер|кофемашин|раскладушк|мебел/, 'home'],
];

//  в JS не видит границ кириллических слов, поэтому стоп-слова — множеством.
const STOP = new Set(
  (
    'хочу нужен нужна нужно нужны ищу арендовать снять взять аренду напрокат на в во для до рядом ' +
    'недорого дешево пожалуйста выходные неделю неделя день дня дней сутки руб рублей р сум сумов меня мне ' +
    'и с у за от по'
  ).split(' '),
);

const iso = (d: Date) => d.toISOString().slice(0, 10);

export function parseSearch(text: string, categories: Category[], now = new Date()): SearchFilters {
  const t = text.toLowerCase().replace(/ё/g, 'е');
  const out: SearchFilters = { explanation: '' };
  const said: string[] = [];

  const price = /до\s*(\d[\d\s]*)\s*(₽|р|руб|сум)?/.exec(t);
  if (price) {
    out.priceMax = Number(price[1]!.replace(/\s/g, ''));
    said.push(`до ${out.priceMax} сум в день`);
  }

  const known = new Set(categories.map((c) => c.slug));
  const cat = CATEGORY_WORDS.find(([re, slug]) => re.test(t) && known.has(slug));
  if (cat) {
    out.categorySlug = cat[1];
    said.push(`категория «${categories.find((c) => c.slug === cat[1])!.nameRu}»`);
  }

  if (/выходны/.test(t)) {
    const sat = new Date(now);
    sat.setUTCDate(now.getUTCDate() + ((6 - now.getUTCDay() + 7) % 7));
    const sun = new Date(sat);
    sun.setUTCDate(sat.getUTCDate() + 1);
    out.from = iso(sat);
    out.to = iso(sun);
    said.push('на ближайшие выходные');
  }

  const words = t
    .replace(/до\s*\d[\d\s]*/g, ' ')
    .replace(/[^\p{L}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w));
  if (words.length) out.query = words.slice(0, 3).join(' ');
  out.explanation = said.length
    ? `Ищу ${out.query ? `«${out.query}»` : 'вещи'}: ${said.join(', ')}.`
    : `Ищу «${out.query ?? text}».`;
  return out;
}

/** Явные нарушения, которые ловятся без ИИ. */
const BANNED: [RegExp, string][] = [
  [/(оружи|пистолет|патрон|травмат)/i, 'Оружие запрещено к аренде'],
  [/(наркот|закладк|марихуан|гашиш)/i, 'Запрещённые вещества'],
  [/(паспорт|водительск\S* прав|диплом)/i, 'Документы не сдаются в аренду'],
  [/(переведи|оплат\S*)\s+(на карту|напрямую|мимо)/i, 'Оплата вне платформы'],
];

export function moderateRules(text: string): { allowed: boolean; reasons: string[] } {
  const reasons = BANNED.filter(([re]) => re.test(text)).map(([, r]) => r);
  return { allowed: reasons.length === 0, reasons };
}

/** Медиана, перцентили — для подсказки цены без ИИ. */
export function priceRange(prices: number[]) {
  if (!prices.length) return null;
  const s = [...prices].sort((a, b) => a - b);
  const at = (p: number) => s[Math.min(s.length - 1, Math.floor(p * s.length))]!;
  return { min: at(0.25), max: at(0.75), recommended: at(0.5) };
}
