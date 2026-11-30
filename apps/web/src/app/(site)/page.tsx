import { ArrowRight, Star } from 'lucide-react';
import Link from 'next/link';
import { BentoCell, BentoGrid } from '@/components/composite/Bento';
import { ItemCard, type ItemCardData } from '@/components/composite/ItemCard';
import { CategoryMarquee, type MarqueeCategory } from '@/components/home/CategoryMarquee';
import { HeroBento } from '@/components/home/HeroBento';
import { ProtectionScroll } from '@/components/home/ProtectionScroll';
import { PhotoCloud } from '@/components/motion/PhotoCloud';
import { Reveal, SectionTitle } from '@/components/motion/Reveal';
import { VelocityMarquee } from '@/components/motion/VelocityMarquee';
import { Button } from '@/components/ui/Button';
import { Avatar } from '@/components/ui/Display';
import { serverGet } from '@/lib/serverApi';

// Главная (TASKS 18.1): hero с 3D, категории, рядом, защита сделки, отзывы, CTA владельцам.

/** Центр города демо-данных (D-23); «рядом» — до геолокации пользователя. */
const CENTER = { lat: 41.311, lng: 69.279 };
const RADIUS_KM = 3;

type SearchPage = { total: number; items: ItemCardData[] };
type RecentReview = {
  id: string;
  rating: number;
  text: string;
  author: { name: string; avatarUrl: string | null };
  item: { id: string; title: string } | null;
};

export default async function Home() {
  const [nearby, categories, reviews, stats, cloud] = await Promise.all([
    serverGet<SearchPage>(
      `/items?lat=${CENTER.lat}&lng=${CENTER.lng}&radiusKm=${RADIUS_KM}&sort=distance&limit=4`,
    ),
    serverGet<MarqueeCategory[]>('/categories'),
    serverGet<RecentReview[]>('/reviews/recent'),
    serverGet<{ deals: number }>('/stats/deals'),
    serverGet<SearchPage>('/items?limit=16'),
  ]);
  const items = nearby?.items ?? [];

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-16 py-6 sm:py-10">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <HeroBento
          nearbyCount={nearby?.total ?? 0}
          radiusKm={RADIUS_KM}
          deals={stats?.deals ?? 0}
        />
        <CategoryMarquee categories={categories ?? []} />
      </div>

      <PhotoCloud
        photos={(cloud?.items ?? []).flatMap((i) =>
          i.photoUrl ? [{ id: i.id, title: i.title, photoUrl: i.photoUrl }] : [],
        )}
      />

      <section aria-labelledby="nearby" className="grid grid-cols-[minmax(0,1fr)] gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionTitle id="nearby" index="01">
            Рядом с вами
          </SectionTitle>
          <Button asChild variant="ghost">
            <Link href="/catalog">
              Весь каталог <ArrowRight size={18} aria-hidden />
            </Link>
          </Button>
        </div>
        {/* При 3 колонках 4-я карточка осталась бы одна в строке — прячем её до xl. */}
        {items.length > 0 ? (
          <Reveal className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:[&>*:nth-child(4)]:hidden xl:grid-cols-4 xl:[&>*:nth-child(4)]:flex">
            {items.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </Reveal>
        ) : (
          <p className="text-muted">Каталог загружается — загляните через минуту.</p>
        )}
      </section>

      <VelocityMarquee words={['Делись', 'Арендуй', 'Экономь', 'Возвращай']} />

      <ProtectionScroll />

      {reviews && reviews.length > 0 && (
        <section aria-labelledby="reviews" className="grid grid-cols-[minmax(0,1fr)] gap-6">
          <SectionTitle id="reviews" index="02">
            Что говорят арендаторы
          </SectionTitle>
          <Reveal className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {reviews.slice(0, 3).map((r) => (
              <div
                key={r.id}
                className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-6"
              >
                <p
                  className="flex gap-0.5 text-accent-text"
                  role="img"
                  aria-label={`Оценка ${r.rating} из 5`}
                >
                  {Array.from({ length: r.rating }, (_, k) => (
                    <Star key={k} size={16} className="fill-current" aria-hidden />
                  ))}
                </p>
                <blockquote className="line-clamp-5 flex-1 wrap-anywhere">{r.text}</blockquote>
                <footer className="flex min-w-0 items-center gap-3 text-sm">
                  <Avatar name={r.author.name} src={r.author.avatarUrl ?? undefined} size="sm" />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{r.author.name}</span>
                    {r.item && (
                      <Link
                        href={`/items/${r.item.id}`}
                        className="block truncate text-muted hover:underline"
                      >
                        {r.item.title}
                      </Link>
                    )}
                  </span>
                </footer>
              </div>
            ))}
          </Reveal>
        </section>
      )}

      <VelocityMarquee inverse words={['Сдай вещь', 'Заработай', 'Помоги соседу']} />

      <BentoGrid aria-label="Сдать вещь">
        <BentoCell
          cols={4}
          tone="accent"
          className="flex flex-wrap items-center justify-between gap-6 p-7 sm:p-10"
        >
          <div className="max-w-xl">
            <h2 className="font-display text-3xl leading-tight font-bold sm:text-4xl">
              Дома лежит то, что нужно соседу
            </h2>
            <p className="mt-3">
              Опубликуйте вещь за 3 минуты — ИИ поможет с описанием и ценой. Залог защищает от
              порчи.
            </p>
          </div>
          <Button asChild size="lg" variant="secondary" data-magnetic>
            <Link href="/items/new">
              Сдать вещь <ArrowRight size={18} aria-hidden />
            </Link>
          </Button>
        </BentoCell>
      </BentoGrid>
    </div>
  );
}
