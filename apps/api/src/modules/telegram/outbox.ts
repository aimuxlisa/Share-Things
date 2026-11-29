import type { Env } from '../../env';
import type { PrismaClient } from '../../generated/prisma/client';

const MAX_ATTEMPTS = 6;
const BATCH = 20;

type Button = { text: string; url?: string; callback_data?: string };
type Rendered = { text: string; buttons: Button[][] };
type Payload = { userId: string; bookingId?: string; title?: string; conversationId?: string };

/** Тексты уведомлений бота (TASKS 13.3). Без type в списке — сообщение не отправляется. */
const TEXT: Record<string, (p: Payload) => string> = {
  'booking.requested': (p) => `Новый запрос на аренду: «${p.title}». Ответьте в течение 24 часов.`,
  'booking.instant': (p) => `«${p.title}» забронировали. Арендатор оплатит в течение 2 часов.`,
  'booking.approved': (p) => `Владелец подтвердил бронь «${p.title}». Оплатите в течение 2 часов.`,
  'booking.rejected': (p) => `Владелец отклонил запрос на «${p.title}».`,
  'booking.cancelled': (p) => `Бронь «${p.title}» отменена.`,
  'booking.expired': (p) => `Бронь «${p.title}» истекла: не успели ответить или оплатить.`,
  'booking.paid': (p) => `Бронь «${p.title}» оплачена. Контакты открыты в брони.`,
  'booking.handed_over': (p) => `«${p.title}»: вещь передана, протокол подписан.`,
  'booking.returned': (p) => `«${p.title}»: вещь вернули. Владелец проверит её в течение 24 часов.`,
  'booking.disputed': (p) => `По брони «${p.title}» открыт спор. Решение примет модератор.`,
  'booking.completed': (p) => `Сделка «${p.title}» завершена. Оставьте отзыв — он поможет другим.`,
  'booking.resolved': (p) => `Спор по брони «${p.title}» решён. Подробности — в брони.`,
  'booking.handover_soon': (p) =>
    `Завтра передача «${p.title}». Не забудьте сфотографировать вещь.`,
  'booking.return_soon': (p) => `Завтра возврат «${p.title}».`,
  'booking.pay_soon': (p) => `Бронь «${p.title}» ждёт оплаты. Меньше часа до отмены.`,
  'booking.review_ask': (p) => `Как прошла аренда «${p.title}»? Отзыв можно оставить 14 дней.`,
  'chat.message': () => 'Новое сообщение в чате ShareThings.',
};

export function render(type: string, p: Payload, webUrl: string): Rendered | null {
  const text = TEXT[type]?.(p);
  if (!text) return null;
  const path = p.bookingId
    ? `/bookings/${p.bookingId}`
    : p.conversationId
      ? `/chat/${p.conversationId}`
      : '/';
  const open: Button = { text: 'Открыть', url: `${webUrl}${path}` };
  // Владелец отвечает на запрос прямо из бота (13.4).
  if (type === 'booking.requested' && p.bookingId) {
    return {
      text,
      buttons: [
        [
          { text: 'Подтвердить', callback_data: `bk:approve:${p.bookingId}` },
          { text: 'Отклонить', callback_data: `bk:reject:${p.bookingId}` },
        ],
        [open],
      ],
    };
  }
  return { text, buttons: [[open]] };
}

/** Telegram Bot API. Ошибка 4xx (бот заблокирован, чат не найден) — без ретраев. */
export async function tgCall(token: string, method: string, body: unknown) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  const json = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string };
  if (!json.ok) {
    const err = new Error(json.description ?? `HTTP ${res.status}`);
    (err as Error & { permanent?: boolean }).permanent =
      res.status >= 400 && res.status < 500 && res.status !== 429;
    throw err;
  }
}

/**
 * Воркер Outbox (TASKS 13.3): берёт notify.* и шлёт в Telegram.
 * Ретраи с экспоненциальной паузой 1, 2, 4… мин, после 6 попыток задача закрывается с ошибкой.
 */
export async function processOutbox(prisma: PrismaClient, env: Env, send = tgCall) {
  const token = env.TELEGRAM_BOT_TOKEN;
  if (!token) return 0;
  const jobs = await prisma.outbox.findMany({
    where: { sentAt: null, nextAttemptAt: { lte: new Date() }, type: { startsWith: 'notify.' } },
    orderBy: { createdAt: 'asc' },
    take: BATCH,
  });
  let sent = 0;
  for (const job of jobs) {
    const p = job.payload as Payload;
    const done = (lastError?: string) =>
      prisma.outbox.update({ where: { id: job.id }, data: { sentAt: new Date(), lastError } });
    const user = await prisma.user.findUnique({
      where: { id: p.userId },
      select: { telegramChatId: true },
    });
    const msg = render(job.type.slice('notify.'.length), p, env.WEB_URL);
    if (!user?.telegramChatId || !msg) {
      await done(user?.telegramChatId ? 'no-template' : 'no-chat');
      continue;
    }
    try {
      await send(token, 'sendMessage', {
        chat_id: user.telegramChatId.toString(),
        text: msg.text,
        reply_markup: { inline_keyboard: msg.buttons },
      });
      await done();
      sent++;
    } catch (e) {
      const error = e instanceof Error ? e.message : String(e);
      const attempts = job.attempts + 1;
      if ((e as { permanent?: boolean }).permanent || attempts >= MAX_ATTEMPTS) {
        await prisma.outbox.update({
          where: { id: job.id },
          data: { attempts, sentAt: new Date(), lastError: error },
        });
      } else {
        await prisma.outbox.update({
          where: { id: job.id },
          data: {
            attempts,
            lastError: error,
            nextAttemptAt: new Date(Date.now() + 60_000 * 2 ** (attempts - 1)),
          },
        });
      }
    }
  }
  return sent;
}
