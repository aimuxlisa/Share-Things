import Link from 'next/link';
import { ThemeToggle } from '../theme/ThemeToggle';
import { FooterWordmark } from '../motion/FooterWordmark';
import { Logo } from './Logo';

const COLUMNS = [
  {
    title: 'Арендаторам',
    links: [
      ['Каталог', '/catalog'],
      ['Вещи на карте', '/catalog?view=map'],
      ['Как защищена сделка', '/legal/protection'],
    ],
  },
  {
    title: 'Владельцам',
    links: [
      ['Сдать вещь', '/items/new'],
      ['Кабинет владельца', '/owner'],
      ['Premium', '/premium'],
    ],
  },
  {
    title: 'ShareThings',
    links: [
      ['Правила', '/legal/rules'],
      ['Конфиденциальность', '/legal/privacy'],
      ['Оферта', '/legal/offer'],
      ['Telegram-бот', '/legal/telegram'],
    ],
  },
] as const;

export function SiteFooter() {
  return (
    <footer data-site-footer className="mt-24 border-t border-line pb-24 md:pb-10">
      <div className="mx-auto grid max-w-[1760px] gap-10 px-5 pt-10 sm:px-8 md:grid-cols-[1.5fr_repeat(3,1fr)]">
        <div className="grid content-start gap-3">
          <Logo />
          <p className="max-w-xs text-[15px] text-muted">
            Бери, а не покупай. Аренда вещей у людей рядом под защитой залога и фото-протокола.
          </p>
          <div className="sm:hidden">
            <ThemeToggle />
          </div>
        </div>
        {COLUMNS.map((col) => (
          <div key={col.title}>
            <h2 className="mb-3 text-sm font-semibold">{col.title}</h2>
            <ul className="grid gap-2">
              {col.links.map(([label, href]) => (
                <li key={href}>
                  <Link href={href} className="text-[15px] text-muted hover:text-text">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="mx-auto mt-10 max-w-[1760px] px-5 text-sm text-muted sm:px-8">
        © {new Date().getFullYear()} ShareThings · дипломный проект · карты © OpenStreetMap
      </p>
      <FooterWordmark />
    </footer>
  );
}
