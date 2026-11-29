import { describe, expect, it } from 'vitest';
import { maskContacts, MASK } from './contacts';

// Запуск — в итоговом тестировании (этап 20). AC-08.
describe('maskContacts', () => {
  it.each([
    'звоните +998 90 123-45-67',
    'мой номер 8(912)3456789',
    'пишите на ivan.petrov@mail.ru',
    'тг @ivan_rent',
    'вот ссылка https://t.me/ivan',
    't.me/ivanrent',
    'www.example.com/page',
  ])('маскирует: %s', (s) => {
    const r = maskContacts(s);
    expect(r.flagged).toBe(true);
    expect(r.text).toContain(MASK);
  });

  it('не трогает обычный текст, цены и даты', () => {
    for (const s of ['Заберу в 18:30, 12.05', 'Цена 150 000 сум за 3 дня', 'Окей, договорились']) {
      expect(maskContacts(s)).toEqual({ text: s, flagged: false });
    }
  });
});
