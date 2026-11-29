import type { Update } from 'grammy/types';
import { describe, expect, it } from 'vitest';
import { createBot, HELP_TEXT, START_TEXT } from './bot';

type Sent = { method: string; payload: Record<string, unknown> };

/** Бот без сети: исходящие запросы к Telegram перехватываются. */
function setup(webAppUrl: string) {
  const bot = createBot({ token: '123:test', webAppUrl, api: async () => ({}) as never });
  bot.botInfo = {
    id: 1,
    is_bot: true,
    first_name: 'ShareThings',
    username: 'sharethings_test_bot',
    can_join_groups: false,
    can_read_all_group_messages: false,
    supports_inline_queries: false,
    can_connect_to_business: false,
    has_main_web_app: false,
    has_topics_enabled: false,
    allows_users_to_create_topics: false,
    can_manage_bots: false,
  } as typeof bot.botInfo;
  const sent: Sent[] = [];
  bot.api.config.use(async (_prev, method, payload) => {
    sent.push({ method, payload: payload as Record<string, unknown> });
    return { ok: true, result: true } as never;
  });
  return { bot, sent };
}

const command = (text: string): Update => ({
  update_id: 1,
  message: {
    message_id: 1,
    date: 0,
    chat: { id: 42, type: 'private', first_name: 'Аня' },
    from: { id: 42, is_bot: false, first_name: 'Аня' },
    text,
    entities: [{ type: 'bot_command', offset: 0, length: text.length }],
  },
});

describe('бот', () => {
  it('/start отвечает приветствием и кнопкой Mini App на https', async () => {
    const { bot, sent } = setup('https://sharethings.example');
    await bot.handleUpdate(command('/start'));
    expect(sent).toHaveLength(1);
    expect(sent[0]?.method).toBe('sendMessage');
    expect(sent[0]?.payload.text).toBe(START_TEXT);
    expect(JSON.stringify(sent[0]?.payload.reply_markup)).toContain('web_app');
  });

  it('/start без https не добавляет кнопку Mini App', async () => {
    const { bot, sent } = setup('http://localhost:3000');
    await bot.handleUpdate(command('/start'));
    expect(sent[0]?.payload.reply_markup).toBeUndefined();
  });

  it('/help перечисляет команды', async () => {
    const { bot, sent } = setup('https://sharethings.example');
    await bot.handleUpdate(command('/help'));
    expect(sent[0]?.payload.text).toBe(HELP_TEXT);
  });
});
