import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DOCS, type LegalSlug } from './docs';

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return Object.keys(DOCS).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const doc = DOCS[(await params).slug as LegalSlug];
  return doc ? { title: doc.title, description: doc.lead } : {};
}

/** Юридические и справочные страницы (TASKS 19.9). Шаблоны для дипломного проекта. */
export default async function LegalPage({ params }: Props) {
  const slug = (await params).slug as LegalSlug;
  const doc = DOCS[slug];
  if (!doc) notFound();

  return (
    <article className="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-8 py-12">
      <header className="grid gap-3">
        {doc.legal && (
          <p className="justify-self-start rounded-full border border-line px-3 py-1 text-sm text-muted">
            Демо-шаблон дипломного проекта, не юридический документ
          </p>
        )}
        <h1 className="font-display text-4xl font-extrabold tracking-tight">{doc.title}</h1>
        <p className="text-lg text-muted">{doc.lead}</p>
        {doc.legal && <p className="text-sm text-muted">Редакция от 29 ноября 2026 г.</p>}
      </header>
      {doc.sections.map((s, k) => (
        <section key={s.title} className="grid gap-3">
          <h2 className="font-display text-2xl font-bold">
            {doc.legal ? `${k + 1}. ` : ''}
            {s.title}
          </h2>
          {s.body.map((p) => (
            <p key={p} className="leading-relaxed">
              {p}
            </p>
          ))}
        </section>
      ))}
      <nav
        aria-label="Другие документы"
        className="flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-6 text-sm"
      >
        {(Object.keys(DOCS) as LegalSlug[])
          .filter((s) => s !== slug)
          .map((s) => (
            <Link key={s} href={`/legal/${s}`} className="text-muted hover:text-text">
              {DOCS[s].title}
            </Link>
          ))}
      </nav>
    </article>
  );
}
