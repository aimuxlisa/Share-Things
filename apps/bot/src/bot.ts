import { Bot, InlineKeyboard } from 'grammy';
import type { InlineQueryResult } from 'grammy/types';

/** Внутренний API (apps/api/src/modules/telegram/router.ts). */
export type BotApi = <T>(path: string, init?: { method?: string; body?: unknown }) => Promise<T>;

export interface BotOptions {
  token: string;
  /** Адрес Mini App (сайт). Telegram требует https; локально кнопки Mini App нет. */
  webAppUrl: string;
  api: BotApi;
}

export class ApiFailure extends Error {}

export const START_TEXT =
  'ShareThings — аренда вещей у людей рядом.\n\n' +
  'Дрель на выходные, палатка в поход, проектор на вечер. ' +
  'Залог, фото при передаче и отзывы защищают каждую сделку.';

export const HELP_TEXT =
  '/start — открыть ShareThings\n' +
  '/my — активные брони\n' +
  '/help — эта подсказка\n\n' +
  'Уведомления приходят сюда, если вы вошли через Telegram или привязали чат в настройках сайта. ' +
  'Поиск вещей в любом чате: напишите @ имя бота и слово, например «палатка».';

const NOT_LINKED =
  'Чат не привязан к аккаунту. Откройте ShareThings кнопкой ниже или в настройках сайта нажмите «Привязать Telegram».';

type MyBooking = { id: string; title: string; status: string; startAt: string; canAnswer: boolean };
type Found = { id: string; title: string; price: string; photoUrl: string | null };

const date = (iso: string) =>
  new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });

export function createBot({ token, webAppUrl, api }: BotOptions) {
  const bot = new Bot(token);
  const https = webAppUrl.startsWith('https://');
  const open = (path = '/') =>
    https ? new InlineKeyboard().webApp('Открыть ShareThings', `${webAppUrl}${path}`) : undefined;
  const markup = (k?: InlineKeyboard) => (k ? { reply_markup: k } : {});

  bot.command('start', async (ctx) => {
    const arg = ctx.match.trim();
    if (arg.startsWith('link_') && ctx.from) {
      try {
        const { name } = await api<{ name: string }>('/bot/link', {
          method: 'POST',
          body: { tgId: ctx.from.id, token: arg.slice(5) },
        });
        await ctx.reply(`Готово, ${name}: уведомления о бронях будут приходить сюда.`);
      } catch (e) {
        await ctx.reply(e instanceof ApiFailure ? e.message : 'Не получилось привязать чат.');
      }
      return;
    }
    await ctx.reply(START_TEXT, markup(open()));
  });

  bot.command('help', (ctx) => ctx.reply(HELP_TEXT));

  bot.command('my', async (ctx) => {
    if (!ctx.from) return;
    const my = await api<{ linked: boolean; bookings: MyBooking[] }>(`/bot/my?tgId=${ctx.from.id}`);
    if (!my.linked) return void (await ctx.reply(NOT_LINKED, markup(open())));
    if (!my.bookings.length) return void (await ctx.reply('Активных броней нет.'));
    for (const b of my.bookings) {
      const k = new InlineKeyboard();
      if (b.canAnswer) {
        k.text('Подтвердить', `bk:approve:${b.id}`).text('Отклонить', `bk:reject:${b.id}`).row();
      }
      if (https) k.webApp('Открыть', `${webAppUrl}/bookings/${b.id}`);
      await ctx.reply(`${b.title}\nс ${date(b.startAt)} · ${b.status}`, markup(k));
    }
  });

  // AC-10: «Подтвердить / Отклонить» из уведомления. Права проверяет API.
  bot.callbackQuery(/^bk:(approve|reject):(\w+)$/, async (ctx) => {
    const [, action, bookingId] = ctx.match;
    try {
      await api('/bot/booking-action', {
        method: 'POST',
        body: { tgId: ctx.from.id, bookingId, action },
      });
      const done = action === 'approve' ? 'Бронь подтверждена.' : 'Запрос отклонён.';
      await ctx.answerCallbackQuery(done);
      await ctx.editMessageReplyMarkup().catch(() => undefined);
      await ctx.reply(done);
    } catch (e) {
      await ctx.answerCallbackQuery({
        text: e instanceof ApiFailure ? e.message : 'Не получилось, попробуйте на сайте.',
        show_alert: true,
      });
    }
  });

  // 13.7: @bot палатка — карточки вещей со ссылкой.
  bot.on('inline_query', async (ctx) => {
    const q = ctx.inlineQuery.query.trim();
    const items = await api<Found[]>(`/bot/search?q=${encodeURIComponent(q)}`);
    const results: InlineQueryResult[] = items.map((i) => ({
      type: 'article',
      id: i.id,
      title: i.title,
      description: i.price,
      ...(i.photoUrl && { thumbnail_url: i.photoUrl }),
      input_message_content: {
        message_text: `${i.title} — ${i.price}\n${webAppUrl}/items/${i.id}`,
      },
    }));
    await ctx.answerInlineQuery(results, { cache_time: 30 });
  });

  bot.catch((err) => {
    console.error('Ошибка бота:', err.error);
  });

  return bot;
}
