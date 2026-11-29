import { createServer } from 'node:http';
import { config } from 'dotenv';
import { webhookCallback } from 'grammy';
import { ApiFailure, createBot, type BotApi } from './bot';

config({ path: new URL('../../../.env', import.meta.url), quiet: true });

const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.BOT_API_SECRET;
// Mini App требует https: локально сюда пишут адрес туннеля, в проде — адрес сайта.
const webAppUrl = process.env.MINI_APP_URL || process.env.WEB_URL || 'http://localhost:3000';
const apiUrl = process.env.BOT_API_URL || 'http://localhost:4000/api/v1';

const api: BotApi = async (path, init) => {
  const res = await fetch(`${apiUrl}${path}`, {
    method: init?.method ?? 'GET',
    headers: { 'Content-Type': 'application/json', 'X-Bot-Secret': secret ?? '' },
    body: init?.body ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(10_000),
  });
  const json = (await res.json().catch(() => ({}))) as {
    data?: unknown;
    error?: { message?: string };
  };
  if (!res.ok) throw new ApiFailure(json.error?.message ?? `API ${res.status}`);
  return json.data as never;
};

if (!token || !secret) {
  // Без токена `npm run dev` продолжает работать: web и api не зависят от бота.
  console.log('Бот не запущен: задайте TELEGRAM_BOT_TOKEN и BOT_API_SECRET в .env.');
  setInterval(() => {}, 1 << 30);
} else {
  const bot = createBot({ token, webAppUrl, api });
  await bot.api.setMyCommands([
    { command: 'start', description: 'Открыть ShareThings' },
    { command: 'my', description: 'Мои брони' },
    { command: 'help', description: 'Помощь' },
  ]);
  // Кнопка «Открыть» слева от поля ввода — сразу Mini App.
  if (webAppUrl.startsWith('https://')) {
    await bot.api.setChatMenuButton({
      menu_button: { type: 'web_app', text: 'Открыть', web_app: { url: webAppUrl } },
    });
  }

  // 13.8: в проде — webhook (BOT_WEBHOOK_URL), локально — long polling.
  const hook = process.env.BOT_WEBHOOK_URL;
  if (hook) {
    const hookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
    await bot.api.setWebhook(hook, { secret_token: hookSecret });
    const handle = webhookCallback(bot, 'http', { secretToken: hookSecret });
    const port = Number(process.env.PORT ?? 8080);
    createServer((req, res) => {
      if (req.method === 'POST') return void handle(req, res);
      res.writeHead(200).end('ok');
    }).listen(port, () => console.log(`Бот: webhook на :${port}`));
  } else {
    await bot.api.deleteWebhook();
    void bot.start({ onStart: (me) => console.log(`Бот @${me.username} запущен (polling)`) });
    const stop = () => void bot.stop();
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
  }
}
