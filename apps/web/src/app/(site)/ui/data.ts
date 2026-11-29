/** Данные витрины: обычные и худший случай (скилл break-ui). */

export type ShowcaseData = {
  person: string;
  email: string;
  itemTitle: string;
  rating: number;
  reviews: number;
  trust: number;
  kpi: { income: string; incomeDelta: number; load: string; deals: string };
  price: { perDay: number; rent: number; discount: number; commission: number; deposit: number };
  period: string;
  counterpart: string;
  dates: string;
  note: string;
};

export const DEMO: ShowcaseData = {
  person: 'Анна Ли',
  email: 'anna@example.com',
  itemTitle: 'Палатка Naturehike Cloud Up 3',
  rating: 4.9,
  reviews: 37,
  trust: 86,
  kpi: { income: '18 400 сум', incomeDelta: 12.5, load: '64%', deals: '23' },
  price: { perDay: 60000, rent: 180000, discount: 0, commission: 18000, deposit: 500000 },
  period: '3 дня',
  counterpart: 'Анна, ★ 4,9',
  dates: '12–14 дек',
  note: 'Возьму в субботу утром, верну в понедельник.',
};

export const WORST: ShowcaseData = {
  person: 'Аполлинария-Констанция Вознесенская-Шереметьева',
  email:
    'apollinariya.konstanciya.voznesenskaya-sheremeteva.official.account@sharethings-example-domain.uz',
  itemTitle:
    'Профессиональный перфоратор Bosch GBH 2-28 F с комплектом буров SDS-plus, кейсом и запасными щётками — почти новый 🔨🔨🔨',
  rating: 5,
  reviews: 1_234_567,
  trust: 0,
  kpi: { income: '1 234 567 890 сум', incomeDelta: -100, load: '100%', deals: '99 999' },
  price: {
    perDay: 99_999_900,
    rent: 2_999_997_000,
    discount: 899_999_100,
    commission: 209_999_790,
    deposit: 9_999_999_900,
  },
  period: '30 дней',
  counterpart: 'Oʻzbekiston Respublikasi Toshkent shahri Mirzo Ulugʻbek tumani',
  dates: '28 дек 2026 – 27 янв 2027',
  note: 'Ж'.repeat(180),
};
